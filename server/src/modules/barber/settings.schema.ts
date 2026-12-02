import { z } from 'zod';
import { normalizeAlgerianPhone } from '../../utils/phone.js';

const timeRegex = /^([01]\d|2[0-3]):([0-5]\d)$/;

export const workingHourItemSchema = z
  .object({
    weekday: z.number().int().min(0).max(6),
    startTime: z.string().regex(timeRegex, 'Use HH:mm format'),
    endTime: z.string().regex(timeRegex, 'Use HH:mm format'),
    isOff: z.boolean(),
  })
  .refine((item) => item.isOff || item.startTime < item.endTime, {
    message: 'startTime must be before endTime when day is active',
  });

export const updateWorkingHoursSchema = z
  .object({
    workingHours: z.array(workingHourItemSchema).min(1).max(7),
  })
  .refine(
    (data) => {
      const weekdays = data.workingHours.map((w) => w.weekday);
      return new Set(weekdays).size === weekdays.length;
    },
    { message: 'Duplicate weekdays are not allowed' },
  );

export const createServiceSchema = z.object({
  name: z.string().trim().min(2).max(80),
  durationMinutes: z.coerce.number().int().min(5).max(240),
  price: z.coerce.number().int().min(0).max(1000000),
  isActive: z.boolean().optional().default(true),
});

export const updateServiceSchema = createServiceSchema
  .partial()
  .refine((obj) => Object.keys(obj).length > 0, { message: 'At least one field must be provided' });

export const createBlockedSlotSchema = z
  .object({
    start: z.coerce.date(),
    end: z.coerce.date(),
    reason: z.string().trim().max(200).optional(),
  })
  .refine((data) => data.start < data.end, {
    message: 'Blocked slot start must be before end',
  });

export const blockedSlotsQuerySchema = z.object({
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
});

export const updateShopSchema = z
  .object({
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

export const createShopBarberSchema = z.object({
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
  slotMinutes: z.coerce.number().int().min(10).max(120).default(30),
  copyServices: z.boolean().optional().default(true),
});

export const requestMembershipSchema = z.object({
  shopSlug: z.string().trim().toLowerCase().min(3).max(50),
});
