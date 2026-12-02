import { subHours } from 'date-fns';
import cron from 'node-cron';
import { prisma } from '../db/prisma.js';

const PENDING_EXPIRY_HOURS = 12;

/**
 * Marks PENDING appointments older than 12 hours as EXPIRED so they release their held slots.
 */
export async function expirePendingAppointments(
  now = new Date(),
): Promise<{ expiredCount: number }> {
  const cutoff = subHours(now, PENDING_EXPIRY_HOURS);
  const result = await prisma.appointment.updateMany({
    where: {
      status: 'PENDING',
      createdAt: { lt: cutoff },
    },
    data: {
      status: 'EXPIRED',
    },
  });
  return { expiredCount: result.count };
}

export function startExpirePendingJob() {
  return cron.schedule('*/10 * * * *', async () => {
    try {
      const { expiredCount } = await expirePendingAppointments();
      if (expiredCount > 0) {
        console.log(`Expired ${expiredCount} pending appointment(s)`);
      }
    } catch (err) {
      console.error('Failed to expire pending appointments:', err);
    }
  });
}
