import { createHash, randomBytes } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { z } from 'zod';

const issuer = 'afterlight-api';
const audience = 'afterlight-web';
export const refreshLifetimeMs = 7 * 24 * 60 * 60 * 1_000;

const claims = z.object({ sub: z.uuid(), exp: z.number().int() });

export function signAccess(userId: string, secret: string) {
  return jwt.sign({}, secret, { subject: userId, issuer, audience, algorithm: 'HS256', expiresIn: '15m' });
}

export function verifyAccess(token: string, secret: string) {
  const payload = jwt.verify(token, secret, { issuer, audience, algorithms: ['HS256'] });
  return claims.parse(payload).sub;
}

export function makeRefresh() {
  return randomBytes(32).toString('base64url');
}

export function hashRefresh(token: string) {
  return createHash('sha256').update(token).digest('hex');
}
