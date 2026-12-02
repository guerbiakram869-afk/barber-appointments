import { z } from 'zod';
import { normalizeAlgerianPhone } from '../../utils/phone.js';

const slugRegex = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const ownerRegisterSchema = z.object({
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
  shopName: z.string().trim().min(2).max(100),
  shopSlug: z
    .string()
    .trim()
    .toLowerCase()
    .min(3)
    .max(50)
    .regex(slugRegex, 'Slug must contain only lowercase letters, numbers, and hyphens')
    .optional(),
  address: z.string().trim().max(200).optional(),
  locationUrl: z
    .string()
    .trim()
    .max(500)
    .refine(
      (v) => v === '' || /^https?:\/\/.+/i.test(v),
      'Location link must start with http:// or https://',
    )
    .optional(),
});

export const ownerLoginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1),
});

export const updateOwnerShopSchema = z
  .object({
    name: z.string().trim().min(2).max(100).optional(),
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
      })
      .optional(),
    address: z.string().trim().max(200).optional(),
    locationUrl: z
      .string()
      .trim()
      .max(500)
      .refine(
        (v) => v === '' || /^https?:\/\/.+/i.test(v),
        'Location link must start with http:// or https://',
      )
      .optional(),
  })
  .refine((obj) => Object.keys(obj).length > 0, {
    message: 'At least one field must be provided',
  });

export const updateMembershipStatusSchema = z.object({
  status: z.enum(['APPROVED', 'DECLINED']),
});
