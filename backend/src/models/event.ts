import { randomBytes } from 'node:crypto';
import { Prisma, type Event } from '@prisma/client';
import { z } from 'zod';
import { eventImagePath } from './event-image';

export const maxCapacity = 1_000_000;
const text = (maximum: number) => z.string().trim().min(1).max(maximum);
const eventCode = z.string().trim().regex(/^[A-Za-z0-9-]{2,32}$/, 'Use 2 to 32 letters, numbers or hyphens.').toUpperCase();

const decimalText = z.string().regex(/^\d{1,10}(\.\d{1,2})?$/, 'Use a nonnegative amount with up to two decimal places.')
  .transform((value) => new Prisma.Decimal(value));
const ticketPrice = z.union([z.string(), z.number()]).transform(String).pipe(decimalText);

const timestamp = z.iso.datetime({ offset: true }).transform((value) => new Date(value))
  .refine((value) => Number.isFinite(value.getTime()), 'Use a valid timestamp with an explicit timezone.');

const detailsSchema = z.strictObject({
  eventCode,
  name: text(120),
  description: z.string().trim().max(2000).transform((value) => value || null).nullable().optional(),
  venue: text(120),
  category: text(48),
  startsAt: timestamp,
  ticketPrice,
});

export const createEventSchema = detailsSchema.extend({
  eventCode: eventCode.default(() => 'EVT-' + randomBytes(14).toString('hex').toUpperCase()),
  availableSeats: z.number().int().min(0).max(maxCapacity),
});
export const updateEventSchema = detailsSchema.partial();
export const updateDetailsSchema = updateEventSchema.refine((details) => Object.keys(details).length > 0,
  'Provide at least one event field to update.');
export const idSchema = z.strictObject({ id: z.uuid() });
export const addSeatsSchema = z.strictObject({ seats: z.number().int().min(1).max(maxCapacity) });

export const eventFiltersSchema = z.strictObject({
  name: text(120).optional(),
  venue: text(120).optional(),
  category: text(48).optional(),
  startsFrom: timestamp.optional(),
  startsTo: timestamp.optional(),
  minPrice: decimalText.optional(),
  maxPrice: decimalText.optional(),
}).superRefine((filters, context) => {
  if (filters.startsFrom && filters.startsTo && filters.startsFrom > filters.startsTo) {
    context.addIssue({ code: 'custom', path: ['startsTo'], message: 'End time must be on or after the start time.' });
  }
  if (filters.minPrice && filters.maxPrice && filters.minPrice.gt(filters.maxPrice)) {
    context.addIssue({ code: 'custom', path: ['maxPrice'], message: 'Maximum price must be at least the minimum price.' });
  }
});

export type CreateEvent = z.infer<typeof createEventSchema>;
export type UpdateEvent = z.infer<typeof updateEventSchema>;
export type EventFilters = z.infer<typeof eventFiltersSchema>;

export function eventJson(event: Event) {
  const { id, eventCode, name, description, venue, category, startsAt, ticketPrice, availableSeats, imageKey } = event;
  return {
    id, eventCode, name, description, venue, category, startsAt, ticketPrice: ticketPrice.toFixed(2), availableSeats,
    imageUrl: imageKey ? eventImagePath + '/' + imageKey : null,
  };
}
