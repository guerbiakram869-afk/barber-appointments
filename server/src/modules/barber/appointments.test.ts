import { addDays, subHours } from 'date-fns';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { prisma } from '../../db/prisma.js';
import { expirePendingAppointments } from '../../jobs/expirePending.js';
import { resetDatabase } from '../../test/dbHelpers.js';
import {
  algiersDateTimeToUtc,
  formatDateInAlgiers,
  getAlgiersWeekday,
} from '../../utils/timezone.js';

const app = createApp();

function getNextWorkingDateStr(): string {
  let candidate = addDays(new Date(), 3);
  while (getAlgiersWeekday(formatDateInAlgiers(candidate)) === 5) {
    candidate = addDays(candidate, 1);
  }
  return formatDateInAlgiers(candidate);
}

async function setupBarber(email = 'karim@barber.dz', slug = 'salon-atlas') {
  const agent = request.agent(app);
  const regRes = await agent.post('/api/auth/register').send({
    name: 'Karim',
    email,
    password: 'password123',
    phone: '0550112233',
    shopName: 'Atlas Salon',
    slug,
  });
  expect(regRes.status).toBe(201);

  const svcRes = await agent.post('/api/barber/services').send({
    name: 'Classic Cut',
    durationMinutes: 30,
    price: 600,
  });
  expect(svcRes.status).toBe(201);

  return {
    agent,
    barberId: regRes.body.barber.id as string,
    serviceId: svcRes.body.service.id as string,
  };
}

