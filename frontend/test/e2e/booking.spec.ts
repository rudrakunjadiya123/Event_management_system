import { expect, type Locator } from '@playwright/test';
import jsQR from 'jsqr';
import type { Booking } from '../../src/types/domain';
import {
  admin, catalog, customer, followNavigation, futureDate, loginThroughUi, registerThroughUi, reviewView, seedCatalog, test,
} from './fixtures';
import { appOrigin } from './settings';

const [musicEvent, artsEvent, soldOutEvent] = catalog;

function withinCard(card: Locator, action: string) {
  return card.getByRole('button', { name: action, exact: true });
}

function localDateInput(date: Date) {
  const fields = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
    hourCycle: 'h23',
  }).format(date);
  return fields.replace(' ', 'T');
}

async function readTicketQr(dialog: Locator) {
  const side = 288;
  const pixels = await dialog.getByRole('img', { name: 'Booking QR code' }).evaluate(async (element, size) => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Could not read the ticket QR pixels.');
    const image = new Image();
    image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(element));
    await image.decode();
    context.drawImage(image, 0, 0, size, size);
    return Array.from(context.getImageData(0, 0, size, size).data);
  }, side);
  return jsQR(new Uint8ClampedArray(pixels), side, side, { inversionAttempts: 'dontInvert' })?.data;
}

test.beforeAll(async () => {
  await seedCatalog();
});

