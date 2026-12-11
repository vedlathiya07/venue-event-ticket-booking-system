# TDD Evidence Log (`docs/tdd-evidence.md`)

This log records genuine Red-Green-Refactor cycles executed during development, including actual test commands, observed failures in RED, passing results in GREEN, and commit hashes.

---

## Milestone 2 — Authentication & Authorization

### Cycle A — Successful User Registration (`REQ-AUTH-01`)
- **RED:** `tests/auth/register.integration.test.ts` — `npm run test:api` failed with `expected 404 to be 201` (commit `09d386a`).
- **GREEN:** Implemented `AuthRepository`, `AuthService` (bcrypt cost 10, `USER` role), `AuthController`, `auth.routes.ts`, and wired `/api/auth` in `app.ts`. `npm run test:api` passed (2/2) (commit `e23abde`).

### Cycle B — Registration Input Validation (`REQ-AUTH-02`)
- **RED:** `tests/auth/register.integration.test.ts` — `npm run test:api` failed with `500` on missing fields and `201` on invalid email (commit `a45ecbd`).
- **GREEN:** Added `parseWithSchema` and `registerSchema` using Zod. `npm run test:api` passed (5/5) (commit `c01dae0`).

### Cycle C — Normalized Email Uniqueness (`REQ-AUTH-02`)
- **RED:** `tests/auth/register.integration.test.ts` — `npm run test:api` failed with `500` on duplicate email and `[201, 500]` on concurrent registrations (commit `cb31de0`).
- **GREEN:** Handled `SQLITE_CONSTRAINT_UNIQUE` in `AuthRepository.createUser` returning `409 EMAIL_ALREADY_EXISTS`. `npm run test:api` passed (7/7) (commit `64de5fd`).

### Cycle D — Password Security (`REQ-AUTH-01`, `REQ-AUTH-03`)
- **RED:** `tests/auth/password.unit.test.ts` — `npm run test:api` failed with missing `auth.password.js` module (commit `58b7649`).
- **GREEN:** Extracted `hashPassword` / `verifyPassword` using `bcryptjs` (cost 10) and wired into `AuthService`. `npm run test:api` passed (9/9) (commit `5317193`).

### Cycle E — Successful Login (`REQ-AUTH-03`)
- **RED:** `tests/auth/login.integration.test.ts` — `npm run test:api` failed with `expected 404 to be 200` (commit `8608f63`).
- **GREEN:** Added `loginSchema`, `AuthService.login` (with dummy bcrypt comparison to reduce timing differences), `AuthController.login`, and `POST /api/auth/login`. `npm run test:api` passed (10/10) (commit `ff95b48`).

### Cycle F — Invalid Login & Auth Rate Limiting (`REQ-AUTH-03`)
- **RED:** `tests/auth/login.integration.test.ts` — `npm run test:api` failed with `expected 401 to be 429` on rate-limit test (commit `2ebf932`).
- **GREEN:** Added scoped `express-rate-limit` on `/api/auth/register` and `/api/auth/login` (configurable via `authRateLimitMax`, disabled by default in `NODE_ENV=test` for deterministic tests). `npm run test:api` passed (13/13) (commit `9aac4f5`).

### Cycle G — Authentication Middleware, Dual Transport & CSRF (`REQ-AUTH-04`)
- **RED:** `tests/auth/middleware.integration.test.ts` — `npm run test:api` failed with 404 across all 4 tests (commit `dfb4597`).
- **GREEN:** Implemented `createAuthenticateMiddleware` (Bearer + HttpOnly cookie, conflicting credential rejection, DB user lookup, CSRF Origin verification), `GET /api/auth/me`, and `POST /api/auth/logout`. `npm run test:api` passed (17/17) (commit `69a94f0`).

### Cycle H — Administrator Authorization & Privilege Escalation (`REQ-AUTH-05`, `REQ-AUTH-02`)
- **RED:** `tests/auth/rbac.integration.test.ts` — `npm run test:api` failed with missing `requireRole.js` (commit `0fcf996`).
- **GREEN:** Implemented `requireRole` middleware checking DB-resolved `req.user.role`. `npm run test:api` passed (19/19) (commit `f941bc7`).

### Cycle I — Session Restoration & Logout (`REQ-AUTH-06`)
- **VERIFICATION:** `tests/auth/session.integration.test.ts` — verified cookie-jar session restoration via `GET /api/auth/me` and cookie clearing via `POST /api/auth/logout` (`npm run test:api`, 20/20 passed) (commit `e53cf03`).

