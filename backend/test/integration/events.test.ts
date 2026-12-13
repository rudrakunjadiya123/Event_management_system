import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { describe, expect, test } from 'vitest';
import { events, eventInput, future, member, past, storedEvent } from './fixtures';
import { app, db } from './support';

describe('event lifecycle', () => {
  test('requires signed-in users and restricts administrative operations to admins', async () => {
    const user = events((await member()).authorization);
    const event = await storedEvent();
    await request(app).get('/api/events').expect(401);
    await request(app).get('/api/events/search').expect(401);
    await request(app).post('/api/events').send(eventInput).expect(401);
    await user.create().expect(403);
    await user.update(event.id, { name: 'New title' }).expect(403);
    await user.remove(event.id).expect(403);
    await user.all().expect(403);
  });

  test('allows an admin to create, update and soft delete an event', async () => {
    const admin = events((await member('ADMIN')).authorization);
    const created = await admin.create({ ...eventInput, eventCode: ' hall-001 ' }).expect(201);
    const { id } = created.body.event;
    expect(created.body.event).toEqual({ id, ...eventInput, description: null, imageUrl: null });
    const amended = await admin.update(id, { name: 'Evening Quartet', eventCode: 'hall-001', ticketPrice: 1200 }).expect(200);
    expect(amended.body.event).toMatchObject({ name: 'Evening Quartet', ticketPrice: '1200.00', availableSeats: 20 });
    await admin.remove(id).expect(204);
    expect((await db.event.findUniqueOrThrow({ where: { id } })).deletedAt).toBeInstanceOf(Date);
    expect((await admin.list().expect(200)).body.events).toEqual([]);
    await admin.remove(id).expect(404);
  });

  test('generates distinct event codes when an admin omits the code', async () => {
    const admin = events((await member('ADMIN')).authorization);
    const input: Partial<typeof eventInput> = { ...eventInput };
    delete input.eventCode;

    const responses = await Promise.all([admin.create(input), admin.create(input)]);
    expect(responses.map(({ status }) => status)).toEqual([201, 201]);
    const codes = responses.map((response) => response.body.event.eventCode as string);
    expect(new Set(codes).size).toBe(2);
    expect(codes.every((code) => /^EVT-[A-F0-9]{28}$/.test(code))).toBe(true);
    const records = await db.event.findMany({ select: { eventCode: true } });
    expect(records.map(({ eventCode }) => eventCode)).toEqual(expect.arrayContaining(codes));
  });

  test('stores an optional multiline description and lets admins edit or clear it', async () => {
    const admin = events((await member('ADMIN')).authorization);
    const description = 'The quartet performs live.\nDoors open thirty minutes early.';
    const created = await admin.create({ ...eventInput, description: '  ' + description + '  ' }).expect(201);
    const { id } = created.body.event;
    expect(created.body.event.description).toBe(description);
    expect((await admin.update(id, { name: 'Evening Quartet' }).expect(200)).body.event.description).toBe(description);
    expect((await admin.update(id, { description: 'x'.repeat(2001) }).expect(400)).body.error.code).toBe('INVALID_INPUT');
    expect((await admin.update(id, { description: 'An acoustic performance.' }).expect(200)).body.event.description)
      .toBe('An acoustic performance.');
    expect((await admin.update(id, { description: '  ' }).expect(200)).body.event.description).toBeNull();
  });

  test('rejects duplicate codes on create and update, including case variants', async () => {
    const existing = await storedEvent();
    const other = await storedEvent({ eventCode: 'HALL-002' });
    const admin = events((await member('ADMIN')).authorization);
    for (const response of [
      await admin.create({ ...eventInput, eventCode: 'hall-001' }).expect(409),
      await admin.update(other.id, { eventCode: existing.eventCode }).expect(409),
    ]) expect(response.body.error.code).toBe('DUPLICATE_EVENT_CODE');
    expect((await db.event.findUniqueOrThrow({ where: { id: other.id } })).eventCode).toBe('HALL-002');
  });

  test('rejects incomplete, invalid, unknown and inventory-overwriting writes', async () => {
    const admin = events((await member('ADMIN')).authorization);
    const event = await storedEvent();
    for (const body of [
      {}, { ...eventInput, ticketPrice: '-0.01' }, { ...eventInput, ticketPrice: '1.002' },
      { ...eventInput, availableSeats: -1 }, { ...eventInput, availableSeats: 1.5 },
      { ...eventInput, startsAt: '2035-06-20T14:30' }, { ...eventInput, capacity: 80 },
    ]) await admin.create(body).expect(400);
    await admin.update(event.id, { availableSeats: 50 }).expect(400);
    await admin.update(event.id, {}).expect(400);
    await admin.update('not-an-id', { name: 'New title' }).expect(400);
    await admin.update(randomUUID(), { name: 'New title' }).expect(404);
    await admin.remove(randomUUID()).expect(404);
  });

  test('protects confirmed bookings while allowing ordinary event edits', async () => {
    const admin = events((await member('ADMIN')).authorization);
    const { user } = await member();
    const event = await storedEvent();
    await db.booking.create({ data: { eventId: event.id, userId: user.id, tickets: 1, totalPrice: '1200.25' } });
    await admin.update(event.id, { startsAt: '2035-06-22T14:30:00Z' }).expect(409);
    await admin.update(event.id, { startsAt: event.startsAt.toISOString(), name: 'Evening Quartet' }).expect(200);
    await admin.remove(event.id).expect(409);
    expect((await db.event.findUniqueOrThrow({ where: { id: event.id } })).deletedAt).toBeNull();
  });
});

