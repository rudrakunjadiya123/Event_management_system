import type { RequestHandler } from 'express';
import { validated } from '../middlewares/validation';
import { addSeatsSchema, createEventSchema, eventFiltersSchema, eventJson, idSchema, updateDetailsSchema, updateEventSchema } from '../models/event';
import { validateEventImage } from '../models/event-image';
import type { EventService } from '../services/events';

export function eventController(events: EventService) {
  return {
    async create(request, response) {
      const event = await events.create(validated(createEventSchema, request.body), validateEventImage(request.file));
      response.status(201).json({ event: eventJson(event) });
    },
    async list(_request, response) {
      response.json({ events: (await events.upcoming()).map(eventJson) });
    },
    async search(request, response) {
      const filters = validated(eventFiltersSchema, request.query);
      response.json({ events: (await events.upcoming(filters)).map(eventJson) });
    },
    async adminList(_request, response) {
      response.json({ events: (await events.activeForAdmin()).map(eventJson) });
    },
    async details(request, response) {
      const { id } = validated(idSchema, request.params);
      response.json({ event: eventJson(await events.details(id)) });
    },
    async update(request, response) {
      const { id } = validated(idSchema, request.params);
      const image = validateEventImage(request.file);
      const event = await events.update(id, validated(image ? updateEventSchema : updateDetailsSchema, request.body), image);
      response.json({ event: eventJson(event) });
    },
    async remove(request, response) {
      const { id } = validated(idSchema, request.params);
      await events.remove(id);
      response.status(204).end();
    },
    async addSeats(request, response) {
      const { id } = validated(idSchema, request.params);
      const { seats } = validated(addSeatsSchema, request.body);
      response.json({ event: eventJson(await events.addSeats(id, seats)) });
    },
  } satisfies Record<string, RequestHandler>;
}
