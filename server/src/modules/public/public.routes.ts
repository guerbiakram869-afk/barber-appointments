import { addMinutes } from 'date-fns';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { prisma } from '../../db/prisma.js';
import { idParamSchema, parseWithSchema } from '../../middleware/validate.js';
import { generateAvailableSlots, isSlotAlignedToWorkingHours } from '../../services/slotEngine.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { withBarberBookingLock } from '../../utils/barberLock.js';
import { HttpError } from '../../utils/httpError.js';
import {
  addDaysToAlgiersDate,
  algiersDateTimeToUtc,
  formatDateInAlgiers,
  getAlgiersDayBoundsUtc,
  getAlgiersWeekday,
} from '../../utils/timezone.js';
import {
  availabilityQuerySchema,
  createPublicBookingSchema,
  shopSlugParamSchema,
  slotsQuerySchema,
  slugParamSchema,
} from './public.schema.js';

export interface PublicRouterOptions {
  bookingRateLimitMax?: number;
}

const publicAppointmentSelect = {
  id: true,
  status: true,
  start: true,
  end: true,
  clientName: true,
  note: true,
  createdAt: true,
  service: {
    select: {
      id: true,
      name: true,
      durationMinutes: true,
      price: true,
    },
  },
  shop: {
    select: {
      id: true,
      name: true,
      slug: true,
      address: true,
      locationUrl: true,
    },
  },
  barber: {
    select: {
      name: true,
      shopName: true,
      slug: true,
      phone: true,
      shop: {
        select: {
          address: true,
          locationUrl: true,
        },
      },
    },
  },
} as const;