test('registers, books, decodes and reopens a ticket, then cancels the booking', async ({ page, context }, testInfo) => {
  const account = customer();
  await page.goto('/login');
  await expect(page.getByRole('button', { name: 'Log in', exact: true })).toBeVisible();
  await reviewView(page, testInfo, 'sign-in');
  await page.getByRole('link', { name: 'Create account', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Create account', exact: true })).toBeVisible();
  await reviewView(page, testInfo, 'register');

  const name = page.getByLabel('Full name', { exact: true });
  const email = page.getByLabel('Email address', { exact: true });
  const password = page.getByLabel('Password', { exact: true });
  await name.fill(account.name);
  await email.fill('maya@example.123');
  await password.fill(account.password);
  const register = page.getByRole('button', { name: 'Create account', exact: true });
  const rejection = page.waitForResponse((response) => new URL(response.url()).pathname === '/api/auth/register');
  await register.click();
  expect((await rejection).status()).toBe(400);
  await expect(email).toHaveAttribute('aria-invalid', 'true');
  await expect(email).toHaveAccessibleDescription(/invalid email/i);
  await expect(email).toBeFocused();
  await expect(name).toHaveValue(account.name);
  await expect(password).toHaveValue(account.password);

  await email.fill(account.email);
  await register.click();
  await expect(page).toHaveURL(/\/events\/?$/);
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await expect(page).toHaveURL(/\/login\/?$/);
  const getRefreshCookie = async () => (await page.context().cookies(appOrigin + '/api/auth/refresh'))
    .find((cookie) => cookie.name === 'afterlight_refresh');
  await expect.poll(async () => Boolean(await getRefreshCookie())).toBe(false);
  await loginThroughUi(page, account);
  const original = await getRefreshCookie();
  expect(original?.httpOnly).toBe(true);
  expect(original?.sameSite).toBe('Lax');
  await page.reload();

  const musicCard = page.getByRole('article', { name: musicEvent.name, exact: true });
  const artsCard = page.getByRole('article', { name: artsEvent.name, exact: true });
  const soldOutCard = page.getByRole('article', { name: soldOutEvent.name, exact: true });
  await expect(musicCard).toBeVisible();
  const rotated = await getRefreshCookie();
  expect(Boolean(rotated) && rotated?.value !== original?.value, 'The refresh cookie rotates after a reload').toBe(true);
  await expect(artsCard).toBeVisible();
  await expect(soldOutCard.getByRole('button', { name: /sold out|book/i })).toBeDisabled();
  await reviewView(page, testInfo, 'events');
  const mobileMenu = page.getByRole('button', { name: 'Open menu', exact: true });
  if (await mobileMenu.isVisible()) {
    await mobileMenu.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'My Bookings' })).toBeVisible();
    await reviewView(page, testInfo, 'menu');
    await page.keyboard.press('Escape');
    await expect(mobileMenu).toBeFocused();
  }

  await page.getByRole('searchbox', { name: 'Search events' }).fill('Garden Listening');
  await expect(page.getByText('1 event', { exact: true })).toBeVisible();
  await expect(musicCard).toBeVisible();
  await expect(artsCard).toHaveCount(0);
  const category = page.getByRole('combobox', { name: 'Category', exact: true });
  await category.selectOption({ label: 'Arts' });
  await expect(page.getByRole('heading', { name: 'No events match your filters' })).toBeVisible();
  await category.selectOption({ label: 'Music' });
  await expect(musicCard).toBeVisible();
  const availableBeforeBooking = Number((await musicCard.locator('.seats-left').innerText()).split(' ')[0]);
  expect(availableBeforeBooking).toBeGreaterThanOrEqual(2);

  const book = withinCard(musicCard, 'Book');
  if (testInfo.project.name === 'desktop') {
    await book.focus();
    await expect(book).toBeFocused();
    await page.keyboard.press('Enter');
    const keyboardDialog = page.getByRole('dialog');
    await expect(keyboardDialog).toBeVisible();
    await expect.poll(() => keyboardDialog.evaluate((dialog) => dialog.contains(document.activeElement))).toBe(true);
    await page.keyboard.press('Escape');
    await expect(keyboardDialog).toHaveCount(0);
    await expect(book).toBeFocused();
  }
  await book.click();
  const bookingDialog = page.getByRole('dialog', { name: 'Book tickets' });
  await expect(bookingDialog).toBeVisible();
  const tickets = bookingDialog.getByLabel('Tickets', { exact: true });
  const confirm = bookingDialog.getByRole('button', { name: 'Confirm booking' });
  for (const invalid of ['0', '1.5', String(availableBeforeBooking + 1)]) {
    await tickets.fill(invalid);
    await expect(confirm).toBeDisabled();
  }
  await tickets.fill('2');
  await expect(bookingDialog).toContainText(/₹\s*1,?500(?:\.00)?/);
  await reviewView(page, testInfo, 'booking');
  let bookingPosts = 0;
  let sendBooking!: () => void;
  const heldBooking = new Promise<void>((resolve) => { sendBooking = resolve; });
  await page.route('**/api/events/*/book', async (route) => {
    bookingPosts += Number(route.request().method() === 'POST');
    await heldBooking;
    await route.continue();
  });
  const bookingResponse = page.waitForResponse((response) => response.request().method() === 'POST' && new URL(response.url()).pathname.endsWith('/book'));
  try {
    await confirm.click();
    await expect(confirm).toBeDisabled();
    await page.keyboard.press('Enter');
  } finally {
    sendBooking();
  }
  const booked = await bookingResponse;
  expect(booked.status()).toBe(201);
  const { booking } = (await booked.json()) as { booking: Booking };
  expect(booking.event.availableSeats).toBe(availableBeforeBooking - booking.tickets);
  await expect(bookingDialog).toHaveCount(0);
  const ticket = page.getByRole('dialog', { name: 'Your ticket' });
  await expect(ticket.getByRole('heading', { name: musicEvent.name })).toBeVisible();
  await expect(ticket).toContainText(booking.id);
  expect(await readTicketQr(ticket)).toBe(booking.id);
  expect(bookingPosts).toBe(1);
  await reviewView(page, testInfo, 'ticket');
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: appOrigin });
  await ticket.getByRole('button', { name: 'Copy reference', exact: true }).click();
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(booking.id);
  await ticket.getByRole('button', { name: 'Done' }).click();

  await followNavigation(page, 'My Bookings');
  const record = page.getByRole('article', { name: musicEvent.name, exact: true });
  await expect(record).toContainText(/confirmed/i);
  await expect(record).toContainText(/₹\s*1,?500(?:\.00)?/);
  await expect(record).toContainText(/2\s+tickets/i);
  await page.reload();
  await withinCard(record, 'View ticket').click();
  await expect(ticket).toContainText(booking.id);
  expect(await readTicketQr(ticket)).toBe(booking.id);
  await ticket.getByRole('button', { name: 'Done' }).click();
  await reviewView(page, testInfo, 'my-bookings');
  await withinCard(record, 'Cancel booking').click();
  const cancellation = page.getByRole('dialog');
  await expect(cancellation.getByRole('button', { name: 'Keep booking', exact: true })).toBeFocused();
  await reviewView(page, testInfo, 'cancel-booking');
  await cancellation.getByRole('button', { name: 'Confirm cancellation' }).click();
  await expect(record).toContainText(/cancelled/i);
  await expect(withinCard(record, 'Cancel booking')).toHaveCount(0);
  await withinCard(record, 'View ticket').click();
  await expect(ticket).toContainText('Cancelled');
  await expect(ticket).toContainText(booking.id);
  await expect(ticket.getByRole('img', { name: 'Booking QR code' })).toHaveCount(0);
  await reviewView(page, testInfo, 'cancelled-ticket');
  await ticket.getByRole('button', { name: 'Done' }).click();

  await page.getByRole('button', { name: 'Confirmed', exact: true }).click();
  await expect(record).toHaveCount(0);
  await page.getByRole('button', { name: 'Cancelled', exact: true }).click();
  await expect(record).toBeVisible();
  await page.getByRole('button', { name: 'All', exact: true }).click();
  await expect(record).toBeVisible();
  await followNavigation(page, 'Explore');
  await expect(musicCard.locator('.seats-left')).toHaveText(availableBeforeBooking + ' seats left');
});

