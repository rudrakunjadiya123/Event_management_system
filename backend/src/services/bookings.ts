import type { PrismaClient } from '@prisma/client';
import { AppError } from '../models/errors';
import { lockActiveEvent } from './events';

function requireBeforeStart(startsAt: Date, now: Date) {
  if (startsAt <= now) throw new AppError(409, 'EVENT_STARTED', 'This event has already started.');
}

export function bookingService(db: PrismaClient, clock: () => Date) {
  return {
    async book(userId: string, eventId: string, tickets: number) {
      return await db.$transaction(async (tx) => {
        const event = await lockActiveEvent(tx, eventId);
        const bookedAt = clock();
        requireBeforeStart(event.startsAt, bookedAt);
        if (tickets > event.availableSeats) {
          throw new AppError(409, 'INSUFFICIENT_SEATS', 'There are not enough seats available.');
        }
        await tx.event.update({ where: { id: eventId }, data: { availableSeats: { decrement: tickets } } });
        return await tx.booking.create({
          data: { userId, eventId, tickets, totalPrice: event.ticketPrice.mul(tickets), bookedAt },
          include: { event: true },
        });
      }, { isolationLevel: 'ReadCommitted' });
    },
  };
}

export type BookingService = ReturnType<typeof bookingService>;
