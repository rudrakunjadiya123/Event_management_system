import { randomBytes } from 'node:crypto';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import {
  expect, request, test as base, type APIRequestContext, type APIResponse, type Page, type TestInfo,
} from '@playwright/test';
import axe from 'axe-core';
import { appOrigin } from './settings';

type Credentials = { email: string; password: string };
export type EventInput = {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  startsAt: string;
  ticketPrice: string;
  availableSeats: number;
  description?: string;
};

const captureEvidence = process.env.AFTERLIGHT_CAPTURE_SCREENSHOTS;

export const test = base.extend<{ detectBrowserErrors: void }>({
  detectBrowserErrors: [async ({ page }, use) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
      if (message.type() !== 'error') return;
      const url = new URL(message.location().url || '/', appOrigin);
      if (url.pathname.startsWith('/api/') && message.text().startsWith('Failed to load resource:')) return;
      errors.push(message.text());
    });
    page.on('response', (response) => {
      if (response.status() < 500) return;
      errors.push(response.status() + ' ' + new URL(response.url()).pathname);
    });
    await use();
    expect(errors, 'Unexpected browser or server errors').toEqual([]);
  }, { auto: true }],
});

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

export async function runAsFixtureAdmin<T>(
  run: (api: APIRequestContext, headers: Record<string, string>) => Promise<T>,
) {
  const api = await request.newContext({ baseURL: appOrigin, extraHTTPHeaders: { Origin: appOrigin } });
  try {
    const login = await api.post('/api/auth/login', { data: admin });
    const { accessToken } = await expectJson<{ accessToken: string }>(login, 200);
    return await run(api, { Authorization: `Bearer ${accessToken}` });
  } finally {
    await api.dispose();
  }
}

export async function seedCatalog() {
  await runAsFixtureAdmin(async (api, headers) => {
    const listed = await api.get('/api/events/admin', { headers });
    const { events } = await expectJson<{ events: { eventCode: string }[] }>(listed, 200);
    const knownCodes = new Set(events.map((event) => event.eventCode));
    for (const event of catalog) {
      if (knownCodes.has(event.eventCode)) continue;
      const created = await api.post('/api/events', { headers, data: event });
      expect(created.status(), `Create the catalog fixture ${event.eventCode}`).toBe(201);
    }
  });
}

export async function loginThroughUi(page: Page, credentials: Credentials, destination = '/events') {
  if (page.url() !== new URL('/login', appOrigin).href) await page.goto('/login');
  await page.getByLabel('Email address', { exact: true }).fill(credentials.email);
  await page.getByLabel('Password', { exact: true }).fill(credentials.password);
  await page.getByRole('button', { name: 'Log in', exact: true }).click();
  await expect(page).toHaveURL(new URL(destination, appOrigin).href);
}

export async function registerThroughUi(page: Page, account: ReturnType<typeof customer>) {
  await page.goto('/register');
  await page.getByLabel('Full name', { exact: true }).fill(account.name);
  await page.getByLabel('Email address', { exact: true }).fill(account.email);
  await page.getByLabel('Password', { exact: true }).fill(account.password);
  await page.getByRole('button', { name: 'Create account', exact: true }).click();
  await expect(page).toHaveURL(/\/events\/?$/);
}

export async function followNavigation(page: Page, name: 'Explore' | 'My Bookings' | 'Admin') {
  const menu = page.getByRole('button', { name: 'Open menu', exact: true });
  const toggleMenu = await menu.isVisible();
  if (toggleMenu) await menu.click();
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name, exact: true }).click();
  if (toggleMenu) await expect(menu).toBeVisible();
}

export async function checkLayout(page: Page) {
  await page.evaluate(() => document.fonts.ready);
  const layout = await page.evaluate(() => {
    const root = document.documentElement;
    const dialog = document.querySelector('dialog[open]');
    const clipped = [...document.querySelectorAll('h1, h2, h3, button')]
      .filter((element) => {
        const box = element.getBoundingClientRect();
        if (!box.width || !box.height) return false;
        return box.left < -1 || box.right > root.clientWidth + 1 ||
          (element instanceof HTMLElement && element.scrollWidth - element.clientWidth > 2);
      })
      .map((element) => element.textContent?.trim() || element.getAttribute('aria-label'));
    const brokenImages = [...document.images].filter((image) => image.currentSrc && image.complete && !image.naturalWidth)
      .map((image) => new URL(image.currentSrc).pathname);
    return {
      pageOverflow: root.scrollWidth - root.clientWidth,
      dialogOverflow: dialog ? dialog.scrollWidth - dialog.clientWidth : 0,
      clipped,
      brokenImages,
    };
  });
  expect(layout.pageOverflow, 'Page width above the viewport').toBeLessThanOrEqual(1);
  expect(layout.dialogOverflow, 'Dialog content exceeds the dialog width').toBeLessThanOrEqual(1);
  expect(layout.clipped, 'Headings or buttons are wider than their content box or the viewport').toEqual([]);
  expect(layout.brokenImages, 'Broken event images').toEqual([]);
}

export async function reviewView(page: Page, testInfo: TestInfo, label: string) {
  await test.step('Review layout and accessibility for ' + label, async () => {
    await checkLayout(page);
    if (!(await page.evaluate(() => 'axe' in window))) {
      await page.addScriptTag({ content: axe.source });
    }
    const violations = await page.evaluate(async () => {
      const runtime = (window as typeof window & { axe?: Pick<typeof axe, 'run'> }).axe;
      if (!runtime) throw new Error('The axe accessibility runtime did not load.');
      const results = await runtime.run({ runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] });
      return results.violations.map(({ id, help, nodes }) => ({ id, help, targets: nodes.map((node) => node.target) }));
    });
    expect(violations).toEqual([]);
  });
  if (captureEvidence !== '1' && captureEvidence !== label) return;
  const directory = resolve('../screenshots');
  await mkdir(directory, { recursive: true });
  const fullPage = !(await page.getByRole('dialog').count());
  if (fullPage) await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({
    path: resolve(directory, `${testInfo.project.name}-${label}.png`),
    fullPage,
    scale: 'css',
    animations: 'disabled',
  });
}
