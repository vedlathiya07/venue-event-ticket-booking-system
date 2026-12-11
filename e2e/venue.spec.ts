import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

async function assertNoHorizontalOverflow(page: Page) {
  const hasOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );
  expect(hasOverflow).toBe(false);
}

async function assertNoWcagViolations(page: Page, contextLabel: string) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  expect(results.violations, `WCAG violations on ${contextLabel}`).toEqual([]);
}

const VIEWPORT_MATRIX = [
  { name: '320x568', width: 320, height: 568 },
  { name: '375x812', width: 375, height: 812 },
  { name: '390x844', width: 390, height: 844 },
  { name: '430x932', width: 430, height: 932 },
  { name: '768x1024', width: 768, height: 1024 },
  { name: '1024x768', width: 1024, height: 768 },
  { name: '1280x800', width: 1280, height: 800 },
  { name: '1440x900', width: 1440, height: 900 },
  { name: '1920x1080', width: 1920, height: 1080 },
];

test.describe('Venue End-to-End, Accessibility & Responsive Suite', () => {
  test('1. User auth, discovery filters, event details, booking, cancellation, a11y, and account isolation', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    const consoleErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('console', (msg) => {
      if (
        msg.type() === 'error' &&
        !msg.text().includes('401 (Unauthorized)') &&
        !msg.text().includes('403 (Forbidden)') &&
        !msg.text().includes('404 (Not Found)') &&
        !msg.text().includes('409 (Conflict)')
      ) {
        consoleErrors.push(msg.text());
      }
    });

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/login');
    await expect(page.getByRole('heading', { name: /sign in to venue/i })).toBeVisible();
    await assertNoWcagViolations(page, 'Login');
    await page.screenshot({ path: 'docs/screenshots/login-desktop.png', fullPage: false });

    // Invalid login feedback
    await page.getByLabel(/email/i).fill('nobody@venue.dev');
    await page.getByLabel(/^password$/i).fill('WrongPass123!');
    await page.getByRole('button', { name: /^sign in$/i }).click();
    await expect(page.getByText('Invalid email or password')).toBeVisible();

    // Register
    await page.getByRole('link', { name: /create an account/i }).click();
    await expect(page.getByRole('heading', { name: /create your account/i })).toBeVisible();
    await expect(page.locator('main > div')).toHaveCSS('opacity', '1');
    await assertNoWcagViolations(page, 'Register');
    await page.screenshot({ path: 'docs/screenshots/register-desktop.png', fullPage: false });

    const email = `e2e-${Date.now()}@venue.dev`;
    await page.getByLabel(/full name/i).fill('E2E Traveller');
    await page.getByLabel(/email/i).fill(email);
    await page.getByLabel(/^password$/i).fill('Password123!');
    await page.getByLabel(/confirm password/i).fill('Password123!');
    await page.getByRole('button', { name: /create account/i }).click();

    await expect(page.getByRole('heading', { name: /good things happen live/i })).toBeVisible();
    await expect(page.getByText('Greenhouse Sessions: Indie Acoustic Night')).toBeVisible();
    await expect(page.locator('article').last()).toHaveCSS('opacity', '1');
    await assertNoWcagViolations(page, 'Events Discovery');
    await page.screenshot({ path: 'docs/screenshots/events-desktop.png', fullPage: false });

    // Custom Category Selector screenshot & filter + URL persistence on reload
    await page.getByLabel(/search by event name/i).fill('Acoustic');
    await page.getByRole('combobox', { name: /category/i }).click();
    await expect(page.getByRole('listbox')).toBeVisible();
    await page.screenshot({ path: 'docs/screenshots/category-selector.png', fullPage: false });
    await page.getByRole('option', { name: 'Concert' }).click();
    await expect(page.getByText(/showing 1 upcoming event/i)).toBeVisible();
    await page.reload();
    await expect(page.getByText(/showing 1 upcoming event/i)).toBeVisible();
    await page.getByRole('button', { name: /clear filters/i }).click();
    await expect(page.getByText(/showing 6 upcoming events/i)).toBeVisible();

    // Custom Date Range Picker screenshot & interaction
    await page.getByRole('button', { name: /date & price/i }).click();
    await page.getByRole('button', { name: /event dates/i }).click();
    await expect(page.getByRole('dialog', { name: /choose event date range/i })).toBeVisible();
    await page.screenshot({ path: 'docs/screenshots/date-range-picker.png', fullPage: false });
    await page.keyboard.press('Escape');

    // Sold-out protection
    const soldOutCard = page.locator('article', {
      hasText: 'Wheel-Thrown Stoneware Intensive',
    });
    await expect(soldOutCard.getByRole('button', { name: /sold out/i })).toBeDisabled();

    // Navigate to Event Details page + reload + book from Event Details
    const concertCard = page.locator('article', {
      hasText: 'Greenhouse Sessions: Indie Acoustic Night',
    });
    await expect(concertCard.getByText('120 seats available')).toBeVisible();
    await concertCard.getByRole('link').first().click();
    await expect(
      page.getByRole('heading', { name: /greenhouse sessions: indie acoustic night/i }),
    ).toBeVisible();
    await page.reload();
    await expect(
      page.getByRole('heading', { name: /greenhouse sessions: indie acoustic night/i }),
    ).toBeVisible();
    await assertNoWcagViolations(page, 'Event Details');
    await page.screenshot({ path: 'docs/screenshots/event-details-desktop.png', fullPage: false });

    // Book 2 tickets from Event Details
    await page.getByRole('button', { name: /book tickets/i }).click();
    await expect(page.getByRole('dialog', { name: /reserve tickets/i })).toBeVisible();
    await expect(page.getByRole('dialog', { name: /reserve tickets/i })).toHaveCSS('opacity', '1');
    await page.getByRole('button', { name: /increase tickets/i }).click();
    await expect(page.getByText('₹1,598.00')).toBeVisible();
    await assertNoWcagViolations(page, 'Booking Dialog');
    await page.screenshot({ path: 'docs/screenshots/booking-dialog.png' });

    await page.getByRole('button', { name: /confirm reservation/i }).click();
    await expect(page.getByRole('dialog', { name: /reservation confirmed/i })).toBeVisible();
    await page.screenshot({ path: 'docs/screenshots/booking-confirmation.png' });

    await page.getByRole('link', { name: /view my bookings/i }).click();
    await expect(page.getByRole('heading', { name: /my bookings/i })).toBeVisible();
    await expect(page.getByText('₹1,598.00')).toBeVisible();
    await expect(page.locator('main > div')).toHaveCSS('opacity', '1');
    await assertNoWcagViolations(page, 'My Bookings');
    await page.screenshot({ path: 'docs/screenshots/my-bookings.png', fullPage: false });

    // Cancel booking & verify restored inventory
    await page.getByRole('button', { name: /cancel booking/i }).first().click();
    await expect(page.getByRole('dialog', { name: /cancel reservation/i })).toBeVisible();
    await expect(page.getByRole('dialog', { name: /cancel reservation/i })).toHaveCSS('opacity', '1');
    await assertNoWcagViolations(page, 'Cancel Booking Dialog');
    await page.screenshot({ path: 'docs/screenshots/cancel-dialog.png' });

    await page.getByRole('button', { name: /confirm cancellation/i }).click();
    await expect(page.getByText(/booking cancelled/i)).toBeVisible();

    await page.getByRole('link', { name: /explore/i }).click();
    await expect(concertCard.getByText('120 seats available')).toBeVisible();

    // Normal user denied on /admin/events
    await page.goto('/admin/events');
    await expect(page.getByRole('heading', { name: /access denied/i })).toBeVisible();

    // Profile menu screenshot, logout & account switching isolation
    await page.getByRole('button', { name: /account menu/i }).click();
    await expect(page.getByRole('menu', { name: /account options/i })).toBeVisible();
    await page.screenshot({ path: 'docs/screenshots/profile-menu.png', fullPage: false });
    await page.getByRole('menuitem', { name: /sign out/i }).click();
    await expect(page.getByRole('heading', { name: /sign in to venue/i })).toBeVisible();

    await page.getByLabel(/email/i).fill('user@venue.dev');
    await page.getByLabel(/^password$/i).fill('User@1234');
    await page.getByRole('button', { name: /^sign in$/i }).click();
    await page.getByRole('link', { name: /my bookings/i }).click();
    await expect(page.getByText('Greenhouse Sessions: Indie Acoustic Night')).toBeVisible();
    await expect(page.locator('article')).toHaveCount(1);
    await expect(page.locator('article').first()).toContainText('Confirmed');

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test('2. Admin CRUD, direct edit refresh, add-seats, active-booking delete conflict, and a11y', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/login');
    await page.getByLabel(/email/i).fill('admin@venue.dev');
    await page.getByLabel(/^password$/i).fill('Admin@1234');
    await page.getByRole('button', { name: /^sign in$/i }).click();

    await page.getByRole('link', { name: /manage events/i }).click();
    await expect(page.getByRole('heading', { name: /manage events/i })).toBeVisible();
    await assertNoWcagViolations(page, 'Admin Events');
    await page.screenshot({ path: 'docs/screenshots/admin-events.png', fullPage: false });

    // Active-booking deletion protection via contextual action menu
    const seededRow = page.locator('tr', { hasText: 'CON-2026-INDIE' });
    await seededRow.getByRole('button', { name: /more actions/i }).click();
    await expect(page.getByRole('menu')).toBeVisible();
    await expect(page.getByRole('menu')).toHaveCSS('opacity', '1');
    await page.screenshot({ path: 'docs/screenshots/admin-action-menu.png', fullPage: false });
    await page.getByRole('menuitem', { name: /delete event/i }).click();
    await page.getByRole('button', { name: /confirm delete/i }).click();
    await expect(
      page.getByText(/cannot delete an upcoming event that has confirmed bookings/i),
    ).toBeVisible();
    await page.getByRole('button', { name: /^cancel$/i }).click();

    // Create event using Custom DateTimePicker
    await page.getByRole('link', { name: /create event/i }).click();
    await expect(page.getByRole('heading', { name: /create event/i })).toBeVisible();
    await assertNoWcagViolations(page, 'Admin Create Event');
    await page.getByLabel(/event code/i).fill('E2E-2027-01');
    await page.getByLabel(/event name/i).fill('E2E Chamber Recital');
    await page.getByLabel(/venue/i).fill('Conservatory Hall, Pune');
    await page.getByRole('button', { name: /date & time/i }).click();
    await page.getByRole('button', { name: /next month/i }).click();
    await page.getByRole('gridcell', { name: '15' }).click();
    await page.getByLabel(/ticket price/i).fill('750.00');
    await page.getByLabel(/available seats/i).fill('40');
    await page.screenshot({ path: 'docs/screenshots/admin-create-event.png', fullPage: false });
    await page.getByRole('button', { name: /^create event$/i }).click();

    await expect(page.getByText('E2E-2027-01').first()).toBeVisible();

    // Edit event + direct reload on edit route
    const row = page.locator('tr', { hasText: 'E2E-2027-01' });
    await row.getByRole('link', { name: /edit/i }).click();
    await expect(page.getByRole('heading', { name: /edit event/i })).toBeVisible();
    await page.reload();
    await expect(page.getByLabel(/event code/i)).toHaveValue('E2E-2027-01');
    await page.screenshot({ path: 'docs/screenshots/admin-edit-event.png', fullPage: false });
    await page.getByLabel(/event name/i).fill('E2E Chamber Recital Updated');
    await page.getByRole('button', { name: /save changes/i }).click();
    await expect(page.getByText('E2E Chamber Recital Updated').first()).toBeVisible();

    // Add seats via contextual action menu
    const updatedRow = page.locator('tr', { hasText: 'E2E-2027-01' });
    await updatedRow.getByRole('button', { name: /more actions/i }).click();
    await page.getByRole('menuitem', { name: /add seats/i }).click();
    await expect(page.getByRole('dialog', { name: /add seats/i })).toBeVisible();
    await page.screenshot({ path: 'docs/screenshots/admin-add-seats.png' });
    await page.getByRole('button', { name: /confirm seats/i }).click();
    await expect(page.getByText(/available inventory is now 50/i)).toBeVisible();

    // Mobile admin view screenshot
    await page.setViewportSize({ width: 375, height: 812 });
    await assertNoHorizontalOverflow(page);
    await page.screenshot({ path: 'docs/screenshots/admin-events-mobile.png', fullPage: false });

    // Delete eligible event on desktop
    await page.setViewportSize({ width: 1280, height: 800 });
    await updatedRow.getByRole('button', { name: /more actions/i }).click();
    await page.getByRole('menuitem', { name: /delete event/i }).click();
    await page.getByRole('button', { name: /confirm delete/i }).click();
    await expect(page.getByText(/deleted event/i)).toBeVisible();
  });

  test('3. Responsive 9-viewport matrix (320px-1920px), mobile filters, event details, and mobile booking', async ({
    page,
  }) => {
    await page.goto('/login');
    await page.getByLabel(/email/i).fill('user@venue.dev');
    await page.getByLabel(/^password$/i).fill('User@1234');
    await page.getByRole('button', { name: /^sign in$/i }).click();
    await expect(page.getByRole('heading', { name: /good things happen live/i })).toBeVisible();

    for (const vp of VIEWPORT_MATRIX) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await assertNoHorizontalOverflow(page);
    }

    // Mobile 375px screenshots: discovery, expanded filters, booking dialog, event details
    await page.setViewportSize({ width: 375, height: 812 });
    await page.screenshot({ path: 'docs/screenshots/events-mobile.png', fullPage: false });

    await page.getByRole('button', { name: /^filters/i }).click();
    await expect(page.getByLabel(/venue/i)).toBeVisible();
    await page.screenshot({ path: 'docs/screenshots/mobile-filters.png', fullPage: false });

    await page.locator('article', { hasText: 'Greenhouse Sessions' }).getByRole('button', { name: /^book$/i }).click();
    await expect(page.getByRole('dialog', { name: /reserve tickets/i })).toBeVisible();
    await page.screenshot({ path: 'docs/screenshots/booking-dialog-mobile.png', fullPage: false });
    await page.keyboard.press('Escape');

    await page.locator('article', { hasText: 'Greenhouse Sessions' }).getByRole('link').first().click();
    await expect(
      page.getByRole('heading', { name: /greenhouse sessions: indie acoustic night/i }),
    ).toBeVisible();
    await expect(page.locator('main > div')).toHaveCSS('opacity', '1');
    await assertNoHorizontalOverflow(page);
    await page.screenshot({ path: 'docs/screenshots/event-details-mobile.png', fullPage: false });
  });
});
