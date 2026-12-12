import { randomBytes } from 'node:crypto';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { expect, request, test, type APIResponse, type Page, type TestInfo } from '@playwright/test';
import axe from 'axe-core';
import { appOrigin } from './settings';

type Credentials = { email: string; password: string };
type EventInput = {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  startsAt: string;
  ticketPrice: string;
  availableSeats: number;
};

const captureEvidence = process.env.AFTERLIGHT_CAPTURE_SCREENSHOTS;

function requiredEnvironment(name: string) {
  const value = process.env[name];
  if (!value) throw new Error(`The Playwright runner must configure ${name}.`);
  return value;
}

export const admin: Credentials = {
  email: requiredEnvironment('AFTERLIGHT_E2E_ADMIN_EMAIL'),
  password: requiredEnvironment('AFTERLIGHT_E2E_ADMIN_PASSWORD'),
};

export function customer() {
  const suffix = randomBytes(5).toString('hex');
  return { name: 'Maya Rao', email: `maya.${suffix}@example.test`, password: `Test-${suffix}!Ticket` };
}

export function futureDate(days: number) {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + days);
  date.setUTCHours(13, 30, 0, 0);
  return date;
}

function eventInput(days: number, event: Omit<EventInput, 'startsAt'>): EventInput {
  return { ...event, startsAt: futureDate(days).toISOString() };
}

export const catalog = [
  eventInput(9, {
    eventCode: 'GLASSHOUSE-01',
    name: 'The Garden Listening Room',
    venue: 'The Glasshouse, Bengaluru',
    category: 'Music',
    ticketPrice: '750.00',
    availableSeats: 12,
  }),
  eventInput(12, {
    eventCode: 'STUDIO-07',
    name: 'Notes from the Studio',
    venue: 'Gallery No. 7, Mumbai',
    category: 'Arts',
    ticketPrice: '480.00',
    availableSeats: 18,
  }),
  eventInput(15, {
    eventCode: 'LYRIC-03',
    name: 'Stories After Dark',
    venue: 'The Lyric, Mumbai',
    category: 'Theatre',
    ticketPrice: '1200.00',
    availableSeats: 0,
  }),
];

async function expectJson<T>(response: APIResponse, status: number): Promise<T> {
  expect(response.status(), new URL(response.url()).pathname).toBe(status);
  return (await response.json()) as T;
}

export async function seedCatalog() {
  const api = await request.newContext({ baseURL: appOrigin, extraHTTPHeaders: { Origin: appOrigin } });
  try {
    const login = await api.post('/api/auth/login', { data: admin });
    const { accessToken } = await expectJson<{ accessToken: string }>(login, 200);
    const headers = { Authorization: `Bearer ${accessToken}` };
    const listed = await api.get('/api/events/admin', { headers });
    const { events } = await expectJson<{ events: { eventCode: string }[] }>(listed, 200);
    const knownCodes = new Set(events.map((event) => event.eventCode));
    for (const event of catalog) {
      if (knownCodes.has(event.eventCode)) continue;
      const created = await api.post('/api/events', { headers, data: event });
      expect(created.status(), `Create the catalog fixture ${event.eventCode}`).toBe(201);
    }
  } finally {
    await api.dispose();
  }
}

export async function loginThroughUi(page: Page, credentials: Credentials) {
  await page.goto('/login');
  await page.getByLabel('Email address', { exact: true }).fill(credentials.email);
  await page.getByLabel('Password', { exact: true }).fill(credentials.password);
  await page.getByRole('button', { name: 'Log in', exact: true }).click();
  await expect(page).toHaveURL(/\/events\/?$/);
}

export async function registerThroughUi(page: Page, account: ReturnType<typeof customer>) {
  await page.goto('/register');
  await page.getByLabel('Full name', { exact: true }).fill(account.name);
  await page.getByLabel('Email address', { exact: true }).fill(account.email);
  await page.getByLabel('Password', { exact: true }).fill(account.password);
  await page.getByRole('button', { name: 'Create account', exact: true }).click();
  await expect(page).toHaveURL(/\/events\/?$/);
}

export async function reviewView(page: Page, testInfo: TestInfo, label: string) {
  await test.step('Review layout and accessibility for ' + label, async () => {
    await page.evaluate(() => document.fonts.ready);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, 'Page width above the viewport').toBeLessThanOrEqual(1);
    if (!(await page.evaluate(() => 'axe' in window))) {
      await page.addScriptTag({ content: axe.source });
    }
    const violations = await page.evaluate(async () => {
      const runtime = (window as typeof window & { axe?: Pick<typeof axe, 'run'> }).axe;
      if (!runtime) throw new Error('The axe accessibility runtime did not load.');
      const results = await runtime.run({ runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] });
      return results.violations.map(({ id, help, nodes }) => ({ id, help, targets: nodes.map((node) => node.target) }));
    });
    expect(violations).toEqual([]);
  });
  if (captureEvidence !== '1' && captureEvidence !== label) return;
  const directory = resolve('../screenshots');
  await mkdir(directory, { recursive: true });
  const fullPage = label !== 'booking' && label !== 'ticket';
  if (fullPage) await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({
    path: resolve(directory, `${testInfo.project.name}-${label}.png`),
    fullPage,
    scale: 'css',
    animations: 'disabled',
  });
}
