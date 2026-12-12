import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { createApp } from '../../src/app';
import { loadSettings } from '../../src/config/settings';
import { eventInput, member, storedEvent } from './fixtures';
import { db, fixedNow, origin, settings } from './support';

const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+XJ1sAAAAASUVORK5CYII=', 'base64',
);
let directory: string;
let api: ReturnType<typeof request>;

beforeEach(async () => {
  directory = await mkdtemp(join(tmpdir(), 'afterlight-event-images-'));
  api = request(createApp({
    db,
    clock: () => fixedNow,
    settings: loadSettings({
      DATABASE_URL: process.env.TEST_DATABASE_URL,
      DIRECT_URL: process.env.TEST_DATABASE_URL,
      JWT_SECRET: settings.JWT_SECRET,
      FRONTEND_ORIGINS: origin,
      NODE_ENV: 'test',
      EVENT_IMAGE_DIRECTORY: directory,
    }),
  }));
});

afterEach(async () => {
  await rm(directory, { recursive: true, force: true });
});

test('creates an event with optional artwork stored as a separate object', async () => {
  const { authorization } = await member('ADMIN');
  const result = await api.post('/api/events').set('Authorization', authorization)
    .field('event', JSON.stringify(eventInput)).attach('image', png, { filename: 'artwork.png', contentType: 'image/png' })
    .expect(201);
  const imageUrl: string = result.body.event.imageUrl;
  expect(imageUrl).toMatch(/^\/api\/event-images\/[a-f\d-]+\.png$/);

  const image = await api.get(imageUrl).expect('Content-Type', /image\/png/).expect(200);
  expect(image.body).toEqual(png);
  expect(await readdir(directory)).toEqual([imageUrl.split('/').at(-1)]);
  const list = await api.get('/api/events').set('Authorization', authorization).expect(200);
  expect(list.body.events[0]).toMatchObject({ imageUrl });
});

test('replaces artwork and preserves the new image on a later JSON-only edit', async () => {
  const { authorization } = await member('ADMIN');
  const existing = await storedEvent();
  const first = await api.put('/api/events/' + existing.id).set('Authorization', authorization)
    .field('event', '{}').attach('image', png, { filename: 'artwork.png', contentType: 'image/png' }).expect(200);
  const replacement = await api.put('/api/events/' + existing.id).set('Authorization', authorization)
    .field('event', JSON.stringify({ name: 'New title' }))
    .attach('image', png, { filename: 'new-artwork.png', contentType: 'image/png' }).expect(200);

  const imageUrl: string = replacement.body.event.imageUrl;
  expect(imageUrl).not.toBe(first.body.event.imageUrl);
  expect(await readdir(directory)).toEqual([imageUrl.split('/').at(-1)]);
  await api.get(first.body.event.imageUrl).expect(404);
  const edited = await api.put('/api/events/' + existing.id).set('Authorization', authorization)
    .send({ venue: 'New venue' }).expect(200);
  expect(edited.body.event).toMatchObject({ imageUrl, name: 'New title', venue: 'New venue' });
});

test('rejects a false image type, oversized files and non-admin uploads without writing objects', async () => {
  const admin = (await member('ADMIN')).authorization;
  const regular = (await member()).authorization;
  await api.post('/api/events').set('Authorization', regular)
    .field('event', JSON.stringify(eventInput)).attach('image', png, 'artwork.png').expect(403);
  const invalid = await api.post('/api/events').set('Authorization', admin)
    .field('event', JSON.stringify(eventInput))
    .attach('image', Buffer.from('text file'), { filename: 'artwork.png', contentType: 'image/png' }).expect(400);
  expect(invalid.body.error.code).toBe('INVALID_IMAGE');
  const oversized = await api.post('/api/events').set('Authorization', admin)
    .field('event', JSON.stringify(eventInput))
    .attach('image', Buffer.alloc(5 * 1024 * 1024 + 1), { filename: 'artwork.png', contentType: 'image/png' }).expect(413);
  expect(oversized.body.error.code).toBe('IMAGE_TOO_LARGE');
  expect(await db.event.count()).toBe(0);
  expect(await readdir(directory)).toEqual([]);
});

test('keeps the current image and removes any new upload when the event write conflicts', async () => {
  const { authorization } = await member('ADMIN');
  const existing = await storedEvent({ eventCode: 'FIXTURE' });
  await storedEvent({ eventCode: 'TAKEN' });
  const first = await api.put('/api/events/' + existing.id).set('Authorization', authorization)
    .field('event', '{}').attach('image', png, 'original.png').expect(200);
  const imageUrl: string = first.body.event.imageUrl;

  await api.put('/api/events/' + existing.id).set('Authorization', authorization)
    .field('event', JSON.stringify({ eventCode: 'TAKEN' })).attach('image', png, 'conflict.png').expect(409);
  expect(await readdir(directory)).toEqual([imageUrl.split('/').at(-1)]);
  await api.get(imageUrl).expect(200);
});
