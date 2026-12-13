import request from 'supertest';
import { expect, test } from 'vitest';
import { past, member, storedEvent } from './fixtures';
import { app, db, origin } from './support';

test('private catalog and booking responses cannot be stored in a shared cache', async () => {
  const { authorization } = await member();
  for (const path of ['/api/events', '/api/events/search', '/api/bookings/me']) {
    await request(app).get(path).set('Authorization', authorization).expect('Cache-Control', 'no-store').expect(200);
  }
});

test('malformed and oversized bodies produce safe JSON errors before writes', async () => {
  const path = '/api/auth/register';
  const malformed = await request(app).post(path).set('Origin', origin).type('json').send('{"password":oops}').expect(400);
  expect(malformed.body.error.code).toBe('INVALID_JSON');
  expect(JSON.stringify(malformed.body)).not.toContain('oops');

  const oversized = await request(app).post(path).set('Origin', origin).send({ name: 'x'.repeat(18_000) }).expect(413);
  expect(oversized.body.error.code).toBe('BODY_TOO_LARGE');
  expect(await db.user.count()).toBe(0);
});

test('the API enforces current roles and denies write methods with a read-only account', async () => {
  const { user, authorization } = await member('ADMIN');
  const event = await storedEvent({ startsAt: past });
  await db.user.update({ where: { id: user.id }, data: { role: 'USER' } });
  await request(app).get('/api/events/admin').set('Authorization', authorization).expect(403);
  await request(app).post('/api/events/' + event.id + '/add-seats').set('Authorization', authorization).send({ seats: 1 }).expect(403);
  expect((await db.event.findUniqueOrThrow({ where: { id: event.id } })).availableSeats).toBe(20);
});

test.each<Record<string, string>>([
  { 'Content-Type': 'application/json; charset=iso-8859-1' },
  { 'Content-Type': 'application/json', 'Content-Encoding': 'unsupported' },
])('rejects an unsupported request format before writing a user (%j)', async (headers) => {
  const response = await request(app).post('/api/auth/register').set('Origin', origin).set(headers)
    .send(JSON.stringify({ name: 'Test member', email: 'member@example.test', password: 'local-test-password' }))
    .expect(415);
  expect(response.body).toEqual({
    error: { code: 'UNSUPPORTED_BODY_FORMAT', message: 'Send JSON as UTF-8 with a supported content encoding.' },
  });
  expect(await db.user.count()).toBe(0);
});
