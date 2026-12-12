import request from 'supertest';
import { expect, test } from 'vitest';
import { app, origin } from './support';

test('responds healthy with PostgreSQL available and allows the configured browser origin', async () => {
  await request(app).get('/api/health').set('Origin', origin).expect('Access-Control-Allow-Origin', origin)
    .expect(200, { status: 'ok' });
});

test('withholds cross-origin credentials from an untrusted browser origin', async () => {
  const response = await request(app).get('/api/health').set('Origin', 'https://untrusted.example').expect(200);
  expect(response.headers['access-control-allow-origin']).toBeUndefined();
});
