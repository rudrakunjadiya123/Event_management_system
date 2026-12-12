import type { RequestHandler } from 'express';
import { validated } from '../middlewares/validation';
import { addSeatsSchema, createEventSchema, eventFiltersSchema, eventJson, idSchema, updateEventSchema } from '../models/event';
import type { EventService } from '../services/events';

export function eventController(events: EventService) {
  return {
    async create(request, response) {
      const event = await events.create(validated(createEventSchema, request.body));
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
    async update(request, response) {
      const { id } = validated(idSchema, request.params);
      const event = await events.update(id, validated(updateEventSchema, request.body));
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
