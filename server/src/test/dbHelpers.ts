import { prisma } from '../db/prisma.js';

export async function resetDatabase() {
  await prisma.appointment.deleteMany();
  await prisma.blockedSlot.deleteMany();
  await prisma.service.deleteMany();
  await prisma.workingHours.deleteMany();
  await prisma.barberShopMembership.deleteMany();
  await prisma.barber.deleteMany();
  await prisma.shop.deleteMany();
  await prisma.shopOwner.deleteMany();
}
