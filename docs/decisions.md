# Engineering Decisions (`docs/decisions.md`)

## Architecture Overview

```text
React SPA (Vite + Tailwind + TanStack Query)
        │  HTTP / JSON (HttpOnly JWT cookie or Bearer token)
        ▼
Express REST API (Controllers + Zod Validation + Auth/RBAC Middleware)
        │
        ▼
Feature Services (Business Rules + Clock Abstraction)
        │
        ▼
Database Access & Transactions (better-sqlite3, BEGIN IMMEDIATE)
        │
        ▼
Persistent SQLite Database (WAL mode, Foreign Keys, CHECK constraints)
```

---

## Key Architectural Decisions

### 1. Feature-Oriented Modular Monolith
- **Decision:** Structure `apps/api` and `apps/web` as a modular monolith organized by domain (`auth`, `events`, `bookings`) rather than microservices or generic layered CRUD.
- **Trade-off:** Simpler local development, single-process transactions, and zero network serialization overhead between modules. If scale later required splitting, module boundaries (`modules/auth`, `modules/events`, `modules/bookings`) are already clean.

### 2. Persistent SQLite with `better-sqlite3`
- **Decision:** Use a file-backed SQLite database via `better-sqlite3` with WAL mode (`PRAGMA journal_mode = WAL`), `PRAGMA foreign_keys = ON`, and `PRAGMA busy_timeout = 5000`.
- **Trade-off:** Synchronous driver API eliminates callback/promise interleaving inside a transaction, making `BEGIN IMMEDIATE` atomic blocks straightforward and deterministic. Single-writer lock limits horizontal multi-node scaling, which is an acceptable trade-off for a single-instance kata/assessment that explicitly prohibits in-memory databases and Docker requirements.

### 3. Atomic Transactions for Booking & Cancellation
- **Decision:** Wrap booking creation and cancellation in `db.transaction(...).immediate()`, paired with conditional SQL updates:
  - Booking: `UPDATE events SET available_seats = available_seats - ? WHERE id = ? AND deleted_at IS NULL AND available_seats >= ? AND event_date > ?`
  - Cancellation: `UPDATE bookings SET status = 'CANCELLED', cancelled_at = ? WHERE id = ? AND user_id = ? AND status = 'CONFIRMED'`
- **Trade-off:** `BEGIN IMMEDIATE` acquires the SQLite write lock upfront, serializing concurrent writers cleanly without deadlocks or TOCTOU race conditions. Combined with `CHECK (available_seats >= 0)` at the schema level, overselling and double-restoration are impossible even under concurrent connections.

### 4. Integer Minor Units for Money
- **Decision:** Store `ticket_price`, `ticket_price_at_booking`, and `total_price` as integer INR paise (`INTEGER`) in SQLite and transfer integers in JSON payloads (`100 paise = ₹1.00`).
- **Trade-off:** Eliminates IEEE-754 floating-point rounding errors (e.g., `499.99 * 3`). Clients format paise to INR (`₹`) for display.

### 5. Soft Deletion for Events
- **Decision:** `DELETE /api/events/:id` sets `deleted_at` instead of issuing `DELETE FROM events`. Deletion is rejected with `409 Conflict` if the event has `CONFIRMED` future bookings.
- **Trade-off:** Preserves historical `bookings` foreign-key integrity and keeps `event_code` uniqueness intact across deleted records, at the cost of filtering `deleted_at IS NULL` in active queries.

### 6. Dual JWT Transport (`HttpOnly` Cookie + `Bearer` Header)
- **Decision:** Login/Register sets an `HttpOnly`, `SameSite=Lax` cookie (`venue_token`, `Secure` in production) for the SPA, and middleware also accepts `Authorization: Bearer <token>` for API/test clients. If both are sent with differing tokens, the API rejects with `401 CONFLICTING_CREDENTIALS`. Cookie-authenticated state-changing requests enforce `Origin`/`Referer` verification against `CORS_ORIGIN`.
- **Trade-off:** Protects the SPA against XSS token theft (no `localStorage`) while keeping REST API testing ergonomic. Note: `POST /api/auth/logout` clears the browser cookie; stateless Bearer tokens are not server-side revoked and remain valid until `exp`.