### Auth Hardening — Bcrypt 72-Byte Limit
- **RED:** `tests/auth/register.integration.test.ts` — `npm run test:api` failed with `expected 201 to be 400` for >72 UTF-8 byte passwords (commit `0e6ebce`).
- **GREEN:** Added UTF-8 byte length check (`<= 72`) in `registerSchema`, pinned `HS256` in `auth.tokens.ts`, returned `token` for Bearer clients. `npm run test:api` passed (21/21) (commit `41657c0`).

---

## Milestone 3 — Event Management & Search

### Cycle A — Administrator Event Creation (`REQ-EVT-01`)
- **RED:** `tests/events/create.integration.test.ts` — `npm run test:api` failed with `expected 404 to be 201` (commit `8e8b2d4`).
- **GREEN:** Implemented `EventsRepository`, `EventsService`, `EventsController`, `events.routes.ts`, and wired `/api/events` in `app.ts`. `npm run test:api` passed (22/22) (commit `79eae0b`).

### Cycles B–C — Event Authorization, Input Validation & Normalization (`REQ-AUTH-04`, `REQ-AUTH-05`, `REQ-EVT-01`)
- **RED:** `tests/events/create.integration.test.ts` — `npm run test:api` failed with `500` on invalid payloads and unnormalized `eventCode`/`category`/`eventDate` (commit `7c12b67`).
- **GREEN:** Added `createEventSchema` with Zod validation, safe integer bounds, canonical uppercase `eventCode`/`category`, and UTC ISO normalization. `npm run test:api` passed (25/25) (commit `9dc9306`).

### Cycle D — Unique Event Codes (`REQ-EVT-02`)
- **RED:** `tests/events/create.integration.test.ts` — `npm run test:api` failed with `500` on duplicate/concurrent event codes (commit `c96909a`).
- **GREEN:** Mapped `SQLITE_CONSTRAINT_UNIQUE` in `EventsRepository.createEvent` to `409 EVENT_CODE_ALREADY_EXISTS` via shared `isSqliteUniqueConstraintError`. `npm run test:api` passed (27/27) (commit `e2b0144`).

### Cycle E — Upcoming-Event Listing (`REQ-EVT-03`)
- **RED:** `tests/events/list-search.integration.test.ts` — `npm run test:api` failed with `expected 404 to be 200` (commit `34ed425`).
- **GREEN:** Implemented `EventsRepository.listUpcoming`, `EventsService.listUpcomingEvents`, and `GET /api/events` filtering `deleted_at IS NULL AND event_date > now` sorted chronologically. `npm run test:api` passed (29/29) (commit `65b5d08`).