describe('event discovery', () => {
  test('returns event details to signed-in members and hides missing or deleted events', async () => {
    const event = await storedEvent();
    const path = '/api/events/' + event.id;
    const { authorization } = await member();
    await request(app).get(path).expect(401);
    const found = await request(app).get(path).set('Authorization', authorization).expect(200);
    expect(found.body.event).toMatchObject({ id: event.id, name: event.name, description: null });
    await request(app).get('/api/events/' + randomUUID()).set('Authorization', authorization).expect(404);
    await db.event.update({ where: { id: event.id }, data: { deletedAt: new Date() } });
    await request(app).get(path).set('Authorization', authorization).expect(404);
  });

  async function catalog() {
    const admin = events((await member('ADMIN')).authorization);
    const early = await storedEvent({ name: 'Blue Jazz', venue: 'City Hall', category: 'Music', ticketPrice: '450.00' });
    const late = await storedEvent({
      eventCode: 'HALL-002', name: 'Contemporary Dance', venue: 'Marble Theatre',
      category: 'Stage', ticketPrice: '950.00', startsAt: '2035-06-22T14:30:00Z',
    });
    const old = await storedEvent({ eventCode: 'HALL-003', startsAt: past });
    const deleted = await storedEvent({ eventCode: 'HALL-004' });
    await db.event.update({ where: { id: deleted.id }, data: { deletedAt: new Date() } });
    return { admin, early, late, old };
  }

  test('lists only upcoming active events ordered by start and lets admins list past events', async () => {
    const { admin, early, late, old } = await catalog();
    expect((await admin.list().expect(200)).body.events.map(({ id }: { id: string }) => id)).toEqual([early.id, late.id]);
    expect((await admin.all().expect(200)).body.events.map(({ id }: { id: string }) => id)).toEqual([old.id, early.id, late.id]);
  });

  test('applies each filter and combines filters with inclusive boundaries', async () => {
    const { admin, early, late } = await catalog();
    const filters = [
      { name: 'JAZZ' }, { venue: 'city HAL' }, { category: 'MUSIC' }, { startsTo: future }, { maxPrice: '450' },
      { name: 'blue', venue: 'hall', category: 'music', startsFrom: future, startsTo: future, minPrice: '450', maxPrice: '450' },
    ];
    for (const filter of filters) {
      const query = Object.fromEntries(Object.entries(filter).filter((entry): entry is [string, string] => typeof entry[1] === 'string'));
      expect((await admin.search(query).expect(200)).body.events.map(({ id }: { id: string }) => id)).toEqual([early.id]);
    }
    expect((await admin.search({ startsFrom: late.startsAt.toISOString(), minPrice: '950' }).expect(200)).body.events[0].id).toBe(late.id);
    expect((await admin.search({ name: '%' }).expect(200)).body.events).toEqual([]);
    expect((await admin.search({ name: 'jazz', category: 'stage' }).expect(200)).body.events).toEqual([]);
  });

  test('rejects backwards ranges, invalid dates, and unknown filter parameters', async () => {
    const user = events((await member()).authorization);
    for (const query of [
      { startsFrom: future, startsTo: past },
      { minPrice: '20', maxPrice: '19.99' },
      { startsTo: 'June 2' },
      { maxPrice: '0.123' },
      { startsFrom: '2035-06-20T14:30' },
      { other: 'unexpected' },
    ]) {
      await user.search(Object.fromEntries(Object.entries(query).filter((entry): entry is [string, string] => typeof entry[1] === 'string'))).expect(400);
    }
  });
});