test('lets admins create, edit, replace artwork, add inventory and delete an unbooked event', async ({ page }, testInfo) => {
  const name = 'Ceramics in the Courtyard';
  const updatedName = 'Ceramics at Dusk';
  const description = 'Learn to shape and glaze a bowl.';
  const updatedDescription = 'Build a bowl by hand.\nMaterials and firing are included.';

  await loginThroughUi(page, admin);
  await followNavigation(page, 'Admin');
  await page.getByRole('button', { name: 'Create event', exact: true }).click();
  const dialog = page.getByRole('dialog');

  await expect(dialog.getByLabel('Event code', { exact: true })).toHaveCount(0);
  await dialog.getByLabel('Event name', { exact: true }).fill(name);
  await dialog.getByLabel('Venue', { exact: true }).fill('The Courtyard, Bengaluru');
  await dialog.getByLabel('Description (optional)', { exact: true }).fill(description);
  await dialog.getByRole('combobox', { name: 'Category', exact: true }).selectOption('Arts');
  await dialog.getByLabel('Start date and time', { exact: true }).fill(localDateInput(futureDate(20)));
  await dialog.getByLabel('Ticket price', { exact: true }).fill('950.00');
  await dialog.getByLabel('Available seats', { exact: true }).fill('8');
  await dialog.getByLabel('Event image (optional)', { exact: true }).setInputFiles('src/assets/gallery.jpg');

  const misplacedMarkers = await dialog.locator('input:required, select:required').evaluateAll((controls) =>
    controls.flatMap((control) => {
      if (!(control instanceof HTMLInputElement || control instanceof HTMLSelectElement)) return [];
      const label = control.labels?.[0];
      const marker = label?.querySelector('[aria-hidden="true"]');
      const labelBounds = label?.getBoundingClientRect();
      const markerBounds = marker?.getBoundingClientRect();
      const aligned = labelBounds && markerBounds && markerBounds.width > 0 && markerBounds.height > 0 &&
        Math.abs(markerBounds.top - labelBounds.top) <= 4 && Math.abs(markerBounds.right - labelBounds.right) <= 2;
      return aligned ? [] : [control.name];
    }),
  );
  expect.soft(misplacedMarkers, 'Required markers sit at the right edge of the label row').toEqual([]);

  const prefixGap = await dialog.getByLabel('Ticket price', { exact: true }).evaluate((input) => {
    const prefix = input.previousElementSibling;
    if (prefix?.textContent !== '₹') throw new Error('Ticket price is missing its rupee prefix.');
    return input.getBoundingClientRect().left - prefix.getBoundingClientRect().right;
  });
  expect.soft(prefixGap, 'The rupee prefix has its own space outside the editable amount').toBeGreaterThanOrEqual(-1);
  await reviewView(page, testInfo, 'create-event');
  await dialog.getByRole('button', { name: 'Save event', exact: true }).click();
  await expect(dialog).toHaveCount(0);

  const created = page.getByRole('row', { name, exact: true });
  await expect(created).toContainText(/EVT-[A-F0-9]{28}/);
  await withinCard(created, 'Edit').click();
  const code = dialog.getByLabel('Event code', { exact: true });
  await expect(code).toHaveAttribute('readonly', '');
  const generatedCode = await code.inputValue();
  expect(generatedCode).toMatch(/^EVT-[A-F0-9]{28}$/);
  await expect(dialog.getByRole('combobox', { name: 'Category', exact: true })).toHaveValue('Arts');
  await expect(dialog.getByLabel('Description (optional)', { exact: true })).toHaveValue(description);
  const initialImage = await dialog.locator('img').getAttribute('src');
  expect(initialImage).toMatch(/^\/api\/event-images\/.+\.jpg$/);
  await dialog.getByLabel('Event name', { exact: true }).fill(updatedName);
  await dialog.getByLabel('Description (optional)', { exact: true }).fill(updatedDescription);
  await dialog.getByLabel('Ticket price', { exact: true }).fill('975.00');
  await dialog.getByLabel('Event image (optional)', { exact: true }).setInputFiles('src/assets/dinner.jpg');
  await reviewView(page, testInfo, 'edit-event');
  await dialog.getByRole('button', { name: 'Save event', exact: true }).click();
  await expect(dialog).toHaveCount(0);

  const updated = page.getByRole('row', { name: updatedName, exact: true });
  await expect(updated).toContainText(/₹\s*975(?:\.00)?/);
  await expect(updated).toContainText(generatedCode);
  await withinCard(updated, 'Add seats').click();
  await dialog.getByLabel(/seats/i).fill('5');
  await reviewView(page, testInfo, 'add-seats');
  await dialog.getByRole('button', { name: 'Add seats', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(updated).toContainText(/13\s+available/i);
  await reviewView(page, testInfo, 'admin');

  await followNavigation(page, 'Explore');
  const image = page.getByRole('article', { name: updatedName, exact: true }).locator('img');
  await expect(image).toHaveAttribute('src', /^\/api\/event-images\/.+\.jpg$/);
  expect(await image.getAttribute('src')).not.toBe(initialImage);
  await image.scrollIntoViewIfNeeded();
  await expect.poll(() => image.evaluate((element) => element instanceof HTMLImageElement ? element.naturalWidth : 0))
    .toBeGreaterThan(0);
  await page.getByRole('link', { name: updatedName, exact: true }).click();
  await expect(page).toHaveURL(/\/events\/[0-9a-f-]{36}$/);
  await expect(page.getByRole('heading', { level: 1, name: updatedName })).toBeVisible();
  await expect(page.getByText(updatedDescription)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Book tickets' })).toBeEnabled();
  await page.reload();
  await expect(page.getByText(updatedDescription)).toBeVisible();
  await reviewView(page, testInfo, 'event-detail');
  await followNavigation(page, 'Admin');
  await withinCard(updated, 'Delete').click();
  await reviewView(page, testInfo, 'delete-event');
  await dialog.getByRole('button', { name: 'Delete event', exact: true }).click();
  await expect(updated).toHaveCount(0);
});

test('blocks admin pages and endpoints for a normal account', async ({ page, request }, testInfo) => {
  const account = customer();
  await registerThroughUi(page, account);
  const menu = page.getByRole('button', { name: 'Open menu', exact: true });
  if (await menu.isVisible()) await menu.click();
  await expect(page.getByRole('link', { name: 'Admin', exact: true })).toHaveCount(0);
  await page.goto('/admin');
  await expect(page.getByRole('heading', { name: 'Access denied', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Create event', exact: true })).toHaveCount(0);
  await reviewView(page, testInfo, 'access-denied');

  const login = await request.post('/api/auth/login', {
    headers: { Origin: appOrigin },
    data: { email: account.email, password: account.password },
  });
  expect(login.status()).toBe(200);
  const { accessToken } = (await login.json()) as { accessToken: string };
  const headers = { Authorization: `Bearer ${accessToken}`, Origin: appOrigin };
  const listing = await request.get('/api/events/admin', { headers });
  const create = await request.post('/api/events', { headers, data: musicEvent });
  expect(listing.status()).toBe(403);
  expect(create.status()).toBe(403);
});

test('keeps search context and recovers from empty, unavailable and failed routes', async ({ page }, testInfo) => {
  await registerThroughUi(page, customer());
  await followNavigation(page, 'My Bookings');
  await expect(page.getByRole('heading', { name: 'No bookings yet', exact: true })).toBeVisible();
  await followNavigation(page, 'Explore');

  const music = page.getByRole('article', { name: musicEvent.name, exact: true });
  const search = page.getByRole('searchbox', { name: 'Search events', exact: true });
  const openFilters = page.getByRole('button', { name: /^Filters/ });
  const isMobile = testInfo.project.name === 'mobile';
  await search.fill('Garden Listening');
  await page.getByRole('combobox', { name: 'Category', exact: true }).selectOption('Music');
  if (isMobile) await openFilters.click();
  const filters = isMobile ? page.getByRole('dialog', { name: 'Filter events', exact: true }) : page;

  const day = musicEvent.startsAt.slice(0, 10);
  await filters.getByLabel('Venue', { exact: true }).fill('Glasshouse');
  await filters.getByLabel('From date', { exact: true }).fill(day);
  await filters.getByLabel('To date', { exact: true }).fill(day);
  await filters.getByLabel('Minimum price', { exact: true }).fill('700');
  await filters.getByLabel('Maximum price', { exact: true }).fill('800');
  if (isMobile) {
    await reviewView(page, testInfo, 'filters');
    await filters.getByRole('button', { name: 'Apply filters', exact: true }).click();
    await expect(page.getByRole('dialog', { name: 'Filter events', exact: true })).toHaveCount(0);
  }
  await expect.poll(() => {
    const query = new URL(page.url()).searchParams;
    return Object.fromEntries(['name', 'venue', 'category', 'startsFrom', 'startsTo', 'minPrice', 'maxPrice']
      .map((key) => [key, query.get(key)]));
  }).toMatchObject({
    name: 'Garden Listening', venue: 'Glasshouse', category: 'Music', startsFrom: day, startsTo: day,
    minPrice: '700', maxPrice: '800',
  });
  await expect(music).toBeVisible();
  await music.getByRole('link', { name: musicEvent.name, exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: musicEvent.name, exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Back to events', exact: true }).click();
  await expect(search).toHaveValue('Garden Listening');
  await expect(page.getByRole('combobox', { name: 'Category', exact: true })).toHaveValue('Music');

  if (isMobile) await openFilters.click();
  await filters.getByLabel('Minimum price', { exact: true }).fill('790');
  if (isMobile) await filters.getByRole('button', { name: 'Apply filters', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'No events match your filters', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Clear filters', exact: true }).click();
  await expect(search).toHaveValue('');
  await expect(page.getByRole('article', { name: artsEvent.name, exact: true })).toBeVisible();

  // A failed fetch exercises the actual client recovery path; the retry uses the live API.
  await page.route('**/api/events', (route) => route.abort('failed'), { times: 1 });
  await page.goto('/events');
  const retry = page.getByRole('button', { name: 'Try again', exact: true });
  await expect(retry).toBeVisible();
  let allowRetry!: () => void;
  const pausedRetry = new Promise<void>((resolve) => { allowRetry = resolve; });
  await page.route('**/api/events', async (route) => {
    await pausedRetry;
    await route.continue();
  }, { times: 1 });
  try {
    await retry.click();
    await expect(page.getByRole('status', { name: 'Loading events', exact: true })).toBeVisible();
  } finally {
    allowRetry();
  }
  await expect(music).toBeVisible();

  await page.goto('/events/not-an-event');
  await expect(page.getByRole('heading', { name: 'Event unavailable', exact: true })).toBeVisible();
  await reviewView(page, testInfo, 'event-unavailable');
  await page.goto('/lost');
  await expect(page.getByRole('heading', { name: 'Page not found', exact: true })).toBeVisible();
  await reviewView(page, testInfo, 'not-found');
});
