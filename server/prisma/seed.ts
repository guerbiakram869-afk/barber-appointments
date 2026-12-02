import '../src/config/loadEnv.js';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const passwordHash = await bcrypt.hash('barber1234', 10);

  const owner = await prisma.shopOwner.upsert({
    where: { email: 'owner@salon-atlas.dz' },
    update: {},
    create: {
      name: 'Rachid Atlas',
      email: 'owner@salon-atlas.dz',
      passwordHash,
      phone: '+213550123456',
    },
  });

  const shop = await prisma.shop.upsert({
    where: { slug: 'salon-atlas' },
    update: {
      ownerId: owner.id,
      name: 'Salon Atlas',
      phone: '+213550123456',
      address: 'Rue Didouche Mourad, Alger',
      locationUrl: 'https://maps.google.com/?q=Rue+Didouche+Mourad,+Alger',
    },
    create: {
      ownerId: owner.id,
      name: 'Salon Atlas',
      slug: 'salon-atlas',
      phone: '+213550123456',
      address: 'Rue Didouche Mourad, Alger',
      locationUrl: 'https://maps.google.com/?q=Rue+Didouche+Mourad,+Alger',
    },
  });

  // Barber 1: Karim Benali (Friday off)
  const karim = await prisma.barber.upsert({
    where: { email: 'karim@barber.dz' },
    update: { shopId: shop.id, shopName: shop.name, slug: 'karim-benali' },
    create: {
      shopId: shop.id,
      name: 'Karim Benali',
      email: 'karim@barber.dz',
      passwordHash,
      phone: '+213550123456',
      shopName: shop.name,
      slug: 'karim-benali',
      slotMinutes: 30,
    },
  });

  await prisma.barberShopMembership.upsert({
    where: { barberId_shopId: { barberId: karim.id, shopId: shop.id } },
    update: { status: 'APPROVED' },
    create: { barberId: karim.id, shopId: shop.id, status: 'APPROVED' },
  });

  const karimSchedule = [
    { weekday: 0, startTime: '09:00', endTime: '19:00', isOff: false },
    { weekday: 1, startTime: '09:00', endTime: '19:00', isOff: false },
    { weekday: 2, startTime: '09:00', endTime: '19:00', isOff: false },
    { weekday: 3, startTime: '09:00', endTime: '19:00', isOff: false },
    { weekday: 4, startTime: '09:00', endTime: '19:00', isOff: false },
    { weekday: 5, startTime: '09:00', endTime: '19:00', isOff: true },
    { weekday: 6, startTime: '10:00', endTime: '18:00', isOff: false },
  ];

  for (const wh of karimSchedule) {
    await prisma.workingHours.upsert({
      where: { barberId_weekday: { barberId: karim.id, weekday: wh.weekday } },
      update: wh,
      create: { barberId: karim.id, ...wh },
    });
  }

  if ((await prisma.service.count({ where: { barberId: karim.id } })) === 0) {
    await prisma.service.createMany({
      data: [
        { barberId: karim.id, name: 'Classic Haircut', durationMinutes: 30, price: 600 },
        { barberId: karim.id, name: 'Fade & Lineup', durationMinutes: 30, price: 800 },
        { barberId: karim.id, name: 'Beard Trim', durationMinutes: 30, price: 400 },
        { barberId: karim.id, name: 'Haircut + Beard Combo', durationMinutes: 60, price: 1100 },
      ],
    });
  }

  // Barber 2 in the same shop: Yacine Merad (Tuesday & Friday off)
  const yacine = await prisma.barber.upsert({
    where: { email: 'yacine@barber.dz' },
    update: { shopId: shop.id, shopName: shop.name },
    create: {
      shopId: shop.id,
      name: 'Yacine Merad',
      email: 'yacine@barber.dz',
      passwordHash,
      phone: '+213661987654',
      shopName: shop.name,
      slug: 'yacine-merad',
      slotMinutes: 30,
    },
  });

  await prisma.barberShopMembership.upsert({
    where: { barberId_shopId: { barberId: yacine.id, shopId: shop.id } },
    update: { status: 'APPROVED' },
    create: { barberId: yacine.id, shopId: shop.id, status: 'APPROVED' },
  });

  const yacineSchedule = [
    { weekday: 0, startTime: '10:00', endTime: '20:00', isOff: false },
    { weekday: 1, startTime: '10:00', endTime: '20:00', isOff: false },
    { weekday: 2, startTime: '10:00', endTime: '20:00', isOff: true },
    { weekday: 3, startTime: '10:00', endTime: '20:00', isOff: false },
    { weekday: 4, startTime: '10:00', endTime: '20:00', isOff: false },
    { weekday: 5, startTime: '10:00', endTime: '20:00', isOff: true },
    { weekday: 6, startTime: '09:00', endTime: '19:00', isOff: false },
  ];

  for (const wh of yacineSchedule) {
    await prisma.workingHours.upsert({
      where: { barberId_weekday: { barberId: yacine.id, weekday: wh.weekday } },
      update: wh,
      create: { barberId: yacine.id, ...wh },
    });
  }

  if ((await prisma.service.count({ where: { barberId: yacine.id } })) === 0) {
    await prisma.service.createMany({
      data: [
        { barberId: yacine.id, name: 'Modern Taper Fade', durationMinutes: 30, price: 700 },
        { barberId: yacine.id, name: 'Scissor Cut & Style', durationMinutes: 60, price: 1000 },
        { barberId: yacine.id, name: 'Hot Towel Shave', durationMinutes: 30, price: 500 },
      ],
    });
  }

  console.log(
    `Seeded owner ${owner.email} and shop "${shop.name}" (${shop.slug}) with barbers: ${karim.slug}, ${yacine.slug}`,
  );
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
