import { z } from 'zod';
import { normalizeAlgerianPhone } from '../../utils/phone.js';

const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

export const slugParamSchema = z.object({
  slug: z.string().trim().min(1),
});

export const shopSlugParamSchema = z.object({
  shopSlug: z.string().trim().min(1),
});

export const slotsQuerySchema = z.object({
  date: z.string().regex(dateRegex, 'date must be YYYY-MM-DD'),
  serviceId: z.string().trim().min(1),
});

export const availabilityQuerySchema = z.object({
  from: z.string().regex(dateRegex, 'from must be YYYY-MM-DD').optional(),
  days: z.coerce.number().int().min(1).max(31).optional().default(14),
  serviceId: z.string().trim().min(1).optional(),
});

export const createPublicBookingSchema = z.object({
  serviceId: z.string().trim().min(1),
  shopSlug: z.string().trim().min(1).optional(),
  start: z.coerce.date(),
  clientName: z.string().trim().min(2).max(80),
  clientPhone: z
    .string()
    .trim()
    .transform((val, ctx) => {
      const normalized = normalizeAlgerianPhone(val);
      if (!normalized) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Invalid Algerian phone number (use 05/06/07 + 8 digits or +213...)',
        });
        return z.NEVER;
      }
      return normalized;
    }),
  note: z.string().trim().max(300).optional(),
});
