import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { describe, expect, test } from 'vitest';
import { events, member, past, storedEvent } from './fixtures';
import { app, db, fixedNow, secondConnection } from './support';

function action(authorization: string, server = app) {
  const post = (path: string) => request(server).post('/api/' + path).set('Authorization', authorization);
  return {
    book: (event: string, tickets: number) => post('events/' + event + '/book').send({ tickets }),
    add: (event: string, payload: object) => post('events/' + event + '/add-seats').send(payload),
    cancel: (id: string) => post('bookings/' + id + '/cancel'),
    mine: () => request(server).get('/api/bookings/me').set('Authorization', authorization),
  };
}

describe('seat additions', () => {
  test('requires an admin and a positive integer, and leaves inventory unchanged on rejection', async () => {
    const event = await storedEvent();
    const normal = action((await member()).authorization);
    const admin = action((await member('ADMIN')).authorization);
    await action('').add(event.id, { seats: 5 }).expect(401);
    await normal.add(event.id, { seats: 5 }).expect(403);
    for (const payload of [{ seats: -1 }, { seats: 0 }, { seats: 1.1 }, { seats: '5' }, {}, { seats: 5, availableSeats: 5 }]) {
      await admin.add(event.id, payload).expect(400);
    }
    expect((await db.event.findUniqueOrThrow({ where: { id: event.id } })).availableSeats).toBe(20);
    await admin.add(randomUUID(), { seats: 5 }).expect(404);
    expect((await admin.add(event.id, { seats: 5 }).expect(200)).body.event.availableSeats).toBe(25);
  });

  test('enforces capacity including seats held by confirmed bookings', async () => {
    const event = await storedEvent({ availableSeats: 1_000_000 });
    const user = action((await member()).authorization);
    const admin = action((await member('ADMIN')).authorization);
    await user.book(event.id, 1).expect(201);
    const response = await admin.add(event.id, { seats: 1 }).expect(409);
    expect(response.body.error.code).toBe('CAPACITY_LIMIT');
    expect((await db.event.findUniqueOrThrow({ where: { id: event.id } })).availableSeats).toBe(999_999);
  });

  test('serializes simultaneous additions and booking across separate connections', async () => {
    const event = await storedEvent({ availableSeats: 2 });
    const admin = await member('ADMIN');
    const user = await member();
    const other = secondConnection();
    try {
      const responses = await Promise.all([
        action(admin.authorization).add(event.id, { seats: 3 }),
        action(admin.authorization, other.app).add(event.id, { seats: 5 }),
        action(user.authorization).book(event.id, 2),
      ]);
      expect(responses.map(({ status }) => status)).toEqual([200, 200, 201]);
      expect(await db.event.findUniqueOrThrow({ where: { id: event.id } })).toMatchObject({ capacity: 10, availableSeats: 8 });
    } finally {
      await other.db.$disconnect();
    }
  });
});

