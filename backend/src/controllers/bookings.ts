import type { RequestHandler } from 'express';
import { currentUser } from '../middlewares/auth';
import { validated } from '../middlewares/validation';
import { bookingJson, ticketCountSchema } from '../models/booking';
import { idSchema } from '../models/event';
import type { BookingService } from '../services/bookings';

export function bookingController(bookings: BookingService) {
  return {
    async book(request, response) {
      const { id } = validated(idSchema, request.params);
      const { tickets } = validated(ticketCountSchema, request.body);
      const booking = await bookings.book(currentUser(request).id, id, tickets);
      response.status(201).json({ booking: bookingJson(booking) });
    },
    async mine(request, response) {
      response.json({ bookings: (await bookings.mine(currentUser(request).id)).map(bookingJson) });
    },
    async cancel(request, response) {
      const { id } = validated(idSchema, request.params);
      const booking = await bookings.cancel(currentUser(request).id, id);
      response.json({ booking: bookingJson(booking) });
    },
  } satisfies Record<string, RequestHandler>;
}