### Cycle F — Event Search & Filtering (`REQ-EVT-04`)
- **RED:** `tests/events/list-search.integration.test.ts` — `npm run test:api` failed with `404` on `/api/events/search` (commit `0a11e3a`).
- **GREEN:** Implemented `searchEventsSchema` (range validation, type coercion), `escapeLikePattern` (`%`, `_`, `\`), parameterized `EventsRepository.searchUpcoming`, and `GET /api/events/search`. `npm run test:api` passed (31/31) (commit `819312d`).

### Cycle G — Event Updates (`REQ-EVT-05`)
- **RED:** `tests/events/manage.integration.test.ts` — `npm run test:api` failed with `expected 404 to be 403` on `PUT /api/events/:id` (commit `1fbbd08`).
- **GREEN:** Implemented `updateEventSchema` (omitting `availableSeats`), `EventsRepository.updateEvent`, and `PUT /api/events/:id`. `npm run test:api` passed (32/32) (commit `c407a6c`).

### Cycle H — Safe Event Deletion (`REQ-EVT-06`)
- **RED:** `tests/events/manage.integration.test.ts` — `npm run test:api` failed with `404` on `DELETE /api/events/:id` (commit `07ff7f8`).
- **GREEN:** Implemented transactional `EventsRepository.softDeleteEvent` (`BEGIN IMMEDIATE` checking `CONFIRMED` future bookings before setting `deleted_at`) and `DELETE /api/events/:id`. `npm run test:api` passed (34/34) (commit `e403a52`).

### Cycle I — Atomic Seat Additions (`REQ-EVT-07`)
- **RED:** `tests/events/manage.integration.test.ts` — `npm run test:api` failed with `expected 404 to be 403` on `POST /api/events/:id/add-seats` (commit `a3bbcde`).
- **GREEN:** Implemented `addSeatsSchema`, `EventsRepository.addSeats` (`BEGIN IMMEDIATE` with `EVENT_ALREADY_STARTED` and safe-integer overflow guards), and `POST /api/events/:id/add-seats`. `npm run test:api` passed (35/35) (commit `2ec934a`).

---

## Milestone 4 — Ticket Booking & Concurrency

### Cycle A — Successful Ticket Reservation (`REQ-BKG-01`)
- **RED:** `tests/bookings/book.integration.test.ts` — `npm run test:api` failed with `expected 404 to be 201` (commit `5b0fce7`).
- **GREEN:** Implemented `bookings` module (`bookings.schema.ts`, `bookings.repository.ts` using `BEGIN IMMEDIATE` + conditional `UPDATE`, `bookings.service.ts`, `bookings.controller.ts`, `bookings.routes.ts`) and wired in `app.ts`. `npm run test:api` passed (36/36) (commit `0aefb05`).

### Cycles B–F — Validation, Eligibility, Availability, Pricing & Ownership (`REQ-BKG-01`, `REQ-BKG-02`, `REQ-BKG-03`)
- **VERIFICATION:** `tests/bookings/book.integration.test.ts` — added comprehensive behavioral tests for ticket quantity validation, past/started/deleted event rejection, exact seat depletion & restocking, server-side paise calculation & overflow guard, historical price preservation, and JWT-derived ownership (`npm run test:api`, 41/41 passed) (commit `1715add`).

### Cycles G–I — Transaction Rollback, Worker-Thread Concurrency & Admin Contention (`REQ-BKG-03`, `REQ-BKG-04`)
- **VERIFICATION:** `tests/bookings/rollback.integration.test.ts` verified full rollback via `BEFORE INSERT` abort trigger; `tests/bookings/concurrency.integration.test.ts` + `bookingWorker.ts` verified 4 simultaneous worker-thread contention scenarios (`Atomics` barrier, independent SQLite connections) and concurrent `add-seats` / `softDeleteEvent` serialization (`npm run test:api`, 47/47 passed) (commit `880a95b`).

### Cycle J — User-Scoped Booking History (`REQ-BKG-05`)
- **RED:** `tests/bookings/my-bookings.integration.test.ts` — `npm run test:api` failed with `404` on `GET /api/bookings/me` (commit `a6b6943`).
- **GREEN:** Implemented `BookingsRepository.listByUser` (single `INNER JOIN` query, newest first), `BookingsService.listUserBookings`, `BookingsController.listMine`, and `GET /api/bookings/me`. `npm run test:api` passed (49/49) (commit `c8c2393`).

---

## Milestone 5 — Cancellation & Inventory Restoration

### Cycle A — Successful Cancellation (`REQ-CAN-01`)
- **RED:** `tests/bookings/cancel.integration.test.ts` — `npm run test:api` failed with `expected 404 to be 200` (commit `ec92749`).
- **GREEN:** Implemented `BookingsRepository.cancelBookingAtomic` (`BEGIN IMMEDIATE` transaction checking ownership, `CONFIRMED` status, `event_date > now` inside the lock, conditional booking update, and exact seat restoration), `BookingsController.cancel`, `POST /api/bookings/:id/cancel`, and `canCancel` on `GET /api/bookings/me`. `npm run test:api` passed (50/50) (commit `f8729f3`).

### Cycles B–E — Ownership, Status, Time Boundaries & Historical Integrity (`REQ-CAN-01`, `REQ-CAN-02`, `REQ-CAN-03`)
- **RED:** `tests/bookings/cancel.integration.test.ts` — `npm run test:api` failed on error code mismatch (`FORBIDDEN` vs `BOOKING_CANCELLATION_FORBIDDEN`) (commit `6e6580b`).
- **GREEN:** Returned `403 BOOKING_CANCELLATION_FORBIDDEN` for non-owners (including admins), verified `404`, `409 BOOKING_ALREADY_CANCELLED`, `eventDate > now` boundaries (1ms before, exact start, after start, rescheduled), and immutable historical prices. `npm run test:api` passed (52/52) (commit `dedf40e`).

### Cycles F–H — Cancellation Rollback & Worker-Thread Concurrency (`REQ-CAN-02`)
- **VERIFICATION:** `tests/bookings/rollback.integration.test.ts` verified full rollback via `BEFORE UPDATE ON events` abort trigger; `tests/bookings/cancel-concurrency.integration.test.ts` verified simultaneous same-booking cancellation (restores at most once), distinct-booking cancellations, and mixed cancel/book/add-seats/soft-delete serialization (`npm run test:api`, 57/57 passed) (commit `33d685d`).

### Cycle I — Capacity-Preserving `add-seats` Overflow Guard (`REQ-CAN-02`)
- **RED:** `tests/events/manage.integration.test.ts` — `npm run test:api` failed with `expected 200 to be 400` when `add-seats` pushed `availableSeats + confirmedBookedSeats > Number.MAX_SAFE_INTEGER` (commit `5cd495b`).
- **GREEN:** Updated `EventsRepository.addSeats` to check `available_seats + seats + confirmedSeats` within `BEGIN IMMEDIATE`, returning `400 INVENTORY_OUT_OF_RANGE`.

### Cycle J — `GET /api/bookings/me` `canCancel` Flag (`REQ-CAN-03`)
- **VERIFICATION:** `tests/bookings/my-bookings.integration.test.ts` verified `canCancel: false` for cancelled and past bookings (`npm run test:api`, 58/58 passed) (commit `1c5a8cd`).

---

## Milestone 6 — Frontend Implementation

### Slice A — Design System, Utilities, API Client & Dialog (`REQ-FE-06`)
- **RED:** `apps/web/tests/lib.test.ts` & `apps/web/tests/ui.test.tsx` — `npm run test:web` failed due to missing modules (commit `ab34d69`).
- **GREEN:** Implemented design tokens in `styles/index.css`, `currency.ts`, `datetime.ts`, `api/client.ts`, `queryClient.ts`, and accessible `ui/` primitives (`Button`, `Input`, `Select`, `Badge`, `Alert`, `Dialog`, `Skeleton`). `npm run test:web` passed (7/7) (commit `ed26b21`).

### Slice B — Authentication, Session Restoration & Route Guards (`REQ-FE-01`)
- **RED:** `apps/web/tests/auth.test.tsx` — `npm run test:web` failed due to missing `AppRoutes` (commit `7052c24`).
- **GREEN:** Implemented `authApi.ts`, `useSession.ts`, `AppShell.tsx`, `AuthLayout.tsx`, `LoginPage.tsx`, `RegisterPage.tsx`, `RouteGuards.tsx`, and `AppRoutes.tsx`. `npm run test:web` passed (12/12) (commit `1807540`).

### Slice C — Event Discovery & Search (`REQ-FE-02`)
- **RED:** `apps/web/tests/events.test.tsx` — `npm run test:web` failed on placeholder `EventsPage` (commit `95e9abf`).
- **GREEN:** Implemented `eventsApi.ts`, `categoryVisuals.tsx`, `EventCard.tsx`, and `EventsPage.tsx` with debounced search, URL query sync, sold-out/started disable states, and loading/empty/error states. `npm run test:web` passed (14/14) (commit `7a6220d`).

### Slice D — Booking Dialog & Confirmation (`REQ-FE-03`)
- **RED:** `apps/web/tests/booking.test.tsx` — `npm run test:web` failed with `Unable to find role="dialog"` (commit `c3eb289`).
- **GREEN:** Implemented `bookingsApi.ts` and `BookingDialog.tsx` with quantity stepper, live estimate, reservation notice, confirmation reference view, and conflict/network handling. `npm run test:web` passed (16/16) (commit `531418f`).

### Slice E — My Bookings & Cancellation (`REQ-FE-04`)
- **RED:** `apps/web/tests/myBookings.test.tsx` — `npm run test:web` failed on placeholder `/my-bookings` (commit `efa0ea7`).
- **GREEN:** Implemented `CancelBookingDialog.tsx` and `MyBookingsPage.tsx` with status tabs, historical totals, `canCancel` enforcement, live clock refresh, and empty state. `npm run test:web` passed (18/18) (commit `0ace8cd`).

### Slice F — Administrator Event Management (`REQ-FE-05`)
- **RED:** `apps/web/tests/admin.test.tsx` — `npm run test:web` failed on placeholder `/admin/events` and missing `/admin/events/new` (commit `69698d0`).
- **GREEN:** Implemented `adminApi.ts`, `AdminEventsPage.tsx`, `AdminEventFormPage.tsx`, `AddSeatsDialog.tsx`, `DeleteEventDialog.tsx`, lazy-loaded admin routes, and fixed `Dialog.tsx` `onClose` ref to prevent focus theft on re-render. `npm run test:web` passed (20/20) (commit `ea33514`).

### Slice G — Playwright End-to-End Verification & Visual Polish (`REQ-FE-06`)
- **VERIFICATION:** `e2e/venue.spec.ts` + `e2e/startApi.ts` verified full register/discover/book/cancel/restore, admin CRUD + add-seats + delete, RBAC guard, sold-out guard, logout cache isolation, and mobile `375px` layout (`npm run test:e2e`, 3/3 passed). Visual screenshot inspection identified button wrapping in admin table, fixed via `whitespace-nowrap` in `Button.tsx` (commit `6922249`).

---

## Milestone 7 — UI/UX Refinement, Accessibility & QA

### `AUD-02` — URL Query Parameter Sanitization (`REQ-FE-02`)
- **RED:** `apps/web/tests/events.test.tsx` — `npm run test:web` failed when `/events?category=INVALID_CAT&minPrice=abc` sent `INVALID_CAT` to `/api/events/search` (commit `44f1da5`).
- **GREEN:** Added `parseCategoryParam` and `parsePriceParam` in `EventsPage.tsx`, collapsible mobile filters (`AUD-01`), `aria-live="polite"` regions (`AUD-03`), `AdminEventFormPage` loading skeleton, and distinct category SVG motifs in `categoryVisuals.tsx` (`AUD-05`). `npm run test:web` passed (21/21) (commit `bd0cdc0`).

### `AUD-06` — Frontend Behavioral & Branch Coverage Expansion
- **VERIFICATION:** Expanded `auth.test.tsx`, `events.test.tsx`, `booking.test.tsx`, `myBookings.test.tsx`, and `admin.test.tsx` to cover mobile nav toggle, booking network ambiguity, cancellation 409 conflict, edit-event round-trip, and registration byte-limit validation. `npm run test:coverage --workspace=apps/web` passed (8 test files, 27/27 tests, `93.71%` line coverage) (commit `8cedb17`).

### `AUD-04` & `AUD-07` — Automated WCAG AA Accessibility, 9-Viewport Matrix & E2E Expansion
- **DISCOVERY (RED via axe-core):** `@axe-core/playwright` scan in `e2e/venue.spec.ts` flagged `color-contrast` violation on `text-white/60` (`4.32:1` < `4.5:1`) in `apps/web/src/features/auth/AuthLayout.tsx`.
- **GREEN:** Updated `AuthLayout.tsx` footer text to `text-white/80`, expanded `e2e/venue.spec.ts` with 9-viewport responsive overflow matrix (`320×568` to `1920×1080`), WCAG AA scans across 8 screens/dialogs, account-switching isolation, direct edit-route reload, and active-booking delete conflict, and regenerated 15 screenshots in `docs/screenshots/`. `npm run test:e2e` passed (3/3).

---

## Milestone 7 Redesign — TDD & Verification Log

### `CustomSelect` WAI-ARIA Combobox (`Select.tsx`)
- **RED:** `apps/web/tests/ui.test.tsx` — `npm run test:web -- tests/ui.test.tsx` failed because `CustomSelect` was not exported (commit `0de4fac`).
- **GREEN:** Implemented WAI-ARIA `CustomSelect` with keyboard navigation (`ArrowDown`/`ArrowUp`/`Home`/`End`/`Enter`/`Space`/`Escape`/type-ahead) and focus restoration; `tests/ui.test.tsx` passed (2/2) (commit `8e81fa2`).

### Profile Account Menu & Active Underline (`AppShell.tsx`)
- **RED:** `apps/web/tests/auth.test.tsx` — `npm run test:web` failed on missing `Account menu` button (commit `6663fc6`).
- **GREEN:** Implemented circular initials avatar popover (`role="menu"`), Escape/outside-click dismissal, and animated primary-green underline; `tests/auth.test.tsx` passed (7/7) (commit `168acee`).

### Event Details Backend (`GET /api/events/:id`) & Frontend (`/events/:id`)
- **Backend RED:** `apps/api/tests/events/details.integration.test.ts` — `npm run test:api -- tests/events/details.integration.test.ts` failed with 404 on active event (commit `594a78e`).
- **Backend GREEN:** Added `getById` to `events.repository.ts`, `events.service.ts`, `events.controller.ts`, and `router.get('/:id', ...)` after `/search` in `events.routes.ts`; passed (2/2) (commit `a675e9f`).
- **Frontend RED:** `apps/web/tests/eventDetails.test.tsx` — `npm run test:web -- tests/eventDetails.test.tsx` failed on `Page not found` for `/events/evt-001` (commit `91d6b8e`).
- **Frontend GREEN:** Implemented `fetchEventById`, `EventDetailsPage.tsx`, and `/events/:id` route; passed (2/2) (commit `65f654e`).

### Accessibility & Responsive Verification (`@axe-core/playwright` + 9 Viewports)
- `@axe-core/playwright` caught `label-content-name-mismatch` on `AppShell.tsx` avatar button (fixed via `aria-label="${initials} account menu"`) and `definition-list`/`dlitem` on `EventDetailsPage.tsx` `<dl>` (fixed by removing nested `<div>`).

