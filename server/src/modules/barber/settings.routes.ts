import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { prisma } from '../../db/prisma.js';
import { requireAuth, type AuthenticatedRequest } from '../../middleware/auth.js';
import { idParamSchema, parseWithSchema } from '../../middleware/validate.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { withBarberBookingLock } from '../../utils/barberLock.js';
import { HttpError } from '../../utils/httpError.js';
import {
  blockedSlotsQuerySchema,
  createBlockedSlotSchema,
  createServiceSchema,
  createShopBarberSchema,
  requestMembershipSchema,
  updateServiceSchema,
  updateShopSchema,
  updateWorkingHoursSchema,
} from './settings.schema.js';

export const barberSettingsRouter = Router();

barberSettingsRouter.use(requireAuth);

// --- Shop Location / Details ---

barberSettingsRouter.get(
  '/shop',
  asyncHandler(async (req, res) => {
    const { barberId } = req as AuthenticatedRequest;
    const barber = await prisma.barber.findUnique({
      where: { id: barberId },
      select: {
        shop: {
          select: {
            id: true,
            name: true,
            slug: true,
            phone: true,
            address: true,
            locationUrl: true,
            barbers: {
              orderBy: { name: 'asc' },
              select: {
                id: true,
                name: true,
                slug: true,
                phone: true,
                slotMinutes: true,
                _count: {
                  select: {
                    services: { where: { isActive: true } },
                  },
                },
              },
            },
          },
        },
      },
    });
    if (!barber?.shop) {
      throw new HttpError(404, 'Barbershop not found', { code: 'NOT_FOUND' });
    }
    res.json({ shop: barber.shop });
  }),
);

barberSettingsRouter.post(
  '/shop/barbers',
  asyncHandler(async (req, res) => {
    const { barberId } = req as AuthenticatedRequest;
    const input = parseWithSchema(createShopBarberSchema, req.body);

    const owner = await prisma.barber.findUnique({
      where: { id: barberId },
      include: {
        shop: true,
        services: { where: { isActive: true } },
      },
    });
    if (!owner?.shop) {
      throw new HttpError(404, 'Barbershop not found', { code: 'NOT_FOUND' });
    }

    const existingEmail = await prisma.barber.findUnique({ where: { email: input.email } });
    if (existingEmail) {
      throw new HttpError(409, 'Email already registered', { code: 'EMAIL_EXISTS' });
    }

    const baseSlug = `${input.name}-${owner.shop.slug}`
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40);
    const preferredSlug = baseSlug.length >= 3 ? baseSlug : `barber-${Date.now().toString(36)}`;
    const existingSlug = await prisma.barber.findUnique({ where: { slug: preferredSlug } });
    const slug = existingSlug
      ? `${preferredSlug.slice(0, 44)}-${Math.random().toString(36).slice(2, 6)}`
      : preferredSlug;

    const passwordHash = await bcrypt.hash(input.password, 10);
    const defaultWorkingHours = [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({
      weekday,
      startTime: '09:00',
      endTime: '19:00',
      isOff: weekday === 5,
    }));

    const servicesToCopy =
      input.copyServices && owner.services.length > 0
        ? owner.services.map((s) => ({
            name: s.name,
            durationMinutes: s.durationMinutes,
            price: s.price,
            isActive: true,
          }))
        : [];

    const created = await prisma.barber.create({
      data: {
        shopId: owner.shop.id,
        shopName: owner.shop.name,
        name: input.name,
        email: input.email,
        passwordHash,
        phone: input.phone,
        slug,
        slotMinutes: input.slotMinutes,
        workingHours: { create: defaultWorkingHours },
        memberships: { create: { shopId: owner.shop.id, status: 'APPROVED' } },
        ...(servicesToCopy.length > 0 ? { services: { create: servicesToCopy } } : {}),
      },
      select: {
        id: true,
        name: true,
        slug: true,
        phone: true,
        slotMinutes: true,
        _count: {
          select: {
            services: { where: { isActive: true } },
          },
        },
      },
    });

    res.status(201).json({ barber: created });
  }),
);

