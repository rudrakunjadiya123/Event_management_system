import type { PrismaClient } from '@prisma/client';
import { AppError } from '../models/errors';
import { lockActiveEvent, lockEvent } from './events';

function requireBeforeStart(startsAt: Date, now: Date) {
  if (startsAt <= now) throw new AppError(409, 'EVENT_STARTED', 'This event has already started.');
}

const bookingNotFound = () => new AppError(404, 'BOOKING_NOT_FOUND', 'This booking could not be found.');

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

    async mine(userId: string) {
      return await db.booking.findMany({
        where: { userId },
        orderBy: [{ bookedAt: 'desc' }, { id: 'desc' }],
        include: { event: true },
      });
    },

    async cancel(userId: string, id: string) {
      return await db.$transaction(async (tx) => {
        // This preliminary read only locates the event. Reserve the event lock before modifying either row.
        const original = await tx.booking.findUnique({ where: { id }, select: { eventId: true, userId: true } });
        if (!original) throw bookingNotFound();
        if (original.userId !== userId) throw new AppError(403, 'NOT_BOOKING_OWNER', 'Only the booking owner can cancel it.');

        const { startsAt, id: eventId } = await lockEvent(tx, original.eventId);
        const current = await tx.booking.findUnique({ where: { id } });
        if (!current) throw bookingNotFound();
        if (current.status === 'CANCELLED') throw new AppError(409, 'ALREADY_CANCELLED', 'This booking is already cancelled.');

        const cancelledAt = clock();
        requireBeforeStart(startsAt, cancelledAt);
        const booking = await tx.booking.update({ where: { id }, data: { status: 'CANCELLED', cancelledAt } });
        const event = await tx.event.update({ where: { id: eventId }, data: { availableSeats: { increment: current.tickets } } });
        return { ...booking, event };
      }, { isolationLevel: 'ReadCommitted' });
    },
  };
}

export type BookingService = ReturnType<typeof bookingService>;
