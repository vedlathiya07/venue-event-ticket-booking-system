# UI/UX, Accessibility & Responsive Audit (`docs/ui-ux-audit.md`)

**Baseline:** Milestone 6 (`6922249`) — 58 API tests, 20 Web tests, 3 Playwright E2E tests, screenshots in `docs/screenshots/`.

---

## Findings

| ID | Severity | Screen / Component | Finding | Proposed Improvement | Verification |
|---|---|---|---|---|---|
| `AUD-01` | **P1** | `EventsPage` (`events-mobile.png`) | On `375px` mobile, all 3 primary filter inputs (`Search by event name`, `Venue`, `Category`) plus the `Date & price` button stack vertically, pushing the first event card near the bottom of the `812px` fold. | Keep `Search by event name` prominent on mobile and collapse `Venue`, `Category`, `Date`, and `Price` under an expandable `Filters` toggle on `< sm` screens with an active-filter count badge, while keeping the 4-column bar visible on desktop (`sm+`). | `events.test.tsx`, `e2e/venue.spec.ts` (`320px`, `375px`) |
| `AUD-02` | **P1** | `EventsPage` (URL params) | Invalid `category` or negative/non-numeric `minPrice`/`maxPrice` in URL query parameters could either be sent to `/api/events/search` (triggering `400`) or silently ignored without clear UI feedback. | Sanitize initial URL query parameters (`category` checked against `EVENT_CATEGORIES`, invalid numeric price params ignored) so malformed URLs never crash or stick in an error state. | `events.test.tsx` |
| `AUD-03` | **P1** | `CancelBookingDialog` & `BookingDialog` | Dynamic live totals and inventory previews lack `aria-live="polite"` announcements, and `AdminEventFormPage` loading state renders an unstyled `<p>` instead of a skeleton matching the form layout. | Add `aria-live="polite"` to live price/inventory summaries and replace plain loading text in `AdminEventFormPage` with `Skeleton` placeholders. | `booking.test.tsx`, `admin.test.tsx` |
| `AUD-04` | **P1** | Multi-viewport & WCAG AA | Milestone 6 verified `1280×800` and `375×812` only; `320px`–`1920px` matrix, `200%` zoom, keyboard-only navigation, and automated `axe-core` WCAG AA scans were not yet executed. | Add `@axe-core/playwright` WCAG AA scans on Login, Register, Events, Booking Dialog, My Bookings, and Admin Events, plus a 9-viewport responsive overflow matrix (`320px` to `1920px`) and `200%` zoom check. | `e2e/venue.spec.ts` |
| `AUD-05` | **P2** | `categoryVisuals.tsx` (`events-desktop.png`) | All 6 event categories render the exact same geometric SVG path (two concentric circles + arc), making the card headers look repetitive. | Give each of the 6 categories (`CONCERT`, `CONFERENCE`, `SPORTS`, `THEATRE`, `WORKSHOP`, `FESTIVAL`) a distinct, restrained architectural/botanical SVG line motif. | Visual screenshot inspection |
| `AUD-06` | **P2** | Frontend Test Coverage | Web coverage is `88.01%` lines / `71.49%` branches / `68.11%` functions, with uncovered branches in `RouteGuards.tsx`, `AppShell.tsx` (mobile menu), `RegisterPage.tsx`, `AdminEventFormPage.tsx` (edit mode), and `CancelBookingDialog.tsx` (conflict/error). | Add behavioral tests for mobile nav toggle, edit-event round-trip, cancellation 409 conflict, booking network ambiguity, and invalid URL search params. | `npm run test:coverage --workspace=apps/web` |
| `AUD-07` | **P1** | `AuthLayout.tsx` | Automated `@axe-core/playwright` WCAG 2.0/2.1 AA scan detected `color-contrast` violation on `text-white/60` (`4.32:1` < `4.5:1`) over `#205344` in the auth brand panel footer. | Increase footer text opacity to `text-white/80` so contrast exceeds WCAG AA `4.5:1`. | `e2e/venue.spec.ts` (`@axe-core/playwright`) |

---

## Resolution Status

- `AUD-01`, `AUD-02`, `AUD-03`, `AUD-05`: Implemented in `bd0cdc0`.
- `AUD-06`: Resolved in `8cedb17` (frontend test suite expanded from 20 to 27 tests, `93.71%` line coverage).
- `AUD-04`, `AUD-07`: Resolved via `@axe-core/playwright` WCAG 2.0/2.1 AA scans across 8 screens/dialogs, 9-viewport responsive matrix (`320×568` to `1920×1080`), `AuthLayout.tsx` contrast fix (`text-white/80`), and regenerated screenshots in `docs/screenshots/`.

---

## Milestone 7 Redesign Audit & Resolutions

| ID | Severity | Screen / Component | Finding | Resolution | Verification |
|---|---|---|---|---|---|
| `RED-01` | **P1** | Brand & Auth (`AuthLayout.tsx`) | Generic ticket icon and plain green auth panel lacked visual identity. | Designed original geometric Venue `V` logo (`VenueLogo.tsx`, `favicon.svg`, `public/brand/*.svg`) and photo-led split-screen `AuthLayout` with `auth-hero.jpg`. | `login-desktop.png`, `register-desktop.png` |
| `RED-02` | **P1** | Navigation (`AppShell.tsx`) | Active pill + permanently visible name/email cluttered header. | Replaced with animated primary-green underline (`aria-current="page"`) and circular initials profile avatar popover (`role="menu"`). `@axe-core/playwright` caught `label-content-name-mismatch` on initials button, resolved via `aria-label="${initials} account menu"`. | `auth.test.tsx`, `e2e/venue.spec.ts` |
| `RED-03` | **P1** | Native Controls (`Select.tsx`, `EventsPage.tsx`, `AdminEventFormPage.tsx`) | Browser-default `<select>` and `datetime-local` popups clashed with Venue theme and required minute precision for discovery. | Built WAI-ARIA `CustomSelect` combobox, `DateRangePicker` (inclusive local-day UTC boundaries), and `DateTimePicker` using `react-day-picker` v9. | `ui.test.tsx`, `lib.test.ts`, `admin.test.tsx` |
| `RED-04` | **P1** | Event Discovery & Details (`EventCard.tsx`, `EventDetailsPage.tsx`) | Pastel SVG cards lacked real event imagery and clicking a card had no dedicated details route. | Added local 16:9 category photography, hover zoom, independent card `<Link>` to `/events/:id`, and backend `GET /api/events/:id`. `@axe-core/playwright` caught nested `<div>` inside `<dl>` on `EventDetailsPage.tsx`, resolved to valid `<dl>` > `<div>` > `<dt>`/`<dd>`. | `details.integration.test.ts`, `eventDetails.test.tsx`, `e2e/venue.spec.ts` |
| `RED-05` | **P2** | Admin Workspace (`AdminEventsPage.tsx`) & Seed Data (`seed.ts`) | Prominent red Delete button on every row; seed times were `19:00 UTC` (`00:30 AM IST`). | Added thumbnails, category filter, `Edit` + contextual `...` menu (`Add seats`, subtle red `Delete event`), and IST-aligned seed times/INR prices. | `admin.test.tsx`, `admin-events.png`, `admin-action-menu.png` |