describe('my bookings and cancellation', () => {
  test('lists only the owner’s confirmed and cancelled bookings, including historical events', async () => {
    const first = action((await member()).authorization);
    const second = action((await member()).authorization);
    const admin = events((await member('ADMIN')).authorization);
    const event = await storedEvent();
    const historicalEvent = await storedEvent({ eventCode: 'HALL-HISTORY' });
    await action('').mine().expect(401);
    await first.mine().expect(200, { bookings: [] });
    const own = (await first.book(event.id, 1).expect(201)).body.booking;
    const historical = (await first.book(historicalEvent.id, 2).expect(201)).body.booking;
    await second.book(event.id, 2).expect(201);
    await second.cancel(historical.id).expect(403);
    await first.cancel(historical.id).expect(200);
    await admin.remove(historicalEvent.id).expect(204);
    const list = (await first.mine().expect(200)).body.bookings;
    expect(list).toHaveLength(2);
    expect(list).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: own.id, status: 'CONFIRMED' }),
      expect.objectContaining({ id: historical.id, status: 'CANCELLED', event: expect.objectContaining({ id: historicalEvent.id }) }),
    ]));
  });

  test('allows the owner to cancel once before start and preserves the booking record', async () => {
    const user = action((await member()).authorization);
    const event = await storedEvent({ availableSeats: 3 });
    const original = (await user.book(event.id, 2).expect(201)).body.booking;
    await action('').cancel(original.id).expect(401);
    await user.cancel(randomUUID()).expect(404);
    const response = await user.cancel(original.id).expect(200);
    expect(response.body.booking).toMatchObject({
      id: original.id, status: 'CANCELLED', tickets: 2, totalPrice: original.totalPrice,
      cancelledAt: fixedNow.toISOString(), event: { availableSeats: 3 },
    });
    expect((await user.cancel(original.id).expect(409)).body.error.code).toBe('ALREADY_CANCELLED');
    expect(await db.booking.count()).toBe(1);
    expect((await db.event.findUniqueOrThrow({ where: { id: event.id } })).availableSeats).toBe(3);
  });

  test('rejects cancellation for a past event and at the exact start', async () => {
    const { user, authorization } = await member();
    for (const [index, startsAt] of [past, fixedNow.toISOString()].entries()) {
      const event = await storedEvent({ eventCode: 'START-' + index, startsAt });
      const booking = await db.booking.create({ data: { userId: user.id, eventId: event.id, tickets: 1, totalPrice: '12.00' } });
      expect((await action(authorization).cancel(booking.id).expect(409)).body.error.code).toBe('EVENT_STARTED');
    }
    expect(await db.booking.count({ where: { status: 'CONFIRMED' } })).toBe(2);
  });

  test('rolls back cancellation when PostgreSQL cannot restore inventory', async () => {
    const user = action((await member()).authorization);
    const event = await storedEvent({ availableSeats: 3 });
    const booking = (await user.book(event.id, 2).expect(201)).body.booking;
    await db.$executeRaw`ALTER TABLE "Event" ADD CONSTRAINT test_reject_restoration CHECK ("availableSeats" <= 1)`;
    try {
      await user.cancel(booking.id).expect(500);
      expect(await db.booking.findUniqueOrThrow({ where: { id: booking.id } })).toMatchObject({ status: 'CONFIRMED', cancelledAt: null });
      expect((await db.event.findUniqueOrThrow({ where: { id: event.id } })).availableSeats).toBe(1);
    } finally {
      await db.$executeRaw`ALTER TABLE "Event" DROP CONSTRAINT test_reject_restoration`;
    }
  });

  test('two concurrent cancellations restore seats only once', async () => {
    const { authorization } = await member();
    const event = await storedEvent({ availableSeats: 2 });
    const id = (await action(authorization).book(event.id, 2).expect(201)).body.booking.id;
    const other = secondConnection();
    try {
      const responses = await Promise.all([action(authorization).cancel(id), action(authorization, other.app).cancel(id)]);
      expect(responses.map(({ status }) => status).sort()).toEqual([200, 409]);
      expect((await db.event.findUniqueOrThrow({ where: { id: event.id } })).availableSeats).toBe(2);
    } finally {
      await other.db.$disconnect();
    }
  });

  test('maintains capacity when booking and cancellation compete for the same seat', async () => {
    const first = (await member()).authorization;
    const second = (await member()).authorization;
    const event = await storedEvent({ availableSeats: 1 });
    const id = (await action(first).book(event.id, 1).expect(201)).body.booking.id;
    const other = secondConnection();
    try {
      const [cancellation, booking] = await Promise.all([action(first).cancel(id), action(second, other.app).book(event.id, 1)]);
      expect(cancellation.status).toBe(200);
      expect([201, 409]).toContain(booking.status);
      const inventory = await db.event.findUniqueOrThrow({ where: { id: event.id } });
      const confirmed = await db.booking.count({ where: { eventId: event.id, status: 'CONFIRMED' } });
      expect(inventory.availableSeats + confirmed).toBe(1);
      expect(confirmed).toBe(booking.status === 201 ? 1 : 0);
    } finally {
      await other.db.$disconnect();
    }
  });
});
