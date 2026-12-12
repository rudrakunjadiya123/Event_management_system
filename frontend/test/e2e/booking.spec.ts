import { expect, test, type Locator } from '@playwright/test';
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

test.beforeAll(async () => {
  await seedCatalog();
});

test('registers, restores a session, filters events, books and cancels tickets', async ({ page }, testInfo) => {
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
  const bookingDialog = page.getByRole('dialog');
  await expect(bookingDialog).toBeVisible();
  await bookingDialog.getByLabel('Tickets', { exact: true }).fill('2');
  await expect(bookingDialog).toContainText(/₹\s*1,?500(?:\.00)?/);
  await reviewView(page, testInfo, 'booking');
  await bookingDialog.getByRole('button', { name: 'Confirm booking' }).click();
  await expect(bookingDialog).toHaveCount(0);

  await page.getByRole('link', { name: 'My Bookings', exact: true }).click();
  const record = page.getByRole('article', { name: musicEvent.name, exact: true });
  await expect(record).toContainText(/confirmed/i);
  await expect(record).toContainText(/₹\s*1,?500(?:\.00)?/);
  await expect(record).toContainText(/2\s+tickets/i);
  await reviewView(page, testInfo, 'my-bookings');
  await withinCard(record, 'Cancel booking').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Confirm cancellation' }).click();
  await expect(record).toContainText(/cancelled/i);
  await expect(withinCard(record, 'Cancel booking')).toHaveCount(0);

  await page.getByRole('link', { name: 'Explore', exact: true }).click();
  await expect(musicCard).toContainText(/12\s+(?:seats|tickets|left)/i);
});

test('lets admins create, edit, replace artwork, add inventory and delete an unbooked event', async ({ page }, testInfo) => {
  const code = testInfo.project.name === 'desktop' ? 'COURTYARD-01' : 'COURTYARD-02';
  const name = 'Ceramics in the Courtyard';
  const updatedName = 'Ceramics at Dusk';

  await loginThroughUi(page, admin);
  await page.getByRole('link', { name: 'Admin', exact: true }).click();
  await page.getByRole('button', { name: 'Create event', exact: true }).click();
  const dialog = page.getByRole('dialog');

  await dialog.getByLabel('Event code', { exact: true }).fill(code);
  await dialog.getByLabel('Event name', { exact: true }).fill(name);
  await dialog.getByLabel('Venue', { exact: true }).fill('The Courtyard, Bengaluru');
  await dialog.getByLabel('Category', { exact: true }).fill('Arts');
  await dialog.getByLabel('Start date and time', { exact: true }).fill(localDateInput(futureDate(20)));
  await dialog.getByLabel('Ticket price', { exact: true }).fill('950.00');
  await dialog.getByLabel('Available seats', { exact: true }).fill('8');
  await dialog.getByLabel('Event image (optional)', { exact: true }).setInputFiles('src/assets/gallery.jpg');
  await dialog.getByRole('button', { name: 'Save event', exact: true }).click();
  await expect(dialog).toHaveCount(0);

  const created = page.getByRole('article', { name, exact: true });
  await expect(created).toBeVisible();
  await withinCard(created, 'Edit').click();
  const initialImage = await dialog.locator('img').getAttribute('src');
  expect(initialImage).toMatch(/^\/api\/event-images\/.+\.jpg$/);
  await dialog.getByLabel('Event name', { exact: true }).fill(updatedName);
  await dialog.getByLabel('Ticket price', { exact: true }).fill('975.00');
  await dialog.getByLabel('Event image (optional)', { exact: true }).setInputFiles('src/assets/dinner.jpg');
  await dialog.getByRole('button', { name: 'Save event', exact: true }).click();
  await expect(dialog).toHaveCount(0);

  const updated = page.getByRole('article', { name: updatedName, exact: true });
  await expect(updated).toContainText(/₹\s*975(?:\.00)?/);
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
