import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { prisma } from '../../db/prisma.js';
import {
  clearAuthCookie,
  clearOwnerCookie,
  requireAuth,
  setAuthCookie,
  signAuthToken,
  type AuthenticatedRequest,
} from '../../middleware/auth.js';
import { parseWithSchema } from '../../middleware/validate.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { HttpError } from '../../utils/httpError.js';
import { loginSchema, registerSchema } from './auth.schema.js';

export const authRouter = Router();

const barberPublicSelect = {
  id: true,
  shopId: true,
  name: true,
  email: true,
  phone: true,
  shopName: true,
  slug: true,
  slotMinutes: true,
  createdAt: true,
  shop: {
    select: {
      id: true,
      name: true,
      slug: true,
      address: true,
      locationUrl: true,
    },
  },
  memberships: {
    orderBy: { createdAt: 'asc' },
    select: {
      id: true,
      status: true,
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
} as const;

function slugifyText(value: string): string {
  const base = value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return base.length >= 3 ? base.slice(0, 40) : `barber-${Date.now().toString(36)}`;
}

async function generateUniqueBarberSlug(preferredSlug: string): Promise<string> {
  const existing = await prisma.barber.findUnique({ where: { slug: preferredSlug } });
  if (!existing) {
    return preferredSlug;
  }
  const suffix = Math.random().toString(36).slice(2, 6);
  return `${preferredSlug.slice(0, 44)}-${suffix}`;
}

async function generateUniqueShopSlug(preferredSlug: string): Promise<string> {
  const existing = await prisma.shop.findUnique({ where: { slug: preferredSlug } });
  if (!existing) {
    return preferredSlug;
  }
  const suffix = Math.random().toString(36).slice(2, 6);
  return `${preferredSlug.slice(0, 44)}-${suffix}`;
}

authRouter.post(
  '/register',
  asyncHandler(async (req, res) => {
    const input = parseWithSchema(registerSchema, req.body);

    const existingEmail = await prisma.barber.findUnique({ where: { email: input.email } });
    if (existingEmail) {
      throw new HttpError(409, 'Email already registered', { code: 'EMAIL_EXISTS' });
    }

    if (input.slug) {
      const existingBarberSlug = await prisma.barber.findUnique({ where: { slug: input.slug } });
      if (existingBarberSlug) {
        throw new HttpError(409, 'Booking slug already taken', { code: 'SLUG_EXISTS' });
      }
    }

    const requestedShopSlugs = Array.from(
      new Set([
        ...(input.joinShopSlugs ?? []),
        ...(input.joinShopSlug ? [input.joinShopSlug] : []),
      ]),
    );

    let shopId: string;
    let resolvedShopName: string;
    let resolvedBarberSlug: string;
    let membershipCreates: { shopId: string; status: string }[];

    if (requestedShopSlugs.length > 0) {
      const shops = await prisma.shop.findMany({
        where: { slug: { in: requestedShopSlugs } },
      });
      if (shops.length !== requestedShopSlugs.length) {
        throw new HttpError(404, 'Barbershop not found', { code: 'SHOP_NOT_FOUND' });
      }
      const primaryShop = shops[0];
      shopId = primaryShop.id;
      resolvedShopName = primaryShop.name;
      resolvedBarberSlug =
        input.slug ??
        (await generateUniqueBarberSlug(slugifyText(`${input.name}-${primaryShop.slug}`)));
      membershipCreates = shops.map((s) => ({ shopId: s.id, status: 'PENDING' }));
    } else {
      const newShopName = input.shopName!;
      const desiredShopSlug = input.slug ?? slugifyText(newShopName);

      if (input.slug) {
        const existingShopSlug = await prisma.shop.findUnique({ where: { slug: desiredShopSlug } });
        if (existingShopSlug) {
          throw new HttpError(409, 'Booking slug already taken', { code: 'SLUG_EXISTS' });
        }
      }

      const finalShopSlug = input.slug
        ? desiredShopSlug
        : await generateUniqueShopSlug(desiredShopSlug);

      const createdShop = await prisma.shop.create({
        data: {
          name: newShopName,
          slug: finalShopSlug,
          phone: input.phone,
          address: input.shopAddress || null,
          locationUrl: input.shopLocationUrl || null,
        },
      });
      shopId = createdShop.id;
      resolvedShopName = createdShop.name;
      resolvedBarberSlug = input.slug ?? (await generateUniqueBarberSlug(slugifyText(newShopName)));
      membershipCreates = [{ shopId: createdShop.id, status: 'APPROVED' }];
    }

    const passwordHash = await bcrypt.hash(input.password, 10);

    const defaultWorkingHours = [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({
      weekday,
      startTime: '09:00',
      endTime: '19:00',
      isOff: weekday === 5,
    }));

    const barber = await prisma.barber.create({
      data: {
        shopId,
        name: input.name,
        email: input.email,
        passwordHash,
        phone: input.phone,
        shopName: resolvedShopName,
        slug: resolvedBarberSlug,
        slotMinutes: input.slotMinutes,
        workingHours: {
          create: defaultWorkingHours,
        },
        memberships: {
          create: membershipCreates,
        },
      },
      select: barberPublicSelect,
    });

    const token = signAuthToken(barber.id);
    clearOwnerCookie(res);
    setAuthCookie(res, token);
    res.status(201).json({ barber });
  }),
);

authRouter.post(
  '/login',
  asyncHandler(async (req, res) => {
    const input = parseWithSchema(loginSchema, req.body);

    const barberWithHash = await prisma.barber.findUnique({
      where: { email: input.email },
      include: {
        shop: {
          select: {
            id: true,
            name: true,
            slug: true,
            address: true,
            locationUrl: true,
          },
        },
        memberships: {
          orderBy: { createdAt: 'asc' },
          select: {
            id: true,
            status: true,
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
      },
    });

    if (!barberWithHash) {
      throw new HttpError(401, 'Invalid email or password', { code: 'INVALID_CREDENTIALS' });
    }

    const valid = await bcrypt.compare(input.password, barberWithHash.passwordHash);
    if (!valid) {
      throw new HttpError(401, 'Invalid email or password', { code: 'INVALID_CREDENTIALS' });
    }

    const token = signAuthToken(barberWithHash.id);
    clearOwnerCookie(res);
    setAuthCookie(res, token);

    const { passwordHash: _passwordHash, ...barber } = barberWithHash;
    res.json({ barber });
  }),
);

authRouter.post('/logout', (_req, res) => {
  clearAuthCookie(res);
  res.json({ ok: true });
});

authRouter.get(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { barberId } = req as AuthenticatedRequest;
    const barber = await prisma.barber.findUnique({
      where: { id: barberId },
      select: barberPublicSelect,
    });

    if (!barber) {
      clearAuthCookie(res);
      throw new HttpError(401, 'Account not found', { code: 'UNAUTHORIZED' });
    }

    res.json({ barber });
  }),
);
