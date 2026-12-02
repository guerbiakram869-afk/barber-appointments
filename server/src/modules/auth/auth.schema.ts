import { z } from 'zod';
import { normalizeAlgerianPhone } from '../../utils/phone.js';

const slugRegex = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const registerSchema = z
  .object({
    name: z.string().trim().min(2).max(80),
    email: z.string().trim().toLowerCase().email(),
    password: z.string().min(8).max(100),
    phone: z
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
    shopName: z.string().trim().min(2).max(100).optional(),
    shopAddress: z.string().trim().max(200).optional(),
    shopLocationUrl: z
      .string()
      .trim()
      .max(500)
      .refine(
        (v) => v === '' || /^https?:\/\/.+/i.test(v),
        'Location link must start with http:// or https://',
      )
      .optional(),
    joinShopSlug: z
      .string()
      .trim()
      .toLowerCase()
      .min(3)
      .max(50)
      .regex(slugRegex, 'Shop slug must contain only lowercase letters, numbers, and hyphens')
      .optional(),
    joinShopSlugs: z
      .array(
        z
          .string()
          .trim()
          .toLowerCase()
          .min(3)
          .max(50)
          .regex(slugRegex, 'Shop slug must contain only lowercase letters, numbers, and hyphens'),
      )
      .optional(),
    slug: z
      .string()
      .trim()
      .toLowerCase()
      .min(3)
      .max(50)
      .regex(slugRegex, 'Slug must contain only lowercase letters, numbers, and hyphens')
      .optional(),
    slotMinutes: z.coerce.number().int().min(10).max(120).default(30),
  })
  .refine(
    (data) =>
      Boolean(
        (data.joinShopSlugs && data.joinShopSlugs.length > 0) || data.joinShopSlug || data.shopName,
      ),
    {
      message: 'Please choose at least one barbershop',
      path: ['joinShopSlugs'],
    },
  );

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1),
});
