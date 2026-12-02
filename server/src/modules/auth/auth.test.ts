import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { prisma } from '../../db/prisma.js';
import { resetDatabase } from '../../test/dbHelpers.js';

const app = createApp();

describe('Auth API', () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  it('registers a barber, sets httpOnly cookie, and returns profile via /me', async () => {
    const agent = request.agent(app);

    const regRes = await agent.post('/api/auth/register').send({
      name: 'Amine Hadj',
      email: 'amine@salon.dz',
      password: 'password123',
      phone: '0551234567',
      shopName: 'Amine Cuts',
    });

    expect(regRes.status).toBe(201);
    expect(regRes.body.barber).toMatchObject({
      name: 'Amine Hadj',
      email: 'amine@salon.dz',
      phone: '+213551234567',
      shopName: 'Amine Cuts',
      slug: 'amine-cuts',
      slotMinutes: 30,
    });
    expect(regRes.body.barber.passwordHash).toBeUndefined();

    const setCookieHeader = regRes.headers['set-cookie'];
    expect(setCookieHeader).toBeDefined();
    expect(String(setCookieHeader)).toContain('HttpOnly');

    const workingHoursCount = await prisma.workingHours.count({
      where: { barberId: regRes.body.barber.id },
    });
    expect(workingHoursCount).toBe(7);

    const meRes = await agent.get('/api/auth/me');
    expect(meRes.status).toBe(200);
    expect(meRes.body.barber.email).toBe('amine@salon.dz');
  });

  it('rejects duplicate email or slug with 409', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Barber One',
      email: 'one@salon.dz',
      password: 'password123',
      phone: '+213661234567',
      shopName: 'Shop One',
      slug: 'my-shop',
    });

    const dupEmail = await request(app).post('/api/auth/register').send({
      name: 'Barber Two',
      email: 'one@salon.dz',
      password: 'password123',
      phone: '0771234567',
      shopName: 'Shop Two',
      slug: 'my-shop-2',
    });
    expect(dupEmail.status).toBe(409);

    const dupSlug = await request(app).post('/api/auth/register').send({
      name: 'Barber Two',
      email: 'two@salon.dz',
      password: 'password123',
      phone: '0771234567',
      shopName: 'Shop Two',
      slug: 'my-shop',
    });
    expect(dupSlug.status).toBe(409);
  });

  it('rejects invalid Algerian phone numbers', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Amine',
      email: 'badphone@salon.dz',
      password: 'password123',
      phone: '021123456',
      shopName: 'Bad Phone Shop',
    });
    expect(res.status).toBe(400);
  });

  it('logs in, checks /me, and logs out', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Karim',
      email: 'karim@salon.dz',
      password: 'secretpassword',
      phone: '0770112233',
      shopName: 'Karim Barber',
    });

    const agent = request.agent(app);

    const badLogin = await agent.post('/api/auth/login').send({
      email: 'karim@salon.dz',
      password: 'wrongpassword',
    });
    expect(badLogin.status).toBe(401);

    const loginRes = await agent.post('/api/auth/login').send({
      email: 'karim@salon.dz',
      password: 'secretpassword',
    });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.barber.slug).toBe('karim-barber');
    expect(loginRes.body.barber.passwordHash).toBeUndefined();

    const meRes = await agent.get('/api/auth/me');
    expect(meRes.status).toBe(200);

    const logoutRes = await agent.post('/api/auth/logout');
    expect(logoutRes.status).toBe(200);

    const meAfterLogout = await agent.get('/api/auth/me');
    expect(meAfterLogout.status).toBe(401);
  });

  it('returns 401 on /me when unauthenticated', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
  });

  it('allows a second barber to register under an existing barbershop via joinShopSlug', async () => {
    const first = await request(app).post('/api/auth/register').send({
      name: 'Owner Karim',
      email: 'owner@atlas.dz',
      password: 'password123',
      phone: '0551111111',
      shopName: 'Atlas Shop',
      slug: 'atlas-shop',
    });
    expect(first.status).toBe(201);
    expect(first.body.barber.shop).toMatchObject({
      name: 'Atlas Shop',
      slug: 'atlas-shop',
    });

    const second = await request(app).post('/api/auth/register').send({
      name: 'Barber Yacine',
      email: 'yacine@atlas.dz',
      password: 'password123',
      phone: '0662222222',
      joinShopSlug: 'atlas-shop',
    });
    expect(second.status).toBe(201);
    expect(second.body.barber.shopId).toBe(first.body.barber.shopId);
    expect(second.body.barber.shopName).toBe('Atlas Shop');
    expect(second.body.barber.slug).toBe('barber-yacine-atlas-shop');

    const missingShop = await request(app).post('/api/auth/register').send({
      name: 'Ghost Barber',
      email: 'ghost@atlas.dz',
      password: 'password123',
      phone: '0773333333',
      joinShopSlug: 'non-existent-shop',
    });
    expect(missingShop.status).toBe(404);
  });
});
