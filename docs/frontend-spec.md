# Venue Frontend Specification (`docs/frontend-spec.md`)

## 1. Routes & Access Control

| Route | Access | Component | Requirement |
|---|---|---|---|
| `/` | Any | Redirects to `/events` (auth) or `/login` (unauth) | `REQ-FE-01` |
| `/login` | Public (redirects to `/events` if auth) | `LoginPage` | `REQ-FE-01` |
| `/register` | Public (redirects to `/events` if auth) | `RegisterPage` | `REQ-FE-01` |
| `/events` | Authenticated (`USER`, `ADMIN`) | `EventsPage` | `REQ-FE-02`, `REQ-FE-03` |
| `/my-bookings` | Authenticated (`USER`, `ADMIN`) | `MyBookingsPage` | `REQ-FE-04` |
| `/admin/events` | Admin only (`ADMIN`) | `AdminEventsPage` | `REQ-FE-05` |
| `/admin/events/new` | Admin only (`ADMIN`) | `AdminCreateEventPage` | `REQ-FE-05` |
| `/admin/events/:id/edit` | Admin only (`ADMIN`) | `AdminEditEventPage` | `REQ-FE-05` |
| `*` | Any | `NotFoundPage` | `REQ-FE-06` |

## 2. Design System Tokens (`apps/web/src/styles/index.css`)

- **Primary:** `#205344` (`--color-primary`), hover `#173F34` (`--color-primary-hover`)
- **Canvas & Surface:** `#F7F8F5` (`--color-canvas`), `#FFFFFF` (`--color-surface`)
- **Text:** `#18221E` (`--color-ink`), `#646D66` (`--color-muted`)
- **Accent & Border:** `#DCE9DF` (`--color-accent`), `#E0E4DF` (`--color-border`)
- **Semantic:** Success (`#166534` / `#DCFCE7`), Warning (`#92400E` / `#FEF3C7`), Error (`#991B1B` / `#FEE2E2`)
- **Typography:** `Inter` / system sans-serif for UI, restrained `Georgia` / `Newsreader` serif for editorial discovery headings (`Good things happen live.`).

## 3. Acceptance Criteria & Planned Tests

- **Slice A — Design System, API Client, Currency/Date & Shell:**
  - `formatInr(paise)` formats `79900` -> `₹799.00` (`Intl.NumberFormat('en-IN')`); `rupeesToPaise(str)` safely converts rupee strings to integer paise without float drift; `toUtcIsoFromLocal` / `formatEventDateTime` round-trip local datetime inputs cleanly.
  - Typed `apiRequest` sends `credentials: 'include'`, parses `error.code` / `error.message` / `error.fieldErrors`, and supports `AbortSignal`.
  - Accessible `Dialog` primitive traps focus, closes on `Escape`, and restores focus on close.
  - Planned tests: `lib.test.ts`, `ui.test.tsx`.
- **Slice B — Authentication (`REQ-FE-01`):**
  - Session restoration via `GET /api/auth/me` distinguishes `401` (unauthenticated) from network failure (shows retry without false logout).
  - Login & Register forms validate email/name/password (including 72 UTF-8 byte limit), toggle password visibility, disable submit during pending mutation, and clear TanStack Query cache on logout/user switch.
  - Planned tests: `auth.test.tsx`.
- **Slice C — Event Discovery (`REQ-FE-02`):**
  - Connects to `GET /api/events/search` with debounced `name` & `venue`, `category`, `startDate`/`endDate`, and `minPrice`/`maxPrice` (converted to paise), syncing filters with URL search params and cancelling superseded requests.
  - Disables Book button for sold-out (`availableSeats === 0`) or started events with clear reason.
  - Planned tests: `events.test.tsx`.
- **Slice D — Booking Dialog & Confirmation (`REQ-FE-03`):**
  - Quantity stepper (`-`/`+`) and numeric input clamped `[1, availableSeats]`, live informational total, reservation notice (no payment collected), duplicate-submit guard, conflict/network error handling, and confirmation view showing server `bookingReference` and confirmed total.
  - Planned tests: `booking.test.tsx`.
- **Slice E — My Bookings & Cancellation (`REQ-FE-04`):**
  - Renders `GET /api/bookings/me` with status tabs (`All`, `Upcoming`, `Cancelled`, `Past`), historical prices, `canCancel` button, accessible confirmation dialog calling `POST /api/bookings/:id/cancel`, and query invalidation.
  - Planned tests: `myBookings.test.tsx`.
- **Slice F — Admin Event Management (`REQ-FE-05`):**
  - Admin table (desktop) / stacked cards (mobile), Create/Edit forms (omitting `availableSeats` on edit), Add Seats dialog with resulting inventory preview, and Delete confirmation dialog surfacing `EVENT_HAS_ACTIVE_BOOKINGS`.
  - Planned tests: `admin.test.tsx`.
- **Slice G — Playwright E2E (`REQ-FE-06`):**
  - Real Chromium journeys against running Express API + persistent test SQLite DB covering registration/discovery/booking, cancellation + seat restoration, admin CRUD + add-seats, non-admin 403/redirect guard, sold-out guard, logout cache isolation, and mobile viewport (`375px`).
