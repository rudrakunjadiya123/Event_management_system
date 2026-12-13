import { Prisma, type PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { AppError } from '../models/errors';
import { maxCapacity, type CreateEvent, type EventFilters, type UpdateEvent } from '../models/event';
import type { EventImage } from '../models/event-image';
import { eventNotFound, withActiveEvent } from './event-lock';
import type { ImageStorage } from './image-storage';

async function hasConfirmedBookings(tx: Prisma.TransactionClient, eventId: string) {
  return !!await tx.booking.findFirst({ where: { eventId, status: 'CONFIRMED' }, select: { id: true } });
}

function matchText(input: string | undefined): Prisma.StringFilter | undefined {
  if (!input) return undefined;
  // Prisma's contains translates to ILIKE. Escape pattern metacharacters for literal searches.
  return { contains: input.replace(/[\\%_]/g, (character) => '\\' + character), mode: 'insensitive' };
}

const eventOrder: Prisma.EventOrderByWithRelationInput[] = [{ startsAt: 'asc' }, { id: 'asc' }];

export function eventService(db: PrismaClient, clock: () => Date, storage: ImageStorage) {
  async function removeImage(key: string) {
    try {
      await storage.remove(key);
    } catch {
      console.warn('Could not remove an unused event image.');
    }
  }

  async function withImage<T>(image: EventImage | undefined, save: (key?: string) => Promise<T>) {
    if (!image) return await save();
    const key = randomUUID() + '.' + image.extension;
    try {
      await storage.put(key, image);
    } catch {
      await removeImage(key);
      throw new AppError(502, 'IMAGE_STORAGE_UNAVAILABLE', 'Event image storage is unavailable. Try again.');
    }
    try {
      return await save(key);
    } catch (error) {
      // An interrupted database response can leave the commit outcome unknown.
      // Preserve the object unless PostgreSQL confirms it has no event reference.
      const unused = await db.event.findUnique({ where: { imageKey: key }, select: { id: true } })
        .then((event) => !event, () => false);
      if (unused) await removeImage(key);
      throw error;
    }
  }

  return {
    async create(input: CreateEvent, image?: EventImage) {
      return await withImage(image, (imageKey) => db.event.create({ data: { ...input, capacity: input.availableSeats, imageKey } }));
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

    async details(id: string) {
      const event = await db.event.findUnique({ where: { id, deletedAt: null } });
      if (!event) throw eventNotFound();
      return event;
    },

    async update(id: string, input: UpdateEvent, image?: EventImage) {
      return await withImage(image, async (imageKey) => {
        const { updated, previous } = await withActiveEvent(db, id, async (tx, event) => {
          if (input.startsAt && +input.startsAt !== +event.startsAt && await hasConfirmedBookings(tx, id)) {
            throw new AppError(409, 'CONFIRMED_BOOKINGS', 'The start time cannot be changed while bookings are confirmed.');
          }
          const updated = await tx.event.update({ where: { id }, data: { ...input, imageKey } });
          return { updated, previous: event.imageKey };
        });
        if (imageKey && previous) await removeImage(previous);
        return updated;
      });
    },

    async remove(id: string) {
      await withActiveEvent(db, id, async (tx) => {
        if (await hasConfirmedBookings(tx, id)) {
          throw new AppError(409, 'CONFIRMED_BOOKINGS', 'This event still has confirmed bookings.');
        }
        await tx.event.update({ where: { id }, data: { deletedAt: clock() } });
      });
    },

    async addSeats(id: string, seats: number) {
      return await withActiveEvent(db, id, async (tx, event) => {
        if (event.capacity + seats > maxCapacity) {
          throw new AppError(409, 'CAPACITY_LIMIT', 'This addition would exceed the event capacity limit.');
        }
        return await tx.event.update({
          where: { id },
          data: { capacity: { increment: seats }, availableSeats: { increment: seats } },
        });
      });
    },
  };
}

export type EventService = ReturnType<typeof eventService>;
