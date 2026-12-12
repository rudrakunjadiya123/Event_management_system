import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { describe, expect, test } from 'vitest';
import { app, db, origin, settings } from './support';

const account = { name: 'Ada Rao', email: 'ada@example.test', password: 'cobalt sunset evening' };
const post = (path: string) => request(app).post('/api/auth/' + path).set('Origin', origin);
const register = (body = account) => post('register').send(body);

function cookie(response: request.Response) {
  return (response.headers['set-cookie'] as unknown as string[])[0]!;
}

async function signedIn() {
  return await register().expect(201);
}

describe('registration and login', () => {
  test('normalizes email, hashes the password and persists an opaque refresh hash', async () => {
    const response = await register({ ...account, email: ' ADA@example.test ' }).expect(201);
    const user = await db.user.findUniqueOrThrow({ where: { email: account.email } });
    expect(response.body.user).toEqual({ id: user.id, name: account.name, email: account.email, role: 'USER' });
    expect(response.body.accessToken).toEqual(expect.any(String));
    expect(cookie(response)).toMatch(/^afterlight_refresh=[\w-]+;.*Path=\/api\/auth;.*HttpOnly;.*SameSite=Lax/i);
    const token = await db.refreshToken.findFirstOrThrow();
    expect(token.tokenHash).toMatch(/^[a-f\d]{64}$/);
    expect(cookie(response)).not.toContain(token.tokenHash);
    expect(user.passwordHash).not.toBe(account.password);
    expect(await bcrypt.compare(account.password, user.passwordHash)).toBe(true);
  });

  test('rejects duplicate email regardless of case', async () => {
    await signedIn();
    const response = await register({ ...account, email: 'ADA@example.test' }).expect(409);
    expect(response.body.error.code).toBe('EMAIL_IN_USE');
  });

  test.each([
    { email: 'broken' },
    { name: '' },
    { password: 'short' },
    { password: '🔥'.repeat(20) },
    { role: 'ADMIN' },
  ])('rejects malformed or privileged registration %j', async (input) => {
    await post('register').send({ ...account, ...input }).expect(400);
    expect(await db.user.count()).toBe(0);
  });

  test('logs in and returns identical generic errors for bad credentials', async () => {
    const registered = await signedIn();
    const credentials = { email: account.email, password: account.password };
    const login = await post('login').send(credentials).expect(200);
    expect(login.body.user).toEqual(registered.body.user);
    expect(cookie(login)).not.toBe(cookie(registered));
    const wrong = await post('login').send({ ...credentials, password: 'wrong' }).expect(401);
    const unknown = await post('login').send({ ...credentials, email: 'other@example.test' }).expect(401);
    expect(wrong.body).toEqual(unknown.body);
  });

  test('rejects an explicitly untrusted origin before changing a session', async () => {
    await request(app).post('/api/auth/register').set('Origin', 'https://untrusted.example').send(account).expect(403);
    expect(await db.user.count()).toBe(0);
  });
});

describe('access and refresh tokens', () => {
  test('verifies the signature, algorithm, expiration, issuer and audience', async () => {
    const session = await signedIn();
    await request(app).get('/api/auth/me').set('Authorization', 'Bearer ' + session.body.accessToken).expect(200, { user: session.body.user });
    await request(app).get('/api/auth/me').expect(401);
    const { id } = session.body.user;
    const tokens = [
      'invalid',
      jwt.sign({}, 'different-secret', { subject: id, issuer: 'afterlight-api', audience: 'afterlight-web' }),
      jwt.sign({}, settings.JWT_SECRET, { subject: id, issuer: 'afterlight-api', audience: 'afterlight-web', algorithm: 'HS384' }),
      jwt.sign({}, settings.JWT_SECRET, { subject: id, issuer: 'afterlight-api', audience: 'afterlight-web', expiresIn: -1 }),
      jwt.sign({}, settings.JWT_SECRET, { subject: id, issuer: 'wrong', audience: 'afterlight-web' }),
      jwt.sign({}, settings.JWT_SECRET, { subject: id, issuer: 'afterlight-api', audience: 'wrong' }),
      jwt.sign({}, settings.JWT_SECRET, { subject: id, issuer: 'afterlight-api', audience: 'afterlight-web' }),
    ];
    for (const token of tokens) {
      await request(app).get('/api/auth/me').set('Authorization', 'Bearer ' + token).expect(401);
    }
  });

  test('rotates tokens and revokes the entire family on replay', async () => {
    const first = cookie(await signedIn());
    await request(app).post('/api/auth/refresh').set('Cookie', first).expect(403);
    const second = cookie(await post('refresh').set('Cookie', first).expect(200));
    expect(second).not.toBe(first);
    await post('refresh').set('Cookie', first).expect(401);
    await post('refresh').set('Cookie', second).expect(401);
    expect(await db.refreshToken.count({ where: { revokedAt: null } })).toBe(0);
  });

  test('rejects expired credentials and revokes a separate session on logout', async () => {
    const first = cookie(await signedIn());
    await db.refreshToken.updateMany({ data: { expiresAt: new Date(0) } });
    await post('refresh').set('Cookie', first).expect(401);
    const second = cookie(await post('login').send({ email: account.email, password: account.password }).expect(200));
    const logout = await post('logout').set('Cookie', second).expect(204);
    expect(cookie(logout)).toMatch(/^afterlight_refresh=;/);
    await post('refresh').set('Cookie', second).expect(401);
  });

  test('concurrent rotation allows one response and revokes the family when reuse is detected', async () => {
    const previous = cookie(await signedIn());
    const responses = await Promise.all([
      post('refresh').set('Cookie', previous),
      post('refresh').set('Cookie', previous),
    ]);
    expect(responses.map(({ status }) => status).sort()).toEqual([200, 401]);
    const successful = responses.find(({ status }) => status === 200)!;
    await post('refresh').set('Cookie', cookie(successful)).expect(401);
    expect(await db.refreshToken.count()).toBe(2);
  });
});