// --- Barber Shop Memberships (for barbers applying to work at a shop) ---

barberSettingsRouter.post(
  '/memberships',
  asyncHandler(async (req, res) => {
    const { barberId } = req as AuthenticatedRequest;
    const { shopSlug } = parseWithSchema(requestMembershipSchema, req.body);

    const shop = await prisma.shop.findUnique({ where: { slug: shopSlug } });
    if (!shop) {
      throw new HttpError(404, 'Barbershop not found', { code: 'SHOP_NOT_FOUND' });
    }

    const existing = await prisma.barberShopMembership.findUnique({
      where: { barberId_shopId: { barberId, shopId: shop.id } },
    });

    if (existing) {
      if (existing.status === 'DECLINED') {
        const updated = await prisma.barberShopMembership.update({
          where: { id: existing.id },
          data: { status: 'PENDING' },
          select: {
            id: true,
            status: true,
            shop: {
              select: { id: true, name: true, slug: true, address: true, locationUrl: true },
            },
          },
        });
        res.status(201).json({ membership: updated });
        return;
      }
      throw new HttpError(409, 'Already requested or member of this barbershop', {
        code: 'MEMBERSHIP_EXISTS',
      });
    }

    const membership = await prisma.barberShopMembership.create({
      data: {
        barberId,
        shopId: shop.id,
        status: 'PENDING',
      },
      select: {
        id: true,
        status: true,
        shop: {
          select: { id: true, name: true, slug: true, address: true, locationUrl: true },
        },
      },
    });

    res.status(201).json({ membership });
  }),
);

barberSettingsRouter.patch(
  '/shop',
  asyncHandler(async (req, res) => {
    const { barberId } = req as AuthenticatedRequest;
    const input = parseWithSchema(updateShopSchema, req.body);

    const barber = await prisma.barber.findUnique({
      where: { id: barberId },
      select: { shopId: true },
    });
    if (!barber?.shopId) {
      throw new HttpError(404, 'Barbershop not found', { code: 'NOT_FOUND' });
    }

    const shop = await prisma.shop.update({
      where: { id: barber.shopId },
      data: {
        ...(input.address !== undefined ? { address: input.address || null } : {}),
        ...(input.locationUrl !== undefined ? { locationUrl: input.locationUrl || null } : {}),
      },
      select: {
        id: true,
        name: true,
        slug: true,
        phone: true,
        address: true,
        locationUrl: true,
      },
    });

    res.json({ shop });
  }),
);

// --- Working Hours ---

barberSettingsRouter.get(
  '/working-hours',
  asyncHandler(async (req, res) => {
    const { barberId } = req as AuthenticatedRequest;
    const workingHours = await prisma.workingHours.findMany({
      where: { barberId },
      orderBy: { weekday: 'asc' },
    });
    res.json({ workingHours });
  }),
);

barberSettingsRouter.put(
  '/working-hours',
  asyncHandler(async (req, res) => {
    const { barberId } = req as AuthenticatedRequest;
    const { workingHours } = parseWithSchema(updateWorkingHoursSchema, req.body);

    const updated = await withBarberBookingLock(barberId, async (tx) => {
      for (const item of workingHours) {
        await tx.workingHours.upsert({
          where: { barberId_weekday: { barberId, weekday: item.weekday } },
          update: {
            startTime: item.startTime,
            endTime: item.endTime,
            isOff: item.isOff,
          },
          create: {
            barberId,
            weekday: item.weekday,
            startTime: item.startTime,
            endTime: item.endTime,
            isOff: item.isOff,
          },
        });
      }

      return tx.workingHours.findMany({
        where: { barberId },
        orderBy: { weekday: 'asc' },
      });
    });

    res.json({ workingHours: updated });
  }),
);