describe('Barber Appointments API & Expiry Job', () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  it('lists appointments filtered by from/to and status', async () => {
    const { agent, serviceId } = await setupBarber();
    const date = getNextWorkingDateStr();

    const p1 = await request(app)
      .post('/api/public/barbers/salon-atlas/appointments')
      .send({
        serviceId,
        start: algiersDateTimeToUtc(date, '09:00').toISOString(),
        clientName: 'Ali',
        clientPhone: '0551111111',
      });
    const p2 = await request(app)
      .post('/api/public/barbers/salon-atlas/appointments')
      .send({
        serviceId,
        start: algiersDateTimeToUtc(date, '10:00').toISOString(),
        clientName: 'Omar',
        clientPhone: '0552222222',
      });

    await agent
      .patch(`/api/barber/appointments/${p1.body.appointment.id}/status`)
      .send({ status: 'CONFIRMED' });

    const allRes = await agent.get('/api/barber/appointments');
    expect(allRes.status).toBe(200);
    expect(allRes.body.appointments).toHaveLength(2);

    const pendingRes = await agent.get('/api/barber/appointments?status=PENDING');
    expect(pendingRes.body.appointments).toHaveLength(1);
    expect(pendingRes.body.appointments[0].id).toBe(p2.body.appointment.id);

    const from = algiersDateTimeToUtc(date, '09:30').toISOString();
    const to = algiersDateTimeToUtc(date, '11:00').toISOString();
    const rangeRes = await agent.get(`/api/barber/appointments?from=${from}&to=${to}`);
    expect(rangeRes.body.appointments).toHaveLength(1);
    expect(rangeRes.body.appointments[0].clientName).toBe('Omar');
  });

  it('approves, declines, and cancels appointments and re-checks conflicts on approve', async () => {
    const { agent, barberId, serviceId } = await setupBarber();
    const date = getNextWorkingDateStr();
    const start = algiersDateTimeToUtc(date, '11:00');
    const end = algiersDateTimeToUtc(date, '11:30');

    const bookRes = await request(app).post('/api/public/barbers/salon-atlas/appointments').send({
      serviceId,
      start: start.toISOString(),
      clientName: 'Sami',
      clientPhone: '0660123456',
    });
    expect(bookRes.status).toBe(201);
    const appointmentId = bookRes.body.appointment.id as string;

    // Simulate a conflicting blocked slot added later
    await agent.post('/api/barber/blocked-slots').send({
      start: start.toISOString(),
      end: end.toISOString(),
      reason: 'Emergency',
    });

    const conflictApprove = await agent
      .patch(`/api/barber/appointments/${appointmentId}/status`)
      .send({ status: 'CONFIRMED' });
    expect(conflictApprove.status).toBe(409);

    // Clear blocked slot, then approve succeeds
    await prisma.blockedSlot.deleteMany({ where: { barberId } });

    const approveRes = await agent
      .patch(`/api/barber/appointments/${appointmentId}/status`)
      .send({ status: 'CONFIRMED' });
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.appointment.status).toBe('CONFIRMED');

    // Cannot decline after confirmed
    const declineAfterConfirm = await agent
      .patch(`/api/barber/appointments/${appointmentId}/status`)
      .send({ status: 'DECLINED' });
    expect(declineAfterConfirm.status).toBe(409);

    // Can cancel confirmed appointment
    const cancelRes = await agent
      .patch(`/api/barber/appointments/${appointmentId}/status`)
      .send({ status: 'CANCELLED' });
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.appointment.status).toBe('CANCELLED');
  });

  it('creates manual walk-in appointment and rejects overlapping slot with 409', async () => {
    const { agent, serviceId } = await setupBarber();
    const date = getNextWorkingDateStr();
    const startIso = algiersDateTimeToUtc(date, '14:00').toISOString();

    const walkInRes = await agent.post('/api/barber/appointments').send({
      serviceId,
      start: startIso,
      clientName: 'Walk-in Guest',
      clientPhone: '0770554433',
      note: 'Walked in at 14:00',
    });
    expect(walkInRes.status).toBe(201);
    expect(walkInRes.body.appointment.status).toBe('CONFIRMED');
    expect(walkInRes.body.appointment.clientPhone).toBe('+213770554433');

    const conflictWalkIn = await agent.post('/api/barber/appointments').send({
      serviceId,
      start: startIso,
      clientName: 'Second Guest',
      clientPhone: '0770554434',
    });
    expect(conflictWalkIn.status).toBe(409);
  });

  it('expires PENDING appointments older than 12 hours and leaves recent or CONFIRMED ones intact', async () => {
    const { barberId, serviceId } = await setupBarber();
    const date = getNextWorkingDateStr();
    const now = new Date('2026-12-10T12:00:00.000Z');

    const oldPending = await prisma.appointment.create({
      data: {
        barberId,
        serviceId,
        clientName: 'Old Pending',
        clientPhone: '+213550000001',
        start: algiersDateTimeToUtc(date, '09:00'),
        end: algiersDateTimeToUtc(date, '09:30'),
        status: 'PENDING',
        createdAt: subHours(now, 13),
      },
    });

    const freshPending = await prisma.appointment.create({
      data: {
        barberId,
        serviceId,
        clientName: 'Fresh Pending',
        clientPhone: '+213550000002',
        start: algiersDateTimeToUtc(date, '10:00'),
        end: algiersDateTimeToUtc(date, '10:30'),
        status: 'PENDING',
        createdAt: subHours(now, 4),
      },
    });

    const oldConfirmed = await prisma.appointment.create({
      data: {
        barberId,
        serviceId,
        clientName: 'Old Confirmed',
        clientPhone: '+213550000003',
        start: algiersDateTimeToUtc(date, '11:00'),
        end: algiersDateTimeToUtc(date, '11:30'),
        status: 'CONFIRMED',
        createdAt: subHours(now, 24),
      },
    });

    const { expiredCount } = await expirePendingAppointments(now);
    expect(expiredCount).toBe(1);

    const [a1, a2, a3] = await Promise.all([
      prisma.appointment.findUnique({ where: { id: oldPending.id } }),
      prisma.appointment.findUnique({ where: { id: freshPending.id } }),
      prisma.appointment.findUnique({ where: { id: oldConfirmed.id } }),
    ]);

    expect(a1?.status).toBe('EXPIRED');
    expect(a2?.status).toBe('PENDING');
    expect(a3?.status).toBe('CONFIRMED');
  });
});
