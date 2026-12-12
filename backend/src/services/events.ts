import { Prisma, type PrismaClient } from '@prisma/client';
import { AppError } from '../models/errors';
import type { CreateEvent, EventFilters, UpdateEvent } from '../models/event';
import { maxCapacity } from '../models/event';

const eventNotFound = () => new AppError(404, 'EVENT_NOT_FOUND', 'This event could not be found.');

export async function lockEvent(tx: Prisma.TransactionClient, id: string) {
  // Inventory operations acquire this same row first, before reading or changing bookings.
  await tx.$queryRaw`SELECT id FROM "Event" WHERE id = ${id}::uuid FOR UPDATE`;
  const event = await tx.event.findUnique({ where: { id } });
  if (!event) throw eventNotFound();
  return event;
}

export async function lockActiveEvent(tx: Prisma.TransactionClient, id: string) {
  const event = await lockEvent(tx, id);
  if (event.deletedAt) throw eventNotFound();
  return event;
}

async function hasConfirmedBookings(tx: Prisma.TransactionClient, eventId: string) {
  return !!await tx.booking.findFirst({ where: { eventId, status: 'CONFIRMED' }, select: { id: true } });
}

function matchText(input: string | undefined): Prisma.StringFilter | undefined {
  if (!input) return undefined;
  // Prisma's contains translates to ILIKE. Escape pattern metacharacters for literal searches.
  return { contains: input.replace(/[\\%_]/g, (character) => '\\' + character), mode: 'insensitive' };
}

const eventOrder: Prisma.EventOrderByWithRelationInput[] = [{ startsAt: 'asc' }, { id: 'asc' }];

export function eventService(db: PrismaClient, clock: () => Date) {
  return {
    async create(input: CreateEvent) {
      return await db.event.create({ data: { ...input, capacity: input.availableSeats } });
    },

    async upcoming(filters: EventFilters = {}) {
      return await db.event.findMany({
        where: {
          deletedAt: null,
          startsAt: { gt: clock(), gte: filters.startsFrom, lte: filters.startsTo },
          name: matchText(filters.name),
          venue: matchText(filters.venue),
          category: matchText(filters.category),
          ticketPrice: { gte: filters.minPrice, lte: filters.maxPrice },
        },
        orderBy: eventOrder,
      });
    },

    async activeForAdmin() {
      return await db.event.findMany({ where: { deletedAt: null }, orderBy: eventOrder });
    },

    async update(id: string, input: UpdateEvent) {
      return await db.$transaction(async (tx) => {
        const event = await lockActiveEvent(tx, id);
        if (input.startsAt && +input.startsAt !== +event.startsAt && await hasConfirmedBookings(tx, id)) {
          throw new AppError(409, 'CONFIRMED_BOOKINGS', 'The start time cannot be changed while bookings are confirmed.');
        }
        return await tx.event.update({ where: { id }, data: input });
      }, { isolationLevel: 'ReadCommitted' });
    },

    async remove(id: string) {
      await db.$transaction(async (tx) => {
        await lockActiveEvent(tx, id);
        if (await hasConfirmedBookings(tx, id)) {
          throw new AppError(409, 'CONFIRMED_BOOKINGS', 'This event still has confirmed bookings.');
        }
        await tx.event.update({ where: { id }, data: { deletedAt: clock() } });
      }, { isolationLevel: 'ReadCommitted' });
    },

    async addSeats(id: string, seats: number) {
      return await db.$transaction(async (tx) => {
        const event = await lockActiveEvent(tx, id);
        if (event.capacity + seats > maxCapacity) {
          throw new AppError(409, 'CAPACITY_LIMIT', 'This addition would exceed the event capacity limit.');
        }
        return await tx.event.update({
          where: { id },
          data: { capacity: { increment: seats }, availableSeats: { increment: seats } },
        });
      }, { isolationLevel: 'ReadCommitted' });
    },
  };
}

export type EventService = ReturnType<typeof eventService>;
