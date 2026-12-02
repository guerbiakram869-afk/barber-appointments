import type { Prisma } from '@prisma/client';
import { prisma } from '../db/prisma.js';

const locks = new Map<string, Promise<void>>();

/**
 * Serializes booking mutations in this process and holds a database row lock
 * for the full transaction so other server processes wait before checking slots.
 */
export async function withBarberBookingLock<T>(
  barberId: string,
  fn: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  const prev = locks.get(barberId) ?? Promise.resolve();
  let release!: () => void;
  const next = new Promise<void>((resolve) => {
    release = resolve;
  });
  const chained = prev.then(() => next);
  locks.set(barberId, chained);

  await prev;
  try {
    await prisma.barberBookingMutex.upsert({
      where: { barberId },
      update: {},
      create: { barberId },
    });

    return await prisma.$transaction(async (tx) => {
      // Updating the mutex row holds its database write lock until commit.
      await tx.barberBookingMutex.update({
        where: { barberId },
        data: { revision: { increment: 1 } },
      });
      return fn(tx);
    });
  } finally {
    release();
    if (locks.get(barberId) === chained) {
      locks.delete(barberId);
    }
  }
}
