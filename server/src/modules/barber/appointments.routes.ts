import { addMinutes } from 'date-fns';
import { Router } from 'express';
import { prisma } from '../../db/prisma.js';
import { requireAuth, type AuthenticatedRequest } from '../../middleware/auth.js';
import { idParamSchema, parseWithSchema } from '../../middleware/validate.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { withBarberBookingLock } from '../../utils/barberLock.js';
import { HttpError } from '../../utils/httpError.js';
import {
  createManualAppointmentSchema,
  listAppointmentsQuerySchema,
  updateAppointmentStatusSchema,
} from './appointments.schema.js';

export const barberAppointmentsRouter = Router();

barberAppointmentsRouter.use(requireAuth);

const appointmentInclude = {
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
} as const;

barberAppointmentsRouter.get(
  '/appointments',
  asyncHandler(async (req, res) => {
    const { barberId } = req as AuthenticatedRequest;
    const { from, to, status } = parseWithSchema(listAppointmentsQuerySchema, req.query);

    const appointments = await prisma.appointment.findMany({
      where: {
        barberId,
        ...(status && status.length > 0 ? { status: { in: status } } : {}),
        ...(from || to
          ? {
              AND: [
                ...(to ? [{ start: { lt: to } }] : []),
                ...(from ? [{ end: { gt: from } }] : []),
              ],
            }
          : {}),
      },
      include: appointmentInclude,
      orderBy: { start: 'asc' },
    });

    res.json({ appointments });
  }),
);

barberAppointmentsRouter.patch(
  '/appointments/:id/status',
  asyncHandler(async (req, res) => {
    const { barberId } = req as AuthenticatedRequest;
    const { id } = parseWithSchema(idParamSchema, req.params);
    const { status: targetStatus } = parseWithSchema(updateAppointmentStatusSchema, req.body);

    const updated = await withBarberBookingLock(barberId, async (tx) => {
      const existing = await tx.appointment.findFirst({
        where: { id, barberId },
      });
      if (!existing) {
        throw new HttpError(404, 'Appointment not found', { code: 'NOT_FOUND' });
      }

      if (targetStatus === 'CONFIRMED') {
        if (existing.status !== 'PENDING') {
          throw new HttpError(409, `Cannot approve an appointment with status ${existing.status}`, {
            code: 'INVALID_STATUS_TRANSITION',
          });
        }

        const [overlappingAppointment, overlappingBlock] = await Promise.all([
          tx.appointment.findFirst({
            where: {
              barberId,
              id: { not: existing.id },
              status: { in: ['PENDING', 'CONFIRMED'] },
              start: { lt: existing.end },
              end: { gt: existing.start },
            },
            select: { id: true },
          }),
          tx.blockedSlot.findFirst({
            where: {
              barberId,
              start: { lt: existing.end },
              end: { gt: existing.start },
            },
            select: { id: true },
          }),
        ]);

        if (overlappingAppointment || overlappingBlock) {
          throw new HttpError(409, 'Time slot conflicts with another appointment or blocked slot', {
            code: 'SLOT_TAKEN',
          });
        }
      } else if (targetStatus === 'DECLINED') {
        if (existing.status !== 'PENDING') {
          throw new HttpError(409, `Cannot decline an appointment with status ${existing.status}`, {
            code: 'INVALID_STATUS_TRANSITION',
          });
        }
      } else if (targetStatus === 'CANCELLED') {
        if (existing.status !== 'PENDING' && existing.status !== 'CONFIRMED') {
          throw new HttpError(409, `Cannot cancel an appointment with status ${existing.status}`, {
            code: 'INVALID_STATUS_TRANSITION',
          });
        }
      }

      return tx.appointment.update({
        where: { id: existing.id },
        data: { status: targetStatus },
        include: appointmentInclude,
      });
    });

    res.json({ appointment: updated });
  }),
);

barberAppointmentsRouter.post(
  '/appointments',
  asyncHandler(async (req, res) => {
    const { barberId } = req as AuthenticatedRequest;
    const input = parseWithSchema(createManualAppointmentSchema, req.body);

    const appointment = await withBarberBookingLock(barberId, async (tx) => {
      const service = await tx.service.findFirst({
        where: { id: input.serviceId, barberId },
      });
      if (!service) {
        throw new HttpError(404, 'Service not found', { code: 'NOT_FOUND' });
      }

      const end = addMinutes(input.start, service.durationMinutes);

      const [overlappingAppointment, overlappingBlock] = await Promise.all([
        tx.appointment.findFirst({
          where: {
            barberId,
            status: { in: ['PENDING', 'CONFIRMED'] },
            start: { lt: end },
            end: { gt: input.start },
          },
          select: { id: true },
        }),
        tx.blockedSlot.findFirst({
          where: {
            barberId,
            start: { lt: end },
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
          barberId,
          serviceId: service.id,
          clientName: input.clientName,
          clientPhone: input.clientPhone,
          start: input.start,
          end,
          status: input.status,
          note: input.note || null,
        },
        include: appointmentInclude,
      });
    });

    res.status(201).json({ appointment });
  }),
);
