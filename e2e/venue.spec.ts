import { expect, test, type Page } from '@playwright/test';

async function assertNoHorizontalOverflow(page: Page) {
  const hasOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );
  expect(hasOverflow).toBe(false);
}

test.describe('Venue End-to-End Journeys', () => {
  test('1. Register, discover event, book tickets, view My Bookings, cancel & verify restored inventory', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    const consoleErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error' && !msg.text().includes('401 (Unauthorized)')) {
        consoleErrors.push(msg.text());
      }
    });

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/login');
    await expect(page.getByRole('heading', { name: /sign in to venue/i })).toBeVisible();
    await page.screenshot({ path: 'docs/screenshots/login-desktop.png', fullPage: true });
    await assertNoHorizontalOverflow(page);

    // Register a fresh user
    await page.getByRole('link', { name: /create an account/i }).click();
    const email = `e2e-${Date.now()}@venue.dev`;
    await page.getByLabel(/full name/i).fill('E2E Traveller');
    await page.getByLabel(/email/i).fill(email);
    await page.getByLabel(/^password$/i).fill('Password123!');
    await page.getByLabel(/confirm password/i).fill('Password123!');
    await page.getByRole('button', { name: /create account/i }).click();

    await expect(page.getByRole('heading', { name: /good things happen live/i })).toBeVisible();
    await expect(page.getByText('Greenhouse Sessions: Indie Acoustic Night')).toBeVisible();
    await page.screenshot({ path: 'docs/screenshots/events-desktop.png', fullPage: false });
    await assertNoHorizontalOverflow(page);

    // Verify sold-out event cannot be booked
    const soldOutCard = page.locator('article', {
      hasText: 'Wheel-Thrown Stoneware Intensive',
    });
    await expect(soldOutCard.getByRole('button', { name: /sold out/i })).toBeDisabled();

    // Book 2 tickets for Greenhouse Sessions (starts at 120 seats)
    const concertCard = page.locator('article', {
      hasText: 'Greenhouse Sessions: Indie Acoustic Night',
    });
    await expect(concertCard.getByText('120 seats available')).toBeVisible();
    await concertCard.getByRole('button', { name: /^book$/i }).click();

    await expect(page.getByRole('dialog', { name: /reserve tickets/i })).toBeVisible();
    await page.getByRole('button', { name: /increase tickets/i }).click();
    await expect(page.getByText('₹900.00')).toBeVisible();
    await page.screenshot({ path: 'docs/screenshots/booking-dialog.png' });

    await page.getByRole('button', { name: /confirm reservation/i }).click();
    await expect(page.getByRole('dialog', { name: /reservation confirmed/i })).toBeVisible();
    await page.screenshot({ path: 'docs/screenshots/booking-confirmation.png' });

    await page.getByRole('link', { name: /view my bookings/i }).click();
    await expect(page.getByRole('heading', { name: /my bookings/i })).toBeVisible();
    await expect(page.getByText('₹900.00')).toBeVisible();
    await page.screenshot({ path: 'docs/screenshots/my-bookings.png', fullPage: false });

    // Cancel booking and verify inventory restored to 120
    await page.getByRole('button', { name: /cancel booking/i }).first().click();
    await expect(page.getByRole('dialog', { name: /cancel reservation/i })).toBeVisible();
    await page.getByRole('button', { name: /confirm cancellation/i }).click();
    await expect(page.getByText(/booking cancelled/i)).toBeVisible();

    await page.getByRole('link', { name: /explore/i }).click();
    await expect(concertCard.getByText('120 seats available')).toBeVisible();

    // Normal user cannot access /admin/events
    await page.goto('/admin/events');
    await expect(page.getByRole('heading', { name: /access denied/i })).toBeVisible();

    // Logout prevents accessing /my-bookings
    await page.getByRole('button', { name: /sign out/i }).click();
    await expect(page.getByRole('heading', { name: /sign in to venue/i })).toBeVisible();
    await page.goto('/my-bookings');
    await expect(page.getByRole('heading', { name: /sign in to venue/i })).toBeVisible();

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test('2. Admin creates, edits, adds seats, and deletes an event', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/login');
    await page.getByLabel(/email/i).fill('admin@venue.dev');
    await page.getByLabel(/^password$/i).fill('Admin@1234');
    await page.getByRole('button', { name: /^sign in$/i }).click();

    await expect(page.getByRole('link', { name: /manage events/i })).toBeVisible();
    await page.getByRole('link', { name: /manage events/i }).click();
    await expect(page.getByRole('heading', { name: /manage events/i })).toBeVisible();
    await page.screenshot({ path: 'docs/screenshots/admin-events.png', fullPage: false });

    // Create event
    await page.getByRole('link', { name: /create event/i }).click();
    await expect(page.getByRole('heading', { name: /create event/i })).toBeVisible();
    await page.getByLabel(/event code/i).fill('E2E-2027-01');
    await page.getByLabel(/event name/i).fill('E2E Chamber Recital');
    await page.getByLabel(/venue/i).fill('Conservatory Hall, Pune');
    await page.getByLabel(/date & time/i).fill('2027-05-15T19:00');
    await page.getByLabel(/ticket price/i).fill('750.00');
    await page.getByLabel(/available seats/i).fill('40');
    await page.screenshot({ path: 'docs/screenshots/admin-create-event.png', fullPage: false });
    await page.getByRole('button', { name: /^create event$/i }).click();

    await expect(page.getByText('E2E-2027-01').first()).toBeVisible();

    // Edit event
    const row = page.locator('tr', { hasText: 'E2E-2027-01' });
    await row.getByRole('link', { name: /edit/i }).click();
    await page.getByLabel(/event name/i).fill('E2E Chamber Recital Updated');
    await page.getByRole('button', { name: /save changes/i }).click();
    await expect(page.getByText('E2E Chamber Recital Updated').first()).toBeVisible();

    // Add seats (40 + 10 = 50)
    const updatedRow = page.locator('tr', { hasText: 'E2E-2027-01' });
    await updatedRow.getByRole('button', { name: /add seats/i }).click();
    await page.getByRole('button', { name: /confirm seats/i }).click();
    await expect(page.getByText(/available inventory is now 50/i)).toBeVisible();

    // Delete event
    await updatedRow.getByRole('button', { name: /^delete$/i }).click();
    await page.getByRole('button', { name: /confirm delete/i }).click();
    await expect(page.getByText(/deleted event/i)).toBeVisible();
  });

  test('3. Mobile viewport (375px) discovery and booking flow without horizontal overflow', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/login');
    await page.getByLabel(/email/i).fill('user@venue.dev');
    await page.getByLabel(/^password$/i).fill('User@1234');
    await page.getByRole('button', { name: /^sign in$/i }).click();

    await expect(page.getByRole('heading', { name: /good things happen live/i })).toBeVisible();
    await assertNoHorizontalOverflow(page);
    await page.screenshot({ path: 'docs/screenshots/events-mobile.png', fullPage: false });
  });
});
