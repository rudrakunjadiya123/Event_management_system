import { PrismaClient } from '@prisma/client';
import { afterAll, beforeEach } from 'vitest';
import { createApp } from '../../src/app';
import { loadSettings } from '../../src/config/settings';

const databaseUrl = process.env.TEST_DATABASE_URL;
const dbName = databaseUrl && new URL(databaseUrl);
if (!dbName || !['localhost', '127.0.0.1', '[::1]'].includes(dbName.hostname) ||
    !/^\/[a-z0-9_]+_test$/.test(dbName.pathname) || dbName.search || dbName.hash ||
    !['postgresql:', 'postgres:'].includes(dbName.protocol) ||
    [process.env.DATABASE_URL, process.env.DIRECT_URL].some((url) => url && new URL(url).pathname === dbName.pathname)) {
  throw new Error('TEST_DATABASE_URL must identify an isolated loopback PostgreSQL database ending in _test.');
}

export const db = new PrismaClient({ datasourceUrl: databaseUrl });
export const settings = loadSettings({
  DATABASE_URL: databaseUrl,
  DIRECT_URL: databaseUrl,
  JWT_SECRET: 'a-separate-testing-key-for-signed-access-tokens',
  FRONTEND_ORIGINS: 'http://localhost:5173',
  BCRYPT_ROUNDS: '10',
  NODE_ENV: 'test',
});
export const origin = settings.FRONTEND_ORIGINS[0]!;
export const fixedNow = new Date('2030-01-01T12:00:00.000Z');
export const app = createApp({ db, settings, clock: () => fixedNow });

export function secondConnection() {
  const db = new PrismaClient({ datasourceUrl: databaseUrl });
  return { db, app: createApp({ db, settings, clock: () => fixedNow }) };
}

beforeEach(async () => {
  await db.$executeRaw`TRUNCATE "Booking", "RefreshToken", "Event", "User"`;
});
afterAll(async () => db.$disconnect());
