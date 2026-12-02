import { addDays } from 'date-fns';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { resetDatabase } from '../../test/dbHelpers.js';
import {
  algiersDateTimeToUtc,
  formatDateInAlgiers,
  getAlgiersDayBoundsUtc,
  getAlgiersWeekday,
} from '../../utils/timezone.js';

function getNextWorkingDateStr(): string {
  let candidate = addDays(new Date(), 3);
  while (getAlgiersWeekday(formatDateInAlgiers(candidate)) === 5) {
    candidate = addDays(candidate, 1);
  }
  return formatDateInAlgiers(candidate);
}

const app = createApp();

describe('Shop Owner Portal & Barber Approval Flow', () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  it('registers shop owner, keeps newly registered barber PENDING until owner approves, then exposes barber publicly', async () => {
    const ownerAgent = request.agent(app);
    const regOwner = await ownerAgent.post('/api/owner/auth/register').send({
      name: 'Owner Rachid',
      email: 'owner@royal.dz',
      password: 'password123',
      phone: '0550111222',
      shopName: 'Royal Cuts',
      shopSlug: 'royal-cuts',
      address: 'Bab Ezzouar, Alger',
    });
    expect(regOwner.status).toBe(201);
    expect(regOwner.body.shop.slug).toBe('royal-cuts');

    // Barber registers and chooses Royal Cuts
    const barberAgent = request.agent(app);
    const regBarber = await barberAgent.post('/api/auth/register').send({
      name: 'Amine Stylist',
      email: 'amine@royal.dz',
      password: 'password123',
      phone: '0661333444',
      joinShopSlugs: ['royal-cuts'],
    });
    expect(regBarber.status).toBe(201);
    expect(regBarber.body.barber.memberships).toHaveLength(1);
    expect(regBarber.body.barber.memberships[0].status).toBe('PENDING');

    // Before owner approval, public shop shows 0 barbers
    const publicBefore = await request(app).get('/api/public/shops/royal-cuts');
    expect(publicBefore.status).toBe(200);
    expect(publicBefore.body.shop.barbers).toHaveLength(0);

    // Owner sees pending barber and approves
    const ownerShopRes = await ownerAgent.get('/api/owner/shop');
    expect(ownerShopRes.status).toBe(200);
    expect(ownerShopRes.body.shop.memberships).toHaveLength(1);
    const membershipId = ownerShopRes.body.shop.memberships[0].id as string;

    const approveRes = await ownerAgent
      .patch(`/api/owner/barbers/${membershipId}/status`)
      .send({ status: 'APPROVED' });
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.membership.status).toBe('APPROVED');

    // After approval, barber appears publicly & on /api/auth/me as APPROVED
    const publicAfter = await request(app).get('/api/public/shops/royal-cuts');
    expect(publicAfter.body.shop.barbers).toHaveLength(1);
    expect(publicAfter.body.shop.barbers[0].name).toBe('Amine Stylist');

    const meRes = await barberAgent.get('/api/auth/me');
    expect(meRes.body.barber.memberships[0].status).toBe('APPROVED');
  });

  it('supports a barber working in multiple shops once approved by both owners', async () => {
    const owner1 = request.agent(app);
    await owner1.post('/api/owner/auth/register').send({
      name: 'Owner One',
      email: 'o1@shop.dz',
      password: 'password123',
      phone: '0550111111',
      shopName: 'Shop Alpha',
      shopSlug: 'shop-alpha',
    });

    const owner2 = request.agent(app);
    await owner2.post('/api/owner/auth/register').send({
      name: 'Owner Two',
      email: 'o2@shop.dz',
      password: 'password123',
      phone: '0550222222',
      shopName: 'Shop Beta',
      shopSlug: 'shop-beta',
    });

    const barberAgent = request.agent(app);
    const regBarber = await barberAgent.post('/api/auth/register').send({
      name: 'Multi Barber',
      email: 'multi@barber.dz',
      password: 'password123',
      phone: '0770333333',
      joinShopSlugs: ['shop-alpha', 'shop-beta'],
    });
    expect(regBarber.status).toBe(201);
    expect(regBarber.body.barber.memberships).toHaveLength(2);

    const s1 = await owner1.get('/api/owner/shop');
    const s2 = await owner2.get('/api/owner/shop');
    await owner1
      .patch(`/api/owner/barbers/${s1.body.shop.memberships[0].id}/status`)
      .send({ status: 'APPROVED' });
    await owner2
      .patch(`/api/owner/barbers/${s2.body.shop.memberships[0].id}/status`)
      .send({ status: 'APPROVED' });

    const meRes = await barberAgent.get('/api/auth/me');
    const approvedShops = meRes.body.barber.memberships.filter(
      (m: { status: string }) => m.status === 'APPROVED',
    );
    expect(approvedShops).toHaveLength(2);
  });

  it('blocks a logged-in barber from accessing owner endpoints', async () => {
    const ownerAgent = request.agent(app);
    await ownerAgent.post('/api/owner/auth/register').send({
      name: 'Owner Test',
      email: 'owner@block.dz',
      password: 'password123',
      phone: '0550111111',
      shopName: 'Block Shop',
      shopSlug: 'block-shop',
    });

    const barberAgent = request.agent(app);
    await barberAgent.post('/api/auth/register').send({
      name: 'Blocked Barber',
      email: 'barber@block.dz',
      password: 'password123',
      phone: '0661222222',
      joinShopSlugs: ['block-shop'],
    });

    const ownerShopTry = await barberAgent.get('/api/owner/shop');
    expect(ownerShopTry.status).toBe(403);
  });

  it('returns the barber calendar for an approved barber in the owner shop and hides other-shop client details', async () => {
    const owner1 = request.agent(app);
    await owner1.post('/api/owner/auth/register').send({
      name: 'Owner Alpha',
      email: 'cal-o1@shop.dz',
      password: 'password123',
      phone: '0550111111',
      shopName: 'Alpha Shop',
      shopSlug: 'alpha-shop',
    });

    const owner2 = request.agent(app);
    await owner2.post('/api/owner/auth/register').send({
      name: 'Owner Beta',
      email: 'cal-o2@shop.dz',
      password: 'password123',
      phone: '0550222222',
      shopName: 'Beta Shop',
      shopSlug: 'beta-shop',
    });

    const barberAgent = request.agent(app);
    const regBarber = await barberAgent.post('/api/auth/register').send({
      name: 'Calendar Barber',
      email: 'cal@barber.dz',
      password: 'password123',
      phone: '0770444444',
      joinShopSlugs: ['alpha-shop', 'beta-shop'],
    });
    const barberId = regBarber.body.barber.id as string;
    const barberSlug = regBarber.body.barber.slug as string;

    // Before approval, owner cannot view the barber calendar
    const unapprovedRes = await owner1.get(`/api/owner/barbers/${barberId}/calendar`);
    expect(unapprovedRes.status).toBe(404);

    const [s1, s2] = await Promise.all([
      owner1.get('/api/owner/shop'),
      owner2.get('/api/owner/shop'),
    ]);
    await owner1
      .patch(`/api/owner/barbers/${s1.body.shop.memberships[0].id}/status`)
      .send({ status: 'APPROVED' });
    await owner2
      .patch(`/api/owner/barbers/${s2.body.shop.memberships[0].id}/status`)
      .send({ status: 'APPROVED' });

    const svcRes = await barberAgent.post('/api/barber/services').send({
      name: 'Fade',
      durationMinutes: 30,
      price: 700,
      isActive: true,
    });
    const serviceId = svcRes.body.service.id as string;

    const workDate = getNextWorkingDateStr();
    const bounds = getAlgiersDayBoundsUtc(workDate);

    await request(app)
      .post(`/api/public/barbers/${barberSlug}/appointments`)
      .send({
        serviceId,
        shopSlug: 'alpha-shop',
        start: algiersDateTimeToUtc(workDate, '10:00').toISOString(),
        clientName: 'Alpha Client',
        clientPhone: '0550991122',
      });

    await request(app)
      .post(`/api/public/barbers/${barberSlug}/appointments`)
      .send({
        serviceId,
        shopSlug: 'beta-shop',
        start: algiersDateTimeToUtc(workDate, '11:00').toISOString(),
        clientName: 'Beta Secret Client',
        clientPhone: '0550993344',
      });

    const calRes = await owner1.get(
      `/api/owner/barbers/${barberId}/calendar?from=${encodeURIComponent(bounds.start.toISOString())}&to=${encodeURIComponent(bounds.end.toISOString())}`,
    );
    expect(calRes.status).toBe(200);
    expect(calRes.body.barber.id).toBe(barberId);
    expect(calRes.body.workingHours).toHaveLength(7);
    expect(calRes.body.appointments).toHaveLength(1);
    expect(calRes.body.appointments[0].clientName).toBe('Alpha Client');
    expect(calRes.body.externalBusySlots).toHaveLength(1);
    expect(JSON.stringify(calRes.body)).not.toContain('Beta Secret Client');
    expect(JSON.stringify(calRes.body)).not.toContain('0550993344');
  });
});
