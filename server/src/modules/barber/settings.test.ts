import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { resetDatabase } from '../../test/dbHelpers.js';

const app = createApp();

async function registerAndGetAgent(email = 'barber@salon.dz', slug = 'salon-test') {
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/register').send({
    name: 'Test Barber',
    email,
    password: 'password123',
    phone: '0551234567',
    shopName: 'Test Salon',
    slug,
  });
  expect(res.status).toBe(201);
  return agent;
}

describe('Barber Settings API', () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  it('requires auth for all barber settings routes', async () => {
    const res1 = await request(app).get('/api/barber/working-hours');
    const res2 = await request(app).get('/api/barber/services');
    const res3 = await request(app).get('/api/barber/blocked-slots');
    expect(res1.status).toBe(401);
    expect(res2.status).toBe(401);
    expect(res3.status).toBe(401);
  });

  it('gets and updates working hours with validation', async () => {
    const agent = await registerAndGetAgent();

    const getRes = await agent.get('/api/barber/working-hours');
    expect(getRes.status).toBe(200);
    expect(getRes.body.workingHours).toHaveLength(7);

    const invalidRes = await agent.put('/api/barber/working-hours').send({
      workingHours: [{ weekday: 1, startTime: '18:00', endTime: '09:00', isOff: false }],
    });
    expect(invalidRes.status).toBe(400);

    const putRes = await agent.put('/api/barber/working-hours').send({
      workingHours: [
        { weekday: 0, startTime: '10:00', endTime: '20:00', isOff: false },
        { weekday: 5, startTime: '09:00', endTime: '19:00', isOff: true },
      ],
    });
    expect(putRes.status).toBe(200);
    const sunday = putRes.body.workingHours.find((w: { weekday: number }) => w.weekday === 0);
    expect(sunday.startTime).toBe('10:00');
    expect(sunday.endTime).toBe('20:00');
  });

  it('supports full CRUD for services and enforces ownership', async () => {
    const agent1 = await registerAndGetAgent('b1@salon.dz', 'shop-1');
    const agent2 = await registerAndGetAgent('b2@salon.dz', 'shop-2');

    const createRes = await agent1.post('/api/barber/services').send({
      name: 'Classic Cut',
      durationMinutes: 30,
      price: 600,
    });
    expect(createRes.status).toBe(201);
    const serviceId = createRes.body.service.id;

    const listRes = await agent1.get('/api/barber/services');
    expect(listRes.status).toBe(200);
    expect(listRes.body.services).toHaveLength(1);

    // Other barber cannot modify or delete
    const otherPatch = await agent2.patch(`/api/barber/services/${serviceId}`).send({ price: 900 });
    expect(otherPatch.status).toBe(404);

    const patchRes = await agent1
      .patch(`/api/barber/services/${serviceId}`)
      .send({ price: 700, isActive: false });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.service.price).toBe(700);
    expect(patchRes.body.service.isActive).toBe(false);

    const delRes = await agent1.delete(`/api/barber/services/${serviceId}`);
    expect(delRes.status).toBe(200);

    const listAfter = await agent1.get('/api/barber/services');
    expect(listAfter.body.services).toHaveLength(0);
  });

  it('supports CRUD for blocked slots with date validation and ownership', async () => {
    const agent1 = await registerAndGetAgent('b1@salon.dz', 'shop-1');
    const agent2 = await registerAndGetAgent('b2@salon.dz', 'shop-2');

    const badBlock = await agent1.post('/api/barber/blocked-slots').send({
      start: '2026-12-10T14:00:00.000Z',
      end: '2026-12-10T12:00:00.000Z',
    });
    expect(badBlock.status).toBe(400);

    const createRes = await agent1.post('/api/barber/blocked-slots').send({
      start: '2026-12-10T12:00:00.000Z',
      end: '2026-12-10T13:00:00.000Z',
      reason: 'Lunch break',
    });
    expect(createRes.status).toBe(201);
    const blockId = createRes.body.blockedSlot.id;

    const listRes = await agent1.get(
      '/api/barber/blocked-slots?from=2026-12-10T00:00:00.000Z&to=2026-12-11T00:00:00.000Z',
    );
    expect(listRes.status).toBe(200);
    expect(listRes.body.blockedSlots).toHaveLength(1);

    const otherDel = await agent2.delete(`/api/barber/blocked-slots/${blockId}`);
    expect(otherDel.status).toBe(404);

    const delRes = await agent1.delete(`/api/barber/blocked-slots/${blockId}`);
    expect(delRes.status).toBe(200);
  });

  it('gets and updates shop location (address and locationUrl)', async () => {
    const agent = await registerAndGetAgent('loc@salon.dz', 'loc-shop');

    const getRes = await agent.get('/api/barber/shop');
    expect(getRes.status).toBe(200);
    expect(getRes.body.shop.slug).toBe('loc-shop');

    const invalidUrl = await agent.patch('/api/barber/shop').send({
      locationUrl: 'not-a-url',
    });
    expect(invalidUrl.status).toBe(400);

    const patchRes = await agent.patch('/api/barber/shop').send({
      address: 'Hydra, Alger',
      locationUrl: 'https://maps.google.com/?q=Hydra+Alger',
    });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.shop.address).toBe('Hydra, Alger');
    expect(patchRes.body.shop.locationUrl).toBe('https://maps.google.com/?q=Hydra+Alger');
  });

  it('adds another barber to the shop and lists all barbers in the shop', async () => {
    const agent = await registerAndGetAgent('owner@testshop.dz', 'test-shop');

    await agent.post('/api/barber/services').send({
      name: 'Haircut',
      durationMinutes: 30,
      price: 600,
    });

    const addRes = await agent.post('/api/barber/shop/barbers').send({
      name: 'Nabil Barber',
      email: 'nabil@testshop.dz',
      password: 'password123',
      phone: '0661234567',
      copyServices: true,
    });
    expect(addRes.status).toBe(201);
    expect(addRes.body.barber.name).toBe('Nabil Barber');
    expect(addRes.body.barber._count.services).toBe(1);

    const shopRes = await agent.get('/api/barber/shop');
    expect(shopRes.status).toBe(200);
    expect(shopRes.body.shop.barbers).toHaveLength(2);
  });
});
