import type { Event, Prisma, PrismaClient } from '@prisma/client';
import { AppError } from '../models/errors';

export const eventNotFound = () => new AppError(404, 'EVENT_NOT_FOUND', 'This event could not be found.');

export async function lockEvent(tx: Prisma.TransactionClient, id: string) {
  // Inventory mutations acquire the event lock before reading or changing booking state.
  await tx.$queryRaw`SELECT id FROM "Event" WHERE id = ${id}::uuid FOR UPDATE`;
  const event = await tx.event.findUnique({ where: { id } });
  if (!event) throw eventNotFound();
  return event;
}

export function withActiveEvent<T>(
  db: PrismaClient,
  id: string,
  mutation: (tx: Prisma.TransactionClient, event: Event) => Promise<T>,
) {
  return db.$transaction(async (tx) => {
    const event = await lockEvent(tx, id);
    if (event.deletedAt) throw eventNotFound();
    return await mutation(tx, event);
  }, { isolationLevel: 'ReadCommitted' });
}