### 7. Injectable Clock for Time-Sensitive Domain Logic
- **Decision:** Services accept an optional `clock: () => Date` (defaulting to `() => new Date()`).
- **Trade-off:** Enables deterministic testing of `event_date <= now` boundaries for listing, searching, seat additions, booking, and cancellation without `setTimeout` or global monkey-patching.

### 8. Canonical Event-Code Normalization & `LIKE` Escaping
- **Decision:** Event codes are trimmed and uppercased (`trim().toUpperCase()`) before validation, persistence, and lookup, backed by SQLite `UNIQUE(event_code)`. Search `name` and `venue` filters escape `%`, `_`, and `\` so user input is treated as literal substrings rather than SQL wildcards.
- **Trade-off:** Prevents near-duplicate codes like `con-2026` vs `CON-2026` and avoids surprising wildcard behavior in search.

### 9. Booking Transaction Sequence & Worker-Thread Concurrency Verification
- **Decision:** `BookingsRepository.createBookingAtomic` executes inside `db.transaction(...).immediate()`, reading the event, verifying `deleted_at IS NULL`, `event_date > nowIso`, `available_seats >= tickets`, and `Number.isSafeInteger(ticket_price * tickets)`, then running a conditional `UPDATE events SET available_seats = available_seats - ? WHERE id = ? AND available_seats >= ? AND deleted_at IS NULL AND event_date > ?` before inserting the `CONFIRMED` booking.
- **Concurrency Verification:** `tests/bookings/concurrency.integration.test.ts` spawns Node `worker_threads` synchronized with a `SharedArrayBuffer` + `Atomics` barrier where each worker opens an independent `better-sqlite3` connection to the same file-backed SQLite database.
- **Trade-off:** Serializing writers with `BEGIN IMMEDIATE` + `busy_timeout = 5000` guarantees zero overselling and full rollback on failure without application-level locks.

### 10. Atomic Cancellation & Capacity-Preserving Seat Additions
- **Decision:** `BookingsRepository.cancelBookingAtomic` runs inside `db.transaction(...).immediate()`, reading the booking and event, verifying ownership (`booking.user_id === userId`, returning `403 BOOKING_CANCELLATION_FORBIDDEN` even for admins), checking `status === 'CONFIRMED'` (`409 BOOKING_ALREADY_CANCELLED`), evaluating `event.event_date > nowIso` (`409 EVENT_ALREADY_STARTED`), conditionally updating `WHERE id = ? AND user_id = ? AND status = 'CONFIRMED'` (`changes === 1`), and restoring `available_seats = available_seats + ?`.
- **Capacity Invariant:** `EventsRepository.addSeats` checks `Number.isSafeInteger(available_seats + seats + confirmedBookedTickets)` so an admin cannot push inventory to a level where a subsequent cancellation would overflow `MAX_SAFE_INTEGER`.
- **Trade-off:** Rescheduling an event's `eventDate` immediately updates cancellation eligibility to match the current persisted `eventDate > now` rule.

### 8. Server State via TanStack Query
- **Decision:** Use TanStack Query for all API fetching, caching, request cancellation (`AbortSignal`), and mutation invalidation; use local React state / React Hook Form for UI-only state.
- **Trade-off:** Avoids Redux boilerplate and stale client caches after bookings/cancellations.

## ADR-009: Motion System, Custom Calendar/Select & Local Event Photography (Milestone 7)
- **Decision:** Use `motion` (`MotionConfig reducedMotion="user"`) for coordinated page/dialog/menu transitions, `react-day-picker` v9 for themed discovery date-range and admin date-time calendars, a custom WAI-ARIA `CustomSelect` combobox, and 7 locally served 16:9 AI-generated JPEGs in `apps/web/public/images/` (`auth-hero.jpg`, `concert.jpg`, `conference.jpg`, `theatre.jpg`, `sports.jpg`, `workshop.jpg`, `festival.jpg`).
- **Reasoning:** Avoids flaky external image CDNs, keeps all visual controls consistent with Venue's `#205344` / `#F7F8F5` palette, converts calendar discovery dates into inclusive local-day UTC boundaries (`00:00:00.000`–`23:59:59.999`), and respects `prefers-reduced-motion`.
- **Trade-off:** Adds `motion` and `react-day-picker` to the web bundle, mitigated by lazy-loading admin routes and using local optimized assets. All imagery is transparently disclosed as AI-generated demo photography.