// --- Services ---

barberSettingsRouter.get(
  '/services',
  asyncHandler(async (req, res) => {
    const { barberId } = req as AuthenticatedRequest;
    const services = await prisma.service.findMany({
      where: { barberId },
      orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
    });
    res.json({ services });
  }),
);

barberSettingsRouter.post(
  '/services',
  asyncHandler(async (req, res) => {
    const { barberId } = req as AuthenticatedRequest;
    const input = parseWithSchema(createServiceSchema, req.body);

    const service = await prisma.service.create({
      data: {
        barberId,
        name: input.name,
        durationMinutes: input.durationMinutes,
        price: input.price,
        isActive: input.isActive,
      },
    });

    res.status(201).json({ service });
  }),
);

barberSettingsRouter.patch(
  '/services/:id',
  asyncHandler(async (req, res) => {
    const { barberId } = req as AuthenticatedRequest;
    const { id } = parseWithSchema(idParamSchema, req.params);
    const input = parseWithSchema(updateServiceSchema, req.body);

    const existing = await prisma.service.findFirst({
      where: { id, barberId },
    });
    if (!existing) {
      throw new HttpError(404, 'Service not found', { code: 'NOT_FOUND' });
    }

    const service = await prisma.service.update({
      where: { id },
      data: input,
    });

    res.json({ service });
  }),
);

barberSettingsRouter.delete(
  '/services/:id',
  asyncHandler(async (req, res) => {
    const { barberId } = req as AuthenticatedRequest;
    const { id } = parseWithSchema(idParamSchema, req.params);

    const existing = await prisma.service.findFirst({
      where: { id, barberId },
    });
    if (!existing) {
      throw new HttpError(404, 'Service not found', { code: 'NOT_FOUND' });
    }

    const linkedAppointments = await prisma.appointment.count({
      where: { serviceId: id },
    });
    if (linkedAppointments > 0) {
      throw new HttpError(
        409,
        'Cannot delete a service with existing appointments; deactivate it instead',
        { code: 'SERVICE_IN_USE' },
      );
    }

    await prisma.service.delete({ where: { id } });
    res.json({ ok: true });
  }),
);

// --- Blocked Slots ---

barberSettingsRouter.get(
  '/blocked-slots',
  asyncHandler(async (req, res) => {
    const { barberId } = req as AuthenticatedRequest;
    const { from, to } = parseWithSchema(blockedSlotsQuerySchema, req.query);

    const blockedSlots = await prisma.blockedSlot.findMany({
      where: {
        barberId,
        ...(from || to
          ? {
              AND: [
                ...(to ? [{ start: { lt: to } }] : []),
                ...(from ? [{ end: { gt: from } }] : []),
              ],
            }
          : {}),
      },
      orderBy: { start: 'asc' },
    });

    res.json({ blockedSlots });
  }),
);

barberSettingsRouter.post(
  '/blocked-slots',
  asyncHandler(async (req, res) => {
    const { barberId } = req as AuthenticatedRequest;
    const input = parseWithSchema(createBlockedSlotSchema, req.body);

    const blockedSlot = await withBarberBookingLock(barberId, (tx) =>
      tx.blockedSlot.create({
        data: {
          barberId,
          start: input.start,
          end: input.end,
          reason: input.reason || null,
        },
      }),
    );

    res.status(201).json({ blockedSlot });
  }),
);

barberSettingsRouter.delete(
  '/blocked-slots/:id',
  asyncHandler(async (req, res) => {
    const { barberId } = req as AuthenticatedRequest;
    const { id } = parseWithSchema(idParamSchema, req.params);

    const existing = await prisma.blockedSlot.findFirst({
      where: { id, barberId },
    });
    if (!existing) {
      throw new HttpError(404, 'Blocked slot not found', { code: 'NOT_FOUND' });
    }

    await prisma.blockedSlot.delete({ where: { id } });
    res.json({ ok: true });
  }),
);
