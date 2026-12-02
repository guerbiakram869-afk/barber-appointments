import { z } from 'zod';
import { APPOINTMENT_STATUSES } from '../../types/appointment.js';
import { normalizeAlgerianPhone } from '../../utils/phone.js';

export const listAppointmentsQuerySchema = z.object({
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  status: z
    .string()
    .trim()
    .optional()
    .transform((val, ctx) => {
      if (!val) return undefined;
      const items = val
        .split(',')
        .map((s) => s.trim().toUpperCase())
        .filter(Boolean);
      for (const item of items) {
        if (!(APPOINTMENT_STATUSES as readonly string[]).includes(item)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `Invalid status filter: ${item}`,
          });
          return z.NEVER;
        }
      }
      return items;
    }),
});

export const updateAppointmentStatusSchema = z.object({
  status: z.enum(['CONFIRMED', 'DECLINED', 'CANCELLED']),
});

export const createManualAppointmentSchema = z.object({
  serviceId: z.string().trim().min(1),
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
  status: z.enum(['PENDING', 'CONFIRMED']).optional().default('CONFIRMED'),
});