export function createPublicRouter(options: PublicRouterOptions = {}) {
  const router = Router();

  const bookingLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: options.bookingRateLimitMax ?? 20,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      error: 'Too many booking requests. Please try again later.',
      code: 'RATE_LIMITED',
    },
  });

  const hashStatusToken = (token: string) => createHash('sha256').update(token).digest('hex');

  // List all registered barbershops and their approved barbers
  router.get(
    '/shops',
    asyncHandler(async (_req, res) => {
      const shops = await prisma.shop.findMany({
        orderBy: { name: 'asc' },
        select: {
          id: true,
          name: true,
          slug: true,
          phone: true,
          address: true,
          locationUrl: true,
          memberships: {
            where: { status: 'APPROVED' },
            orderBy: { barber: { name: 'asc' } },
            select: {
              barber: {
                select: {
                  id: true,
                  name: true,
                  slug: true,
                  slotMinutes: true,
                  services: {
                    where: { isActive: true },
                    orderBy: [{ price: 'asc' }, { name: 'asc' }],
                    select: {
                      id: true,
                      name: true,
                      durationMinutes: true,
                      price: true,
                    },
                  },
                },
              },
            },
          },
        },
      });

      res.json({
        shops: shops.map(({ memberships, ...rest }) => ({
          ...rest,
          barbers: memberships.map((m) => m.barber),
        })),
      });
    }),
  );

  // Get a barbershop and all its approved barbers
  router.get(
    '/shops/:shopSlug',
    asyncHandler(async (req, res) => {
      const { shopSlug } = parseWithSchema(shopSlugParamSchema, req.params);

      const shop = await prisma.shop.findUnique({
        where: { slug: shopSlug },
        select: {
          id: true,
          name: true,
          slug: true,
          phone: true,
          address: true,
          locationUrl: true,
          memberships: {
            where: { status: 'APPROVED' },
            orderBy: { barber: { name: 'asc' } },
            select: {
              barber: {
                select: {
                  id: true,
                  name: true,
                  slug: true,
                  phone: true,
                  slotMinutes: true,
                  services: {
                    where: { isActive: true },
                    orderBy: [{ price: 'asc' }, { name: 'asc' }],
                    select: {
                      id: true,
                      name: true,
                      durationMinutes: true,
                      price: true,
                    },
                  },
                  workingHours: {
                    orderBy: { weekday: 'asc' },
                    select: {
                      weekday: true,
                      startTime: true,
                      endTime: true,
                      isOff: true,
                    },
                  },
                },
              },
            },
          },
        },
      });

      if (!shop) {
        throw new HttpError(404, 'Barbershop not found', { code: 'NOT_FOUND' });
      }

      const { memberships, ...rest } = shop;
      res.json({
        shop: {
          ...rest,
          barbers: memberships.map((m) => m.barber),
        },
      });
    }),
  );

  router.get(
    '/barbers/:slug',
    asyncHandler(async (req, res) => {
      const { slug } = parseWithSchema(slugParamSchema, req.params);

      const barber = await prisma.barber.findUnique({
        where: { slug },
        select: {
          id: true,
          name: true,
          shopName: true,
          slug: true,
          phone: true,
          slotMinutes: true,
          shop: {
            select: {
              id: true,
              name: true,
              slug: true,
              address: true,
              locationUrl: true,
              memberships: {
                where: { status: 'APPROVED' },
                orderBy: { barber: { name: 'asc' } },
                select: {
                  barber: {
                    select: {
                      id: true,
                      name: true,
                      slug: true,
                    },
                  },
                },
              },
            },
          },
          memberships: {
            where: { status: 'APPROVED' },
            orderBy: { createdAt: 'asc' },
            select: {
              shop: {
                select: {
                  id: true,
                  name: true,
                  slug: true,
                  address: true,
                  locationUrl: true,
                },
              },
            },
          },
          services: {
            where: { isActive: true },
            orderBy: [{ price: 'asc' }, { name: 'asc' }],
            select: {
              id: true,
              name: true,
              durationMinutes: true,
              price: true,
            },
          },
          workingHours: {
            orderBy: { weekday: 'asc' },
            select: {
              weekday: true,
              startTime: true,
              endTime: true,
              isOff: true,
            },
          },
        },
      });

      if (!barber) {
        throw new HttpError(404, 'Barber not found', { code: 'NOT_FOUND' });
      }

      const { shop, memberships, ...rest } = barber;
      res.json({
        barber: {
          ...rest,
          shop: shop
            ? {
                id: shop.id,
                name: shop.name,
                slug: shop.slug,
                address: shop.address,
                locationUrl: shop.locationUrl,
                barbers: shop.memberships.map((m) => m.barber),
              }
            : null,
          approvedShops: memberships.map((m) => m.shop),
        },
      });
    }),
  );

  // Multi-day availability summary for a barber's calendar strip
  router.get(
    '/barbers/:slug/availability',
    asyncHandler(async (req, res) => {
      const { slug } = parseWithSchema(slugParamSchema, req.params);
      const { from, days, serviceId } = parseWithSchema(availabilityQuerySchema, req.query);

      const startDateStr = from ?? formatDateInAlgiers(new Date());

      let dateStrings: string[];
      let rangeStart: Date;
      let rangeEnd: Date;
      try {
        dateStrings = Array.from({ length: days }, (_, idx) =>
          addDaysToAlgiersDate(startDateStr, idx),
        );
        rangeStart = getAlgiersDayBoundsUtc(dateStrings[0]).start;
        rangeEnd = getAlgiersDayBoundsUtc(dateStrings[dateStrings.length - 1]).end;
      } catch {
        throw new HttpError(400, 'Invalid date parameter', { code: 'INVALID_DATE' });
      }

      const barber = await prisma.barber.findUnique({
        where: { slug },
        select: {
          id: true,
          slotMinutes: true,
          workingHours: {
            select: { weekday: true, startTime: true, endTime: true, isOff: true },
          },
          services: {
            where: { isActive: true },
            select: { id: true, durationMinutes: true },
          },
        },
      });
      if (!barber) {
        throw new HttpError(404, 'Barber not found', { code: 'NOT_FOUND' });
      }

      let durationMinutes = barber.slotMinutes;
      if (serviceId) {
        const matched = barber.services.find((s) => s.id === serviceId);
        if (!matched) {
          throw new HttpError(404, 'Service not found', { code: 'NOT_FOUND' });
        }
        durationMinutes = matched.durationMinutes;
      } else if (barber.services.length > 0) {
        durationMinutes = Math.min(...barber.services.map((s) => s.durationMinutes));
      }

      const [appointments, blockedSlots] = await Promise.all([
        prisma.appointment.findMany({
          where: {
            barberId: barber.id,
            status: { in: ['PENDING', 'CONFIRMED'] },
            start: { lt: rangeEnd },
            end: { gt: rangeStart },
          },
          select: { start: true, end: true, status: true },
        }),
        prisma.blockedSlot.findMany({
          where: {
            barberId: barber.id,
            start: { lt: rangeEnd },
            end: { gt: rangeStart },
          },
          select: { start: true, end: true },
        }),
      ]);

      const now = new Date();
      const summary = dateStrings.map((dateStr) => {
        const weekday = getAlgiersWeekday(dateStr);
        const workingHours = barber.workingHours.find((w) => w.weekday === weekday) ?? null;
        const slots = generateAvailableSlots({
          date: dateStr,
          slotMinutes: barber.slotMinutes,
          serviceDurationMinutes: durationMinutes,
          workingHours,
          appointments,
          blockedSlots,
          now,
        });

        return {
          date: dateStr,
          weekday,
          isOff: Boolean(!workingHours || workingHours.isOff),
          availableCount: slots.length,
        };
      });

      res.json({ from: startDateStr, days: summary });
    }),
  );

  router.get(
    '/barbers/:slug/slots',
    asyncHandler(async (req, res) => {
      const { slug } = parseWithSchema(slugParamSchema, req.params);
      const { date, serviceId } = parseWithSchema(slotsQuerySchema, req.query);

      let weekday: number;
      let dayBounds: { start: Date; end: Date };
      try {
        weekday = getAlgiersWeekday(date);
        dayBounds = getAlgiersDayBoundsUtc(date);
      } catch {
        throw new HttpError(400, 'Invalid date parameter', { code: 'INVALID_DATE' });
      }

      const barber = await prisma.barber.findUnique({
        where: { slug },
        select: {
          id: true,
          slotMinutes: true,
        },
      });
      if (!barber) {
        throw new HttpError(404, 'Barber not found', { code: 'NOT_FOUND' });
      }

      const service = await prisma.service.findFirst({
        where: { id: serviceId, barberId: barber.id, isActive: true },
        select: { id: true, durationMinutes: true },
      });
      if (!service) {
        throw new HttpError(404, 'Service not found', { code: 'NOT_FOUND' });
      }

      const [workingHours, appointments, blockedSlots] = await Promise.all([
        prisma.workingHours.findUnique({
          where: { barberId_weekday: { barberId: barber.id, weekday } },
          select: { weekday: true, startTime: true, endTime: true, isOff: true },
        }),
        prisma.appointment.findMany({
          where: {
            barberId: barber.id,
            status: { in: ['PENDING', 'CONFIRMED'] },
            start: { lt: dayBounds.end },
            end: { gt: dayBounds.start },
          },
          select: { start: true, end: true, status: true },
        }),
        prisma.blockedSlot.findMany({
          where: {
            barberId: barber.id,
            start: { lt: dayBounds.end },
            end: { gt: dayBounds.start },
          },
          select: { start: true, end: true },
        }),
      ]);

      const slots = generateAvailableSlots({
        date,
        slotMinutes: barber.slotMinutes,
        serviceDurationMinutes: service.durationMinutes,
        workingHours,
        appointments,
        blockedSlots,
      });

      res.json({
        date,
        serviceId: service.id,
        slots: slots.map((s) => ({
          start: s.start.toISOString(),
          end: s.end.toISOString(),
          label: s.label,
        })),
      });
    }),
  );

  router.post(
    '/barbers/:slug/appointments',
    bookingLimiter,
    asyncHandler(async (req, res) => {
      const { slug } = parseWithSchema(slugParamSchema, req.params);
      const input = parseWithSchema(createPublicBookingSchema, req.body);

      const barberLookup = await prisma.barber.findUnique({
        where: { slug },
        select: { id: true, shopId: true, slotMinutes: true },
      });
      if (!barberLookup) {
        throw new HttpError(404, 'Barber not found', { code: 'NOT_FOUND' });
      }

      let resolvedShopId: string | null = barberLookup.shopId;
      if (input.shopSlug) {
        const shopMatch = await prisma.shop.findFirst({
          where: {
            slug: input.shopSlug,
            OR: [
              { id: barberLookup.shopId ?? '__none__' },
              {
                memberships: {
                  some: {
                    barberId: barberLookup.id,
                    status: 'APPROVED',
                  },
                },
              },
            ],
          },
          select: { id: true },
        });
        if (!shopMatch) {
          throw new HttpError(404, 'Barber is not available at the selected shop', {
            code: 'SHOP_NOT_FOUND',
          });
        }
        resolvedShopId = shopMatch.id;
      }

      const statusToken = randomBytes(32).toString('hex');
      const appointment = await withBarberBookingLock(barberLookup.id, async (tx) => {
        const service = await tx.service.findFirst({
          where: { id: input.serviceId, barberId: barberLookup.id, isActive: true },
        });
        if (!service) {
          throw new HttpError(404, 'Service not found', { code: 'NOT_FOUND' });
        }

        const now = new Date();
        if (input.start.getTime() <= now.getTime()) {
          throw new HttpError(400, 'Cannot book a time slot in the past', {
            code: 'PAST_SLOT',
          });
        }

        const dateStr = formatDateInAlgiers(input.start);
        const weekday = getAlgiersWeekday(dateStr);
        const workingHours = await tx.workingHours.findUnique({
          where: { barberId_weekday: { barberId: barberLookup.id, weekday } },
        });

        if (!workingHours || workingHours.isOff) {
          throw new HttpError(400, 'Barber is not working on the selected day', {
            code: 'DAY_OFF',
          });
        }

        const workStart = algiersDateTimeToUtc(dateStr, workingHours.startTime);
        const workEnd = algiersDateTimeToUtc(dateStr, workingHours.endTime);
        const candidateEnd = addMinutes(input.start, service.durationMinutes);

        if (
          input.start.getTime() < workStart.getTime() ||
          candidateEnd.getTime() > workEnd.getTime() ||
          !isSlotAlignedToWorkingHours(input.start, workStart, barberLookup.slotMinutes)
        ) {
          throw new HttpError(400, 'Selected time is outside valid slot schedule', {
            code: 'INVALID_SLOT',
          });
        }

        const [overlappingAppointment, overlappingBlock] = await Promise.all([
          tx.appointment.findFirst({
            where: {
              barberId: barberLookup.id,
              status: { in: ['PENDING', 'CONFIRMED'] },
              start: { lt: candidateEnd },
              end: { gt: input.start },
            },
            select: { id: true },
          }),
          tx.blockedSlot.findFirst({
            where: {
              barberId: barberLookup.id,
              start: { lt: candidateEnd },
              end: { gt: input.start },
            },
            select: { id: true },
          }),
        ]);

        if (overlappingAppointment || overlappingBlock) {
          throw new HttpError(409, 'Selected time slot is no longer available', {
            code: 'SLOT_TAKEN',
          });
        }

        return tx.appointment.create({
          data: {
            barberId: barberLookup.id,
            shopId: resolvedShopId,
            serviceId: service.id,
            clientName: input.clientName,
            clientPhone: input.clientPhone,
            start: input.start,
            end: candidateEnd,
            status: 'PENDING',
            statusTokenHash: hashStatusToken(statusToken),
            note: input.note || null,
          },
          select: publicAppointmentSelect,
        });
      });

      res.status(201).json({ appointment, statusToken });
    }),
  );

  router.get(
    '/appointments/:id',
    asyncHandler(async (req, res) => {
      const { id } = parseWithSchema(idParamSchema, req.params);
      const token = req.get('x-booking-token');
      if (!token || !/^[a-f0-9]{64}$/.test(token)) {
        throw new HttpError(404, 'Appointment not found', { code: 'NOT_FOUND' });
      }

      const appointment = await prisma.appointment.findUnique({
        where: { id },
        select: { ...publicAppointmentSelect, statusTokenHash: true },
      });

      const suppliedHash = hashStatusToken(token);
      const storedHash = appointment?.statusTokenHash;
      if (
        !appointment ||
        !storedHash ||
        !/^[a-f0-9]{64}$/.test(storedHash) ||
        !timingSafeEqual(Buffer.from(suppliedHash, 'hex'), Buffer.from(storedHash, 'hex'))
      ) {
        throw new HttpError(404, 'Appointment not found', { code: 'NOT_FOUND' });
      }

      const { statusTokenHash: _statusTokenHash, ...publicAppointment } = appointment;
      res.json({ appointment: publicAppointment });
    }),
  );

  return router;
}
