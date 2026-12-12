import { Router, type RequestHandler } from 'express';
import { bookingController } from '../controllers/bookings';
import type { BookingService } from '../services/bookings';

export function bookingsRouter(authenticate: RequestHandler, bookings: BookingService) {
  const router = Router();
  const controller = bookingController(bookings);
  router.use(authenticate);
  router.get('/me', controller.mine);
  router.post('/:id/cancel', controller.cancel);
  return router;
}
