import { expect, type Page } from '@playwright/test';
import {
  admin, checkLayout, customer, followNavigation, futureDate, loginThroughUi, registerThroughUi, runAsFixtureAdmin, seedCatalog, test,
} from './fixtures';

const deviceWidths = [320, 375, 390, 768, 1024, 1440, 1920];
const viewports = [
  ...deviceWidths.map((width) => ({ width, height: 1000, label: width + ' CSS px' })),
  { width: 720, height: 500, label: '200% zoom reflow equivalent of 1440 × 1000' },
];

const longEvent = {
  eventCode: 'REFLOW-LONG-FORM',
  name: 'Listening Together in the Courtyard: An Extended Evening of Music, Stories and Conversations under the Night Sky',
  venue: 'The Conservatory, Bengaluru InternationalCentreForContemporaryMusicAndPerformanceInTheEvening',
  category: 'Music',
  ticketPrice: '9999999999.99',
  availableSeats: 3,
  description: 'The programme begins with a small ensemble, followed by live storytelling and a conversation with the performers.',
};

async function reviewAtEverySize(page: Page, view: string) {
  const original = page.viewportSize();
  if (!original) throw new Error('The responsive test requires a controlled Playwright viewport.');
  const activeDialog = page.getByRole('dialog');
  const isModal = (await activeDialog.count()) === 1;
  if (!isModal) await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
  try {
    for (const { width, height, label } of viewports) {
      await test.step(view + ' at ' + label, async () => {
        await page.setViewportSize({ width, height });
        await checkLayout(page);
        if (isModal) {
          await expect(activeDialog.getByRole('button', { name: 'Close dialog', exact: true })).toBeInViewport();
        }
      });
    }
  } finally {
    await page.setViewportSize(original);
  }
}

test.beforeAll(async () => { await seedCatalog(); });

test('reflows customer and admin screens and dialogs with long data at seven widths and zoom-equivalent size', async ({ page }) => {
  test.setTimeout(120_000);
  await runAsFixtureAdmin(async (api, headers) => {
    const created = await api.post('/api/events', {
      headers,
      data: { ...longEvent, startsAt: futureDate(16).toISOString() },
    });
    expect(created.status()).toBe(201);
    const { event: { id } } = (await created.json()) as { event: { id: string } };

    await page.goto('/login');
    await expect(page.getByRole('button', { name: 'Log in', exact: true })).toBeVisible();
    await reviewAtEverySize(page, 'Sign in');
    await page.goto('/register');
    await expect(page.getByRole('button', { name: 'Create account', exact: true })).toBeVisible();
    await reviewAtEverySize(page, 'Registration');
    await registerThroughUi(page, customer());

    const card = page.getByRole('article', { name: longEvent.name, exact: true });
    await expect(card).toBeVisible();
    await reviewAtEverySize(page, 'Explore');
    const photo = card.locator('img');
    await photo.scrollIntoViewIfNeeded();
    const photoBox = await photo.boundingBox();
    if (!photoBox) throw new Error('The event image is not visible.');
    await page.mouse.click(photoBox.x + photoBox.width / 2, photoBox.y + photoBox.height / 2);
    await expect(page.getByRole('heading', { level: 1, name: longEvent.name })).toBeVisible();
    await reviewAtEverySize(page, 'Event detail');

    await page.getByRole('button', { name: 'Book tickets', exact: true }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await reviewAtEverySize(page, 'Booking dialog');
    await dialog.getByRole('button', { name: 'Confirm booking', exact: true }).click();
    await expect(page.getByRole('dialog', { name: 'Your ticket', exact: true })).toBeVisible();
    await reviewAtEverySize(page, 'Ticket dialog');
    await dialog.getByRole('button', { name: 'Done', exact: true }).click();
    await followNavigation(page, 'My Bookings');

    const record = page.getByRole('article', { name: longEvent.name, exact: true });
    await expect(record).toContainText('Confirmed');
    await reviewAtEverySize(page, 'My Bookings');
    await record.getByRole('button', { name: 'Cancel booking', exact: true }).click();
    await expect(dialog).toBeVisible();
    await reviewAtEverySize(page, 'Cancellation dialog');
    await dialog.getByRole('button', { name: 'Confirm cancellation', exact: true }).click();
    await expect(record).toContainText('Cancelled');
    await record.getByRole('button', { name: 'View ticket', exact: true }).click();
    await reviewAtEverySize(page, 'Cancelled ticket');
    await dialog.getByRole('button', { name: 'Done', exact: true }).click();

    await page.goto('/events/not-a-record');
    await expect(page.getByRole('heading', { name: 'Event unavailable', exact: true })).toBeVisible();
    await reviewAtEverySize(page, 'Unavailable event');
    await page.goto('/missing');
    await expect(page.getByRole('heading', { name: 'Page not found', exact: true })).toBeVisible();
    await reviewAtEverySize(page, 'Page not found');
    await page.goto('/admin');
    await expect(page.getByRole('heading', { name: 'Access denied', exact: true })).toBeVisible();
    await reviewAtEverySize(page, 'Access denied');
    await followNavigation(page, 'My Bookings');

    await page.getByRole('button', { name: 'Sign out', exact: true }).click();
    await expect(page).toHaveURL(/\/login$/);
    await loginThroughUi(page, admin, '/bookings');
    await followNavigation(page, 'Admin');
    const adminRow = page.getByRole('row', { name: longEvent.name, exact: true });
    await expect(adminRow).toBeVisible();
    await reviewAtEverySize(page, 'Admin');

    await page.getByRole('button', { name: 'Create event', exact: true }).click();
    await expect(dialog).toBeVisible();
    await reviewAtEverySize(page, 'Create event');
    await dialog.getByRole('button', { name: 'Close dialog', exact: true }).click();

    for (const action of ['Edit', 'Add seats', 'Delete']) {
      await adminRow.getByRole('button', { name: action, exact: true }).click();
      await expect(dialog).toBeVisible();
      await reviewAtEverySize(page, action + ' event dialog');
      await dialog.getByRole('button', { name: 'Close dialog', exact: true }).click();
    }

    const deleted = await api.delete('/api/events/' + id, { headers });
    expect(deleted.status()).toBe(204);
  });
});
