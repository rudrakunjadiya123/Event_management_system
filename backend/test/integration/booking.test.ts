import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { describe, expect, test } from 'vitest';
import { events, member, past, storedEvent } from './fixtures';
import { app, db, fixedNow, secondConnection } from './support';

function book(authorization: string, eventId: string, payload: object, server = app) {
  return request(server).post('/api/events/' + eventId + '/book').set('Authorization', authorization).send(payload);
}

describe('ticket bookings', () => {
  test('persists owner, quantity, price, time and confirmed state with inventory deduction', async () => {
    const { user, authorization } = await member();
    const event = await storedEvent({ ticketPrice: '0.29', availableSeats: 3 });
    const response = await book(authorization, event.id, { tickets: 3 }).expect(201);
    expect(response.body.booking).toMatchObject({
      eventId: event.id, tickets: 3, totalPrice: '0.87', status: 'CONFIRMED',
      bookedAt: fixedNow.toISOString(), cancelledAt: null, event: { id: event.id, availableSeats: 0 },
    });
    const record = await db.booking.findUniqueOrThrow({ where: { id: response.body.booking.id } });
    expect(record).toMatchObject({ eventId: event.id, userId: user.id, tickets: 3, status: 'CONFIRMED', bookedAt: fixedNow });
    expect(record.totalPrice.toFixed(2)).toBe('0.87');
    expect((await db.event.findUniqueOrThrow({ where: { id: event.id } })).availableSeats).toBe(0);

    const admin = events((await member('ADMIN')).authorization);
    await admin.update(event.id, { ticketPrice: '12.00' }).expect(200);
    expect((await db.booking.findUniqueOrThrow({ where: { id: record.id } })).totalPrice.toFixed(2)).toBe('0.87');
  });

  test('validates ticket counts and refuses unauthenticated or oversold bookings without mutation', async () => {
    const { user, authorization } = await member();
    const event = await storedEvent({ availableSeats: 2 });
    await book('', event.id, { tickets: 1 }).expect(401);
    for (const payload of [{ tickets: 0 }, { tickets: -2 }, { tickets: 1.5 }, {}, { tickets: '1' }, { tickets: 1, userId: user.id }]) {
      await book(authorization, event.id, payload).expect(400);
    }
    expect((await book(authorization, event.id, { tickets: 3 }).expect(409)).body.error.code).toBe('INSUFFICIENT_SEATS');
    expect(await db.booking.count()).toBe(0);
    expect((await db.event.findUniqueOrThrow({ where: { id: event.id } })).availableSeats).toBe(2);
    await book(authorization, event.id, { tickets: 2 }).expect(201);
    await book(authorization, event.id, { tickets: 1 }).expect(409);
    expect(await db.booking.count()).toBe(1);
  });

  test('rejects past, exactly-at-start, missing and deleted events', async () => {
    const { authorization } = await member();
    for (const [index, startsAt] of [past, fixedNow.toISOString()].entries()) {
      const event = await storedEvent({ startsAt, eventCode: 'TIME-' + index });
      expect((await book(authorization, event.id, { tickets: 1 }).expect(409)).body.error.code).toBe('EVENT_STARTED');
    }
    const deleted = await storedEvent();
    await db.event.update({ where: { id: deleted.id }, data: { deletedAt: fixedNow } });
    await book(authorization, deleted.id, { tickets: 1 }).expect(404);
    await book(authorization, randomUUID(), { tickets: 1 }).expect(404);
    expect(await db.booking.count()).toBe(0);
  });

  test('rolls back inventory if PostgreSQL cannot insert the booking', async () => {
    const { authorization } = await member();
    const event = await storedEvent({ availableSeats: 2 });
    await db.$executeRaw`ALTER TABLE "Booking" ADD CONSTRAINT test_reject_two_tickets CHECK (tickets <> 2)`;
    try {
      await book(authorization, event.id, { tickets: 2 }).expect(500);
      expect((await db.event.findUniqueOrThrow({ where: { id: event.id } })).availableSeats).toBe(2);
      expect(await db.booking.count()).toBe(0);
    } finally {
      await db.$executeRaw`ALTER TABLE "Booking" DROP CONSTRAINT test_reject_two_tickets`;
    }
  });

  test('only one of two users on separate connections can book the last seat', async () => {
    const [first, second] = await Promise.all([member(), member()]);
    const event = await storedEvent({ availableSeats: 1 });
    const other = secondConnection();
    try {
      const responses = await Promise.all([
        book(first.authorization, event.id, { tickets: 1 }),
        book(second.authorization, event.id, { tickets: 1 }, other.app),
      ]);
      expect(responses.map(({ status }) => status).sort()).toEqual([201, 409]);
      expect(await db.booking.count()).toBe(1);
      expect((await db.event.findUniqueOrThrow({ where: { id: event.id } })).availableSeats).toBe(0);
    } finally {
      await other.db.$disconnect();
    }
  });

  test('serializes event deletion and a competing booking on separate connections', async () => {
    const [buyer, admin] = await Promise.all([member(), member('ADMIN')]);
    const event = await storedEvent({ availableSeats: 1 });
    const other = secondConnection();
    try {
      const [booking, deletion] = await Promise.all([
        book(buyer.authorization, event.id, { tickets: 1 }),
        request(other.app).delete('/api/events/' + event.id).set('Authorization', admin.authorization),
      ]);

      const saved = await db.event.findUniqueOrThrow({ where: { id: event.id }, include: { bookings: true } });
      if (booking.status === 201) {
        expect(deletion.status).toBe(409);
        expect(deletion.body.error.code).toBe('CONFIRMED_BOOKINGS');
        expect(saved).toMatchObject({
          deletedAt: null, availableSeats: 0, bookings: [{ userId: buyer.user.id, status: 'CONFIRMED', tickets: 1 }],
        });
      } else {
        expect(deletion.status).toBe(204);
        expect(booking.status).toBe(404);
        expect(booking.body.error.code).toBe('EVENT_NOT_FOUND');
        expect(saved).toMatchObject({ deletedAt: fixedNow, availableSeats: 1, bookings: [] });
      }
    } finally {
      await other.db.$disconnect();
    }
  });
});
