import { addDays } from 'date-fns';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { prisma } from '../../db/prisma.js';
import { resetDatabase } from '../../test/dbHelpers.js';
import {
  algiersDateTimeToUtc,
  formatDateInAlgiers,
  getAlgiersWeekday,
} from '../../utils/timezone.js';

function getNextWorkingDateStr(): string {
  let candidate = addDays(new Date(), 3);
  while (getAlgiersWeekday(formatDateInAlgiers(candidate)) === 5) {
    candidate = addDays(candidate, 1);
  }
  return formatDateInAlgiers(candidate);
}

async function setupBarberWithServices(app: ReturnType<typeof createApp>) {
  const agent = request.agent(app);
  const regRes = await agent.post('/api/auth/register').send({
    name: 'Karim Atlas',
    email: 'karim@atlas.dz',
    password: 'password123',
    phone: '0550112233',
    shopName: 'Atlas Cuts',
    slug: 'atlas-cuts',
    slotMinutes: 30,
  });
  expect(regRes.status).toBe(201);

  const shortSvc = await agent.post('/api/barber/services').send({
    name: 'Haircut',
    durationMinutes: 30,
    price: 600,
    isActive: true,
  });
  const longSvc = await agent.post('/api/barber/services').send({
    name: 'Combo',
    durationMinutes: 60,
    price: 1100,
    isActive: true,
  });
  const hiddenSvc = await agent.post('/api/barber/services').send({
    name: 'VIP Secret',
    durationMinutes: 30,
    price: 2000,
    isActive: false,
  });

  return {
    agent,
    shortServiceId: shortSvc.body.service.id as string,
    longServiceId: longSvc.body.service.id as string,
    hiddenServiceId: hiddenSvc.body.service.id as string,
  };
}

