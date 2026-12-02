import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { prisma } from '../../db/prisma.js';
import {
  clearAuthCookie,
  clearOwnerCookie,
  requireOwnerAuth,
  setOwnerCookie,
  signOwnerToken,
  type AuthenticatedOwnerRequest,
} from '../../middleware/auth.js';
import { idParamSchema, parseWithSchema } from '../../middleware/validate.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { HttpError } from '../../utils/httpError.js';
import { listAppointmentsQuerySchema } from '../barber/appointments.schema.js';
import {
  ownerLoginSchema,
  ownerRegisterSchema,
  updateMembershipStatusSchema,
  updateOwnerShopSchema,
} from './owner.schema.js';

export const ownerRouter = Router();

function slugifyText(value: string): string {
  const base = value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return base.length >= 3 ? base.slice(0, 40) : `shop-${Date.now().toString(36)}`;
}

async function generateUniqueShopSlug(preferredSlug: string): Promise<string> {
  const existing = await prisma.shop.findUnique({ where: { slug: preferredSlug } });
  if (!existing) return preferredSlug;
  const suffix = Math.random().toString(36).slice(2, 6);
  return `${preferredSlug.slice(0, 44)}-${suffix}`;
}

const shopWithMembersSelect = {
  id: true,
  name: true,
  slug: true,
  phone: true,
  address: true,
  locationUrl: true,
  createdAt: true,
  memberships: {
    orderBy: { createdAt: 'desc' as const },
    select: {
      id: true,
      status: true,
      createdAt: true,
      barber: {
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          slug: true,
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
} as const;

ownerRouter.post(
  '/auth/register',
  asyncHandler(async (req, res) => {
    const input = parseWithSchema(ownerRegisterSchema, req.body);

    const existingEmail = await prisma.shopOwner.findUnique({ where: { email: input.email } });
    if (existingEmail) {
      throw new HttpError(409, 'Email already registered', { code: 'EMAIL_EXISTS' });
    }

    let finalSlug: string;
    if (input.shopSlug) {
      const taken = await prisma.shop.findUnique({ where: { slug: input.shopSlug } });
      if (taken) {
        throw new HttpError(409, 'Shop slug already taken', { code: 'SLUG_EXISTS' });
      }
      finalSlug = input.shopSlug;
    } else {
      finalSlug = await generateUniqueShopSlug(slugifyText(input.shopName));
    }

    const passwordHash = await bcrypt.hash(input.password, 10);

    const result = await prisma.$transaction(async (tx) => {
      const owner = await tx.shopOwner.create({
        data: {
          name: input.name,
          email: input.email,
          passwordHash,
          phone: input.phone,
        },
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          createdAt: true,
        },
      });

      const shop = await tx.shop.create({
        data: {
          ownerId: owner.id,
          name: input.shopName,
          slug: finalSlug,
          phone: input.phone,
          address: input.address || null,
          locationUrl: input.locationUrl || null,
        },
        select: shopWithMembersSelect,
      });

      return { owner, shop };
    });

    clearAuthCookie(res);
    setOwnerCookie(res, signOwnerToken(result.owner.id));
    res.status(201).json(result);
  }),
);

ownerRouter.post(
  '/auth/login',
  asyncHandler(async (req, res) => {
    const input = parseWithSchema(ownerLoginSchema, req.body);

    const ownerWithHash = await prisma.shopOwner.findUnique({
      where: { email: input.email },
    });
    if (!ownerWithHash) {
      throw new HttpError(401, 'Invalid email or password', { code: 'INVALID_CREDENTIALS' });
    }

    const valid = await bcrypt.compare(input.password, ownerWithHash.passwordHash);
    if (!valid) {
      throw new HttpError(401, 'Invalid email or password', { code: 'INVALID_CREDENTIALS' });
    }

    const shop = await prisma.shop.findFirst({
      where: { ownerId: ownerWithHash.id },
      select: shopWithMembersSelect,
    });

    clearAuthCookie(res);
    setOwnerCookie(res, signOwnerToken(ownerWithHash.id));
    const { passwordHash: _passwordHash, ...owner } = ownerWithHash;
    res.json({ owner, shop });
  }),
);

ownerRouter.post('/auth/logout', (_req, res) => {
  clearOwnerCookie(res);
  res.json({ ok: true });
});

ownerRouter.get(
  '/auth/me',
  requireOwnerAuth,
  asyncHandler(async (req, res) => {
    const { ownerId } = req as AuthenticatedOwnerRequest;

    const owner = await prisma.shopOwner.findUnique({
      where: { id: ownerId },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        createdAt: true,
      },
    });
    if (!owner) {
      clearOwnerCookie(res);
      throw new HttpError(401, 'Owner account not found', { code: 'UNAUTHORIZED' });
    }

    const shop = await prisma.shop.findFirst({
      where: { ownerId },
      select: shopWithMembersSelect,
    });

    res.json({ owner, shop });
  }),
);

ownerRouter.get(
  '/shop',
  requireOwnerAuth,
  asyncHandler(async (req, res) => {
    const { ownerId } = req as AuthenticatedOwnerRequest;
    const shop = await prisma.shop.findFirst({
      where: { ownerId },
      select: shopWithMembersSelect,
    });
    if (!shop) {
      throw new HttpError(404, 'Barbershop not found', { code: 'NOT_FOUND' });
    }
    res.json({ shop });
  }),
);

ownerRouter.patch(
  '/shop',
  requireOwnerAuth,
  asyncHandler(async (req, res) => {
    const { ownerId } = req as AuthenticatedOwnerRequest;
    const input = parseWithSchema(updateOwnerShopSchema, req.body);

    const existing = await prisma.shop.findFirst({ where: { ownerId } });
    if (!existing) {
      throw new HttpError(404, 'Barbershop not found', { code: 'NOT_FOUND' });
    }

    const shop = await prisma.shop.update({
      where: { id: existing.id },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.phone !== undefined ? { phone: input.phone } : {}),
        ...(input.address !== undefined ? { address: input.address || null } : {}),
        ...(input.locationUrl !== undefined ? { locationUrl: input.locationUrl || null } : {}),
      },
      select: shopWithMembersSelect,
    });

    res.json({ shop });
  }),
);

