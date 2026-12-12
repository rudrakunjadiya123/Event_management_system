import type { Role } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { signAccess } from '../../src/utils/tokens';
import { app, db, settings } from './support';

export const future = '2035-06-20T14:30:00.000Z';
export const past = '2020-06-20T14:30:00.000Z';

export const eventInput = {
  eventCode: 'HALL-001',
  name: 'Evening Strings',
  venue: 'Marble Hall',
  category: 'Concert',
  startsAt: future,
  ticketPrice: '1200.25',
  availableSeats: 20,
};

export async function member(role: Role = 'USER') {
  const user = await db.user.create({
    data: { name: 'Test member', email: randomUUID() + '@example.test', passwordHash: 'unused-by-test-fixture', role },
  });
  const authorization = 'Bearer ' + signAccess(user.id, settings.JWT_SECRET);
  return { user, authorization };
}

export async function storedEvent(overrides: Partial<typeof eventInput> = {}) {
  const input = { ...eventInput, ...overrides };
  return await db.event.create({ data: { ...input, capacity: input.availableSeats } });
}

export const events = (authorization: string) => ({
  create: (data: object = eventInput) => request(app).post('/api/events').set('Authorization', authorization).send(data),
  list: () => request(app).get('/api/events').set('Authorization', authorization),
  search: (query: Record<string, string> = {}) => request(app).get('/api/events/search').set('Authorization', authorization).query(query),
  all: () => request(app).get('/api/events/admin').set('Authorization', authorization),
  update: (id: string, data: object) => request(app).put('/api/events/' + id).set('Authorization', authorization).send(data),
  remove: (id: string) => request(app).delete('/api/events/' + id).set('Authorization', authorization),
});
