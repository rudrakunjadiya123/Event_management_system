import type { Booking, Event } from '@prisma/client';
import { z } from 'zod';
import { eventJson, maxCapacity } from './event';

export const ticketCountSchema = z.strictObject({ tickets: z.number().int().min(1).max(maxCapacity) });

export function bookingJson(booking: Booking & { event: Event }) {
  const { id, eventId, tickets, totalPrice, bookedAt, status, cancelledAt, event } = booking;
  return { id, eventId, tickets, totalPrice: totalPrice.toFixed(2), bookedAt, status, cancelledAt, event: eventJson(event) };
}
