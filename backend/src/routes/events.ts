import { Router, type RequestHandler } from 'express';
import { bookingController } from '../controllers/bookings';
import { eventController } from '../controllers/events';
import { requireAdmin } from '../middlewares/auth';
import { parseEventMultipart } from '../middlewares/event-image';
import type { BookingService } from '../services/bookings';
import type { EventService } from '../services/events';

export function eventsRouter(authenticate: RequestHandler, events: EventService, bookings: BookingService) {
  const router = Router();
  const controller = eventController(events);

  router.use(authenticate);
  router.get('/', controller.list);
  router.get('/search', controller.search);
  router.get('/admin', requireAdmin, controller.adminList);
  router.get('/:id', controller.details);
  router.post('/', requireAdmin, parseEventMultipart, controller.create);
  router.put('/:id', requireAdmin, parseEventMultipart, controller.update);
  router.delete('/:id', requireAdmin, controller.remove);
  router.post('/:id/book', bookingController(bookings).book);
  router.post('/:id/add-seats', requireAdmin, controller.addSeats);
  return router;
}