describe('Public API', () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  it('returns public barber profile with active services only and hides sensitive fields', async () => {
    const app = createApp();
    await setupBarberWithServices(app);

    const res = await request(app).get('/api/public/barbers/atlas-cuts');
    expect(res.status).toBe(200);
    expect(res.body.barber).toMatchObject({
      name: 'Karim Atlas',
      shopName: 'Atlas Cuts',
      slug: 'atlas-cuts',
      slotMinutes: 30,
    });
    expect(res.body.barber.email).toBeUndefined();
    expect(res.body.barber.passwordHash).toBeUndefined();
    expect(res.body.barber.services).toHaveLength(2);
    expect(res.body.barber.workingHours).toHaveLength(7);
  });

  it('returns available slots excluding blocked slots and booked appointments without client data', async () => {
    const app = createApp();
    const { agent, shortServiceId, longServiceId } = await setupBarberWithServices(app);
    const date = getNextWorkingDateStr();

    // Block 10:00 - 10:30 Algiers
    await agent.post('/api/barber/blocked-slots').send({
      start: algiersDateTimeToUtc(date, '10:00').toISOString(),
      end: algiersDateTimeToUtc(date, '10:30').toISOString(),
      reason: 'Break',
    });

    // Book 11:00 - 11:30
    const bookRes = await request(app)
      .post('/api/public/barbers/atlas-cuts/appointments')
      .send({
        serviceId: shortServiceId,
        start: algiersDateTimeToUtc(date, '11:00').toISOString(),
        clientName: 'Yacine',
        clientPhone: '0661223344',
      });
    expect(bookRes.status).toBe(201);

    const shortSlotsRes = await request(app).get(
      `/api/public/barbers/atlas-cuts/slots?date=${date}&serviceId=${shortServiceId}`,
    );
    expect(shortSlotsRes.status).toBe(200);
    const shortLabels = shortSlotsRes.body.slots.map((s: { label: string }) => s.label);
    expect(shortLabels).not.toContain('10:00');
    expect(shortLabels).not.toContain('11:00');
    expect(shortLabels).toContain('09:30');
    expect(shortLabels).toContain('10:30');

    // Long 60-min service cannot start at 09:30 (overlaps 10:00 block) or 10:30 (overlaps 11:00 booking)
    const longSlotsRes = await request(app).get(
      `/api/public/barbers/atlas-cuts/slots?date=${date}&serviceId=${longServiceId}`,
    );
    expect(longSlotsRes.status).toBe(200);
    const longLabels = longSlotsRes.body.slots.map((s: { label: string }) => s.label);
    expect(longLabels).toContain('09:00');
    expect(longLabels).not.toContain('09:30');
    expect(longLabels).not.toContain('10:00');
    expect(longLabels).not.toContain('10:30');
    expect(longLabels).not.toContain('11:00');
    expect(longLabels).toContain('11:30');

    // Ensure no client names/phones appear in slots payload
    expect(JSON.stringify(shortSlotsRes.body)).not.toContain('Yacine');
    expect(JSON.stringify(shortSlotsRes.body)).not.toContain('661223344');
  });

  it('creates PENDING appointment, validates Algerian phone, and fetches safe status', async () => {
    const app = createApp();
    const { shortServiceId, hiddenServiceId } = await setupBarberWithServices(app);
    const date = getNextWorkingDateStr();
    const startIso = algiersDateTimeToUtc(date, '09:00').toISOString();

    const invalidPhone = await request(app)
      .post('/api/public/barbers/atlas-cuts/appointments')
      .send({
        serviceId: shortServiceId,
        start: startIso,
        clientName: 'Client A',
        clientPhone: '023456789',
      });
    expect(invalidPhone.status).toBe(400);

    const inactiveSvc = await request(app)
      .post('/api/public/barbers/atlas-cuts/appointments')
      .send({
        serviceId: hiddenServiceId,
        start: startIso,
        clientName: 'Client A',
        clientPhone: '0555443322',
      });
    expect(inactiveSvc.status).toBe(404);

    const createRes = await request(app).post('/api/public/barbers/atlas-cuts/appointments').send({
      serviceId: shortServiceId,
      start: startIso,
      clientName: 'Sofiane',
      clientPhone: '0770 99 88 77',
      note: 'Skin fade please',
    });
    expect(createRes.status).toBe(201);
    expect(createRes.body.appointment.status).toBe('PENDING');
    expect(createRes.body.appointment.clientName).toBe('Sofiane');

    const statusRes = await request(app)
      .get(`/api/public/appointments/${createRes.body.appointment.id}`)
      .set('X-Booking-Token', createRes.body.statusToken);
    expect(statusRes.status).toBe(200);
    expect(statusRes.body.appointment).toMatchObject({
      id: createRes.body.appointment.id,
      status: 'PENDING',
      clientName: 'Sofiane',
      note: 'Skin fade please',
      barber: {
        shopName: 'Atlas Cuts',
        slug: 'atlas-cuts',
      },
    });
    expect(statusRes.body.appointment.barber.shop).toBeDefined();
    expect(statusRes.body.appointment.clientPhone).toBeUndefined();
  });

  it('keeps concurrent clients limited to their own appointment details', async () => {
    const app = createApp({ bookingRateLimitMax: 40 });
    const { shortServiceId } = await setupBarberWithServices(app);
    const date = getNextWorkingDateStr();
    const clients = Array.from({ length: 12 }, (_, index) => ({
      name: `Private Client ${index + 1}`,
      phone: `0551234${String(index).padStart(3, '0')}`,
      start: algiersDateTimeToUtc(
        date,
        `${String(9 + Math.floor(index / 2)).padStart(2, '0')}:${index % 2 === 0 ? '00' : '30'}`,
      ).toISOString(),
    }));

    const bookingResponses = await Promise.all(
      clients.map((client) =>
        request(app).post('/api/public/barbers/atlas-cuts/appointments').send({
          serviceId: shortServiceId,
          start: client.start,
          clientName: client.name,
          clientPhone: client.phone,
        }),
      ),
    );

    expect(bookingResponses.map((response) => response.status)).toEqual(
      Array.from({ length: clients.length }, () => 201),
    );

    const statusResponses = await Promise.all(
      bookingResponses.map((response) =>
        request(app)
          .get(`/api/public/appointments/${response.body.appointment.id}`)
          .set('X-Booking-Token', response.body.statusToken),
      ),
    );

    statusResponses.forEach((response, index) => {
      expect(response.status).toBe(200);
      expect(response.body.appointment.clientName).toBe(clients[index].name);
      expect(response.body.appointment.clientPhone).toBeUndefined();
      expect(response.body.appointment.clientName).not.toBe(
        clients[(index + 1) % clients.length].name,
      );
    });

    const crossAccessResponses = await Promise.all(
      bookingResponses.map((response, index) => {
        const other = bookingResponses[(index + 1) % bookingResponses.length];
        return request(app)
          .get(`/api/public/appointments/${response.body.appointment.id}`)
          .set('X-Booking-Token', other.body.statusToken);
      }),
    );
    expect(crossAccessResponses.map((response) => response.status)).toEqual(
      Array.from({ length: clients.length }, () => 404),
    );

    const slotsResponse = await request(app).get(
      `/api/public/barbers/atlas-cuts/slots?date=${date}&serviceId=${shortServiceId}`,
    );
    expect(slotsResponse.status).toBe(200);
    const publicAvailability = JSON.stringify(slotsResponse.body);
    clients.forEach((client) => expect(publicAvailability).not.toContain(client.name));
  });

  it('prevents concurrent double booking with 409 Conflict', async () => {
    const app = createApp();
    const { shortServiceId } = await setupBarberWithServices(app);
    const date = getNextWorkingDateStr();
    const startIso = algiersDateTimeToUtc(date, '14:00').toISOString();

    const [res1, res2] = await Promise.all([
      request(app).post('/api/public/barbers/atlas-cuts/appointments').send({
        serviceId: shortServiceId,
        start: startIso,
        clientName: 'Client One',
        clientPhone: '0550000001',
      }),
      request(app).post('/api/public/barbers/atlas-cuts/appointments').send({
        serviceId: shortServiceId,
        start: startIso,
        clientName: 'Client Two',
        clientPhone: '0550000002',
      }),
    ]);

    const statuses = [res1.status, res2.status].sort((a, b) => a - b);
    expect(statuses).toEqual([201, 409]);
  });

  it('rate-limits excessive public booking requests with 429', async () => {
    const app = createApp({ bookingRateLimitMax: 2 });
    const { shortServiceId } = await setupBarberWithServices(app);
    const date = getNextWorkingDateStr();

    const r1 = await request(app)
      .post('/api/public/barbers/atlas-cuts/appointments')
      .send({
        serviceId: shortServiceId,
        start: algiersDateTimeToUtc(date, '15:00').toISOString(),
        clientName: 'Client 1',
        clientPhone: '0550000001',
      });
    const r2 = await request(app)
      .post('/api/public/barbers/atlas-cuts/appointments')
      .send({
        serviceId: shortServiceId,
        start: algiersDateTimeToUtc(date, '15:30').toISOString(),
        clientName: 'Client 2',
        clientPhone: '0550000002',
      });
    const r3 = await request(app)
      .post('/api/public/barbers/atlas-cuts/appointments')
      .send({
        serviceId: shortServiceId,
        start: algiersDateTimeToUtc(date, '16:00').toISOString(),
        clientName: 'Client 3',
        clientPhone: '0550000003',
      });

    expect(r1.status).toBe(201);
    expect(r2.status).toBe(201);
    expect(r3.status).toBe(429);
  });

  it('lists shops and returns shop barbers without private fields', async () => {
    const app = createApp();
    await setupBarberWithServices(app);

    // Second barber joins the same shop "atlas-cuts" (starts PENDING until approved)
    const secondReg = await request(app).post('/api/auth/register').send({
      name: 'Yacine Pro',
      email: 'yacine@atlas.dz',
      password: 'password123',
      phone: '0661000000',
      joinShopSlug: 'atlas-cuts',
    });
    expect(secondReg.status).toBe(201);

    const shopsBefore = await request(app).get('/api/public/shops');
    expect(shopsBefore.status).toBe(200);
    expect(shopsBefore.body.shops[0].barbers).toHaveLength(1);

    await prisma.barberShopMembership.updateMany({
      where: { barberId: secondReg.body.barber.id },
      data: { status: 'APPROVED' },
    });

    const shopsRes = await request(app).get('/api/public/shops');
    expect(shopsRes.status).toBe(200);
    expect(shopsRes.body.shops).toHaveLength(1);
    expect(shopsRes.body.shops[0].barbers).toHaveLength(2);

    const shopRes = await request(app).get('/api/public/shops/atlas-cuts');
    expect(shopRes.status).toBe(200);
    expect(shopRes.body.shop.name).toBe('Atlas Cuts');
    expect(shopRes.body.shop.barbers).toHaveLength(2);
    expect(JSON.stringify(shopRes.body)).not.toContain('passwordHash');
    expect(JSON.stringify(shopRes.body)).not.toContain('karim@atlas.dz');
  });

  it('returns multi-day calendar availability counts per date for a barber', async () => {
    const app = createApp();
    const { shortServiceId } = await setupBarberWithServices(app);
    const startDate = getNextWorkingDateStr();

    // Baseline availability for 7 days
    const beforeRes = await request(app).get(
      `/api/public/barbers/atlas-cuts/availability?from=${startDate}&days=7&serviceId=${shortServiceId}`,
    );
    expect(beforeRes.status).toBe(200);
    expect(beforeRes.body.days).toHaveLength(7);

    const firstDayBefore = beforeRes.body.days[0];
    expect(firstDayBefore.isOff).toBe(false);
    expect(firstDayBefore.availableCount).toBe(20); // 09:00..19:00 in 30-min slots

    // Book one slot on startDate -> count should drop by 1
    await request(app)
      .post('/api/public/barbers/atlas-cuts/appointments')
      .send({
        serviceId: shortServiceId,
        start: algiersDateTimeToUtc(startDate, '10:00').toISOString(),
        clientName: 'Reda',
        clientPhone: '0550998877',
      });

    const afterRes = await request(app).get(
      `/api/public/barbers/atlas-cuts/availability?from=${startDate}&days=7&serviceId=${shortServiceId}`,
    );
    expect(afterRes.status).toBe(200);
    expect(afterRes.body.days[0].availableCount).toBe(19);
    expect(afterRes.body.days.some((d: { isOff: boolean }) => d.isOff)).toBe(true); // Friday is off
  });

  it('sticks to the chosen shop on booking creation and appointment lookup for multi-shop barbers', async () => {
    const app = createApp();
    const owner1 = request.agent(app);
    await owner1.post('/api/owner/auth/register').send({
      name: 'Owner Alpha',
      email: 'owner-alpha@test.dz',
      password: 'password123',
      phone: '0550111111',
      shopName: 'Shop Alpha',
      shopSlug: 'shop-alpha',
      address: 'Rue Alpha, Alger',
    });

    const owner2 = request.agent(app);
    await owner2.post('/api/owner/auth/register').send({
      name: 'Owner Beta',
      email: 'owner-beta@test.dz',
      password: 'password123',
      phone: '0550222222',
      shopName: 'Shop Beta',
      shopSlug: 'shop-beta',
      address: 'Rue Beta, Oran',
    });

    const barberAgent = request.agent(app);
    const barberReg = await barberAgent.post('/api/auth/register').send({
      name: 'Multi Barber',
      email: 'multi@test.dz',
      password: 'password123',
      phone: '0661555555',
      joinShopSlugs: ['shop-alpha', 'shop-beta'],
    });
    expect(barberReg.status).toBe(201);
    const barberSlug = barberReg.body.barber.slug as string;

    const svcRes = await barberAgent.post('/api/barber/services').send({
      name: 'Cut',
      durationMinutes: 30,
      price: 500,
      isActive: true,
    });
    const serviceId = svcRes.body.service.id as string;

    const [shop1Res, shop2Res] = await Promise.all([
      owner1.get('/api/owner/shop'),
      owner2.get('/api/owner/shop'),
    ]);
    await owner1
      .patch(`/api/owner/barbers/${shop1Res.body.shop.memberships[0].id}/status`)
      .send({ status: 'APPROVED' });
    await owner2
      .patch(`/api/owner/barbers/${shop2Res.body.shop.memberships[0].id}/status`)
      .send({ status: 'APPROVED' });

    const workDate = getNextWorkingDateStr();
    const startUtc = algiersDateTimeToUtc(workDate, '11:00').toISOString();

    // Booking with a non-member / nonexistent shopSlug should be rejected cleanly
    const invalidShopRes = await request(app)
      .post(`/api/public/barbers/${barberSlug}/appointments`)
      .send({
        serviceId,
        shopSlug: 'unknown-shop',
        start: startUtc,
        clientName: 'Client Test',
        clientPhone: '0550777888',
      });
    expect(invalidShopRes.status).toBe(404);

    // Booking at the second shop ("shop-beta") must persist and return Shop Beta everywhere
    const createRes = await request(app)
      .post(`/api/public/barbers/${barberSlug}/appointments`)
      .send({
        serviceId,
        shopSlug: 'shop-beta',
        start: startUtc,
        clientName: 'Client Test',
        clientPhone: '0550777888',
      });
    expect(createRes.status).toBe(201);
    expect(createRes.body.appointment.shop).toMatchObject({
      slug: 'shop-beta',
      name: 'Shop Beta',
      address: 'Rue Beta, Oran',
    });

    const getRes = await request(app)
      .get(`/api/public/appointments/${createRes.body.appointment.id}`)
      .set('X-Booking-Token', createRes.body.statusToken);
    expect(getRes.status).toBe(200);
    expect(getRes.body.appointment.shop).toMatchObject({
      slug: 'shop-beta',
      name: 'Shop Beta',
      address: 'Rue Beta, Oran',
    });
  });
});