ownerRouter.patch(
  '/barbers/:membershipId/status',
  requireOwnerAuth,
  asyncHandler(async (req, res) => {
    const { ownerId } = req as AuthenticatedOwnerRequest;
    const { id: membershipId } = parseWithSchema(idParamSchema, { id: req.params.membershipId });
    const { status } = parseWithSchema(updateMembershipStatusSchema, req.body);

    const shop = await prisma.shop.findFirst({ where: { ownerId } });
    if (!shop) {
      throw new HttpError(404, 'Barbershop not found', { code: 'NOT_FOUND' });
    }

    const membership = await prisma.barberShopMembership.findFirst({
      where: { id: membershipId, shopId: shop.id },
      include: { barber: true },
    });
    if (!membership) {
      throw new HttpError(404, 'Barber request not found', { code: 'NOT_FOUND' });
    }

    const updated = await prisma.$transaction(async (tx) => {
      const next = await tx.barberShopMembership.update({
        where: { id: membership.id },
        data: { status },
        select: {
          id: true,
          status: true,
          createdAt: true,
          barber: {
            select: {
              id: true,
              name: true,
              email: true,
              phone: true,
              slug: true,
              slotMinutes: true,
              _count: {
                select: {
                  services: { where: { isActive: true } },
                },
              },
            },
          },
        },
      });

      if (status === 'APPROVED' && !membership.barber.shopId) {
        await tx.barber.update({
          where: { id: membership.barberId },
          data: {
            shopId: shop.id,
            shopName: shop.name,
          },
        });
      }

      return next;
    });

    res.json({ membership: updated });
  }),
);

ownerRouter.get(
  '/barbers/:barberId/calendar',
  requireOwnerAuth,
  asyncHandler(async (req, res) => {
    const { ownerId } = req as AuthenticatedOwnerRequest;
    const { id: barberId } = parseWithSchema(idParamSchema, { id: req.params.barberId });
    const { from, to } = parseWithSchema(listAppointmentsQuerySchema, req.query);

    const shop = await prisma.shop.findFirst({
      where: { ownerId },
      select: { id: true, name: true, slug: true },
    });
    if (!shop) {
      throw new HttpError(404, 'Barbershop not found', { code: 'NOT_FOUND' });
    }

    const membership = await prisma.barberShopMembership.findFirst({
      where: { shopId: shop.id, barberId, status: 'APPROVED' },
      select: {
        barber: {
          select: {
            id: true,
            name: true,
            phone: true,
            slug: true,
            slotMinutes: true,
            shopId: true,
          },
        },
      },
    });
    if (!membership) {
      throw new HttpError(404, 'Approved barber not found in your barbershop', {
        code: 'NOT_FOUND',
      });
    }

    const dateRangeFilter =
      from || to
        ? {
            AND: [...(to ? [{ start: { lt: to } }] : []), ...(from ? [{ end: { gt: from } }] : [])],
          }
        : {};

    const [workingHours, allAppointments, blockedSlots] = await Promise.all([
      prisma.workingHours.findMany({
        where: { barberId },
        orderBy: { weekday: 'asc' },
        select: {
          id: true,
          barberId: true,
          weekday: true,
          startTime: true,
          endTime: true,
          isOff: true,
        },
      }),
      prisma.appointment.findMany({
        where: {
          barberId,
          ...dateRangeFilter,
        },
        include: {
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
            },
          },
        },
        orderBy: { start: 'asc' },
      }),
      prisma.blockedSlot.findMany({
        where: {
          barberId,
          ...dateRangeFilter,
        },
        orderBy: { start: 'asc' },
      }),
    ]);

    const isForThisShop = (aptShopId: string | null) =>
      aptShopId === shop.id || (aptShopId === null && membership.barber.shopId === shop.id);

    const appointments = allAppointments.filter((a) => isForThisShop(a.shopId));
    const externalBusySlots = allAppointments
      .filter(
        (a) => !isForThisShop(a.shopId) && (a.status === 'PENDING' || a.status === 'CONFIRMED'),
      )
      .map((a) => ({
        id: a.id,
        start: a.start,
        end: a.end,
      }));

    res.json({
      shop,
      barber: {
        id: membership.barber.id,
        name: membership.barber.name,
        phone: membership.barber.phone,
        slug: membership.barber.slug,
        slotMinutes: membership.barber.slotMinutes,
      },
      workingHours,
      appointments,
      blockedSlots,
      externalBusySlots,
    });
  }),
);
