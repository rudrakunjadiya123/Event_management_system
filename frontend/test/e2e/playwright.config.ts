import { randomBytes } from 'node:crypto';
import { resolve } from 'node:path';
import { defineConfig, devices } from '@playwright/test';
import { appOrigin, backendOrigin } from './settings';

function testDatabaseUrl() {
  const value = process.env.TEST_DATABASE_URL;
  if (!value) {
    throw new Error('Set TEST_DATABASE_URL to a dedicated local PostgreSQL database ending in _e2e_test.');
  }

  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error('TEST_DATABASE_URL must be a valid PostgreSQL URL.');
  }
  const localHost = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  const testDatabase = /^\/[a-z][a-z0-9_]*_e2e_test$/.test(url.pathname);
  if (!['postgresql:', 'postgres:'].includes(url.protocol) || !localHost || !testDatabase || url.search || url.hash) {
    throw new Error('Playwright requires a loopback PostgreSQL URL with a database ending in _e2e_test and no connection overrides.');
  }
  return url;
}

const runId = (process.env.AFTERLIGHT_E2E_RUN ??= randomBytes(4).toString('hex'));
if (!/^[0-9a-f]{8}$/.test(runId)) throw new Error('Invalid Playwright fixture run ID.');
const databaseUrl = testDatabaseUrl();
// Give each invocation its own schema without dropping another run's fixtures.
databaseUrl.searchParams.set('schema', 'e2e_' + runId);
const adminEmail = (process.env.AFTERLIGHT_E2E_ADMIN_EMAIL ??= `fixture-admin-${runId}@example.test`);
const adminPassword = (process.env.AFTERLIGHT_E2E_ADMIN_PASSWORD ??= `Test-${randomBytes(24).toString('base64url')}`);
const channel = process.env.AFTERLIGHT_E2E_CHANNEL;

export default defineConfig({
  testDir: '.',
  testMatch: '*.spec.ts',
  fullyParallel: false,
  timeout: 75_000,
  // Desktop and mobile share the fixture catalog, with isolated users for every test.
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  reporter: [
    ['list'],
    ...(process.env.PLAYWRIGHT_JSON_OUTPUT_FILE ? [['json', { outputFile: process.env.PLAYWRIGHT_JSON_OUTPUT_FILE }] as const] : []),
  ],
  outputDir: resolve('test-results/e2e'),
  use: {
    baseURL: appOrigin,
    actionTimeout: 10_000,
    navigationTimeout: 20_000,
    locale: 'en-IN',
    timezoneId: 'Asia/Kolkata',
    contextOptions: { reducedMotion: 'reduce' },
    trace: 'retain-on-failure',
    ...(channel ? { channel } : {}),
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 1000 } } },
    { name: 'mobile', testMatch: 'booking.spec.ts', use: { ...devices['Pixel 7'] } },
  ],
  webServer: [
    {
      command: 'npm run db:deploy && npm run db:seed && npm run dev',
      cwd: resolve('../backend'),
      url: `${backendOrigin}/api/health`,
      timeout: 120_000,
      env: {
        DATABASE_URL: databaseUrl.href,
        DIRECT_URL: databaseUrl.href,
        NODE_ENV: 'development',
        FRONTEND_ORIGINS: appOrigin,
        JWT_SECRET: randomBytes(32).toString('hex'),
        BCRYPT_ROUNDS: '10',
        PORT: new URL(backendOrigin).port,
        ADMIN_EMAIL: adminEmail,
        ADMIN_PASSWORD: adminPassword,
        SEED_DEMO: 'false',
        EVENT_IMAGE_STORAGE: 'filesystem',
        EVENT_IMAGE_DIRECTORY: resolve('test-results', 'e2e-event-images', runId),
      },
    },
    {
      command: `npm run dev -- --host 127.0.0.1 --strictPort --port ${new URL(appOrigin).port}`,
      url: appOrigin,
      timeout: 60_000,
      env: { VITE_PROXY_TARGET: backendOrigin },
    },
  ],
});
