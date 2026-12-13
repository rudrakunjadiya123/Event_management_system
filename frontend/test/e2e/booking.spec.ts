import { expect, test, type Locator } from '@playwright/test';
import jsQR from 'jsqr';
import type { Booking } from '../../src/types/domain';
import {
  admin, catalog, customer, futureDate, loginThroughUi, registerThroughUi, reviewView, seedCatalog,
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

test('registers, books, decodes and reopens a ticket, then cancels the booking', async ({ page }, testInfo) => {
  const account = customer();
  await page.goto('/login');
  await expect(page.getByRole('button', { name: 'Log in', exact: true })).toBeVisible();
  await reviewView(page, testInfo, 'sign-in');

  await registerThroughUi(page, account);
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
  await bookingDialog.getByLabel('Tickets', { exact: true }).fill('2');
  await expect(bookingDialog).toContainText(/₹\s*1,?500(?:\.00)?/);
  await reviewView(page, testInfo, 'booking');
  const [booked] = await Promise.all([
    page.waitForResponse((response) => response.request().method() === 'POST' && new URL(response.url()).pathname.endsWith('/book')),
    bookingDialog.getByRole('button', { name: 'Confirm booking' }).click(),
  ]);
  expect(booked.status()).toBe(201);
  const { booking } = (await booked.json()) as { booking: Booking };
  expect(booking.event.availableSeats).toBe(availableBeforeBooking - booking.tickets);
  await expect(bookingDialog).toHaveCount(0);
  const ticket = page.getByRole('dialog', { name: 'Your ticket' });
  await expect(ticket.getByRole('heading', { name: musicEvent.name })).toBeVisible();
  await expect(ticket).toContainText(booking.id);
  expect(await readTicketQr(ticket)).toBe(booking.id);
  await reviewView(page, testInfo, 'ticket');
  await ticket.getByRole('button', { name: 'Done' }).click();

  await page.getByRole('link', { name: 'My Bookings', exact: true }).click();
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
  await page.getByRole('dialog').getByRole('button', { name: 'Confirm cancellation' }).click();
  await expect(record).toContainText(/cancelled/i);
  await expect(withinCard(record, 'Cancel booking')).toHaveCount(0);
  await withinCard(record, 'View ticket').click();
  await expect(ticket).toContainText('Cancelled');
  await expect(ticket).toContainText(booking.id);
  await expect(ticket.getByRole('img', { name: 'Booking QR code' })).toHaveCount(0);
  await ticket.getByRole('button', { name: 'Done' }).click();

  await page.getByRole('link', { name: 'Explore', exact: true }).click();
  await expect(musicCard.locator('.seats-left')).toHaveText(availableBeforeBooking + ' seats left');
});

test('lets admins create, edit, replace artwork, add inventory and delete an unbooked event', async ({ page }, testInfo) => {
  const name = 'Ceramics in the Courtyard';
  const updatedName = 'Ceramics at Dusk';
  const description = 'Learn to shape and glaze a bowl.';
  const updatedDescription = 'Build a bowl by hand.\nMaterials and firing are included.';

  await loginThroughUi(page, admin);
  await page.getByRole('link', { name: 'Admin', exact: true }).click();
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
  await dialog.getByRole('button', { name: 'Save event', exact: true }).click();
  await expect(dialog).toHaveCount(0);

  const created = page.getByRole('article', { name, exact: true });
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
  await dialog.getByRole('button', { name: 'Save event', exact: true }).click();
  await expect(dialog).toHaveCount(0);

  const updated = page.getByRole('article', { name: updatedName, exact: true });
  await expect(updated).toContainText(/₹\s*975(?:\.00)?/);
  await expect(updated).toContainText(generatedCode);
  await withinCard(updated, 'Add seats').click();
  await dialog.getByLabel(/seats/i).fill('5');
  await dialog.getByRole('button', { name: 'Add seats', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(updated).toContainText(/13\s+available/i);
  await reviewView(page, testInfo, 'admin');

  await page.getByRole('link', { name: 'Explore', exact: true }).click();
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
  await page.getByRole('link', { name: 'Admin', exact: true }).click();
  await withinCard(updated, 'Delete').click();
  await dialog.getByRole('button', { name: 'Delete event', exact: true }).click();
  await expect(updated).toHaveCount(0);
});

test('blocks admin pages and endpoints for a normal account', async ({ page, request }) => {
  const account = customer();
  await registerThroughUi(page, account);
  await expect(page.getByRole('link', { name: 'Admin', exact: true })).toHaveCount(0);
  await page.goto('/admin');
  await expect(page.getByRole('heading', { name: 'Access denied', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Create event', exact: true })).toHaveCount(0);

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
