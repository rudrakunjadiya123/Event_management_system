import { Router, type RequestHandler } from 'express';
import { eventController } from '../controllers/events';
import { requireAdmin } from '../middlewares/auth';
import type { EventService } from '../services/events';

export function eventsRouter(authenticate: RequestHandler, events: EventService) {
  const router = Router();
  const controller = eventController(events);

  router.use(authenticate);
  router.get('/', controller.list);
  router.get('/search', controller.search);
  router.get('/admin', requireAdmin, controller.adminList);
  router.post('/', requireAdmin, controller.create);
  router.put('/:id', requireAdmin, controller.update);
  router.delete('/:id', requireAdmin, controller.remove);
  return router;
}
