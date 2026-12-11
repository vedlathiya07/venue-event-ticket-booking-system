# Requirements Traceability & Acceptance Criteria

**Project:** Venue — Event Ticket Booking System  
**Author:** Ved Lathiya  
**Authoritative Source:** Incubyte TDD Kata: Event Ticket Booking System Assessment PDF  

---

## 1. Functional Requirements

### 1.1 Authentication & Authorization (`REQ-AUTH`)

| ID | Requirement | Acceptance Criteria | Planned Test(s) |
|---|---|---|---|
| `REQ-AUTH-01` | User Registration (`POST /api/auth/register`) | Valid name, email, and password create a user with role `USER` and return `201`. Email is normalized (trimmed, lowercased). Password is stored hashed (never plaintext) and never returned in responses. | `auth.integration.test.ts` (valid registration, password hashing, no hash in response) |
| `REQ-AUTH-02` | Registration Validation & Uniqueness | Invalid email, missing/short name, or weak password return `400` with field errors. Duplicate normalized email returns `409`. Client-supplied `role` is ignored or rejected; self-assignment to `ADMIN` is impossible. | `auth.unit.test.ts`, `auth.integration.test.ts` (invalid fields, duplicate email, privilege escalation attempt) |
| `REQ-AUTH-03` | User Login (`POST /api/auth/login`) | Valid credentials return `200`, user summary (without password hash), and signed JWT (delivered via `HttpOnly` cookie and/or documented auth mechanism). Invalid credentials return generic `401` error. | `auth.integration.test.ts` (valid login, wrong password, unknown email) |
| `REQ-AUTH-04` | Protected Route Authentication | All `/api/events*` and `/api/bookings*` endpoints reject missing, malformed, tampered, or expired JWTs with `401`. | `auth.integration.test.ts`, `authMiddleware.unit.test.ts` |
| `REQ-AUTH-05` | Role-Based Access Control (Admin) | `POST /api/events`, `PUT /api/events/:id`, `DELETE /api/events/:id`, and `POST /api/events/:id/add-seats` reject `USER` role with `403`. | `events.integration.test.ts`, `bookings.integration.test.ts` |
| `REQ-AUTH-06` | Session & Logout Support | `GET /api/auth/me` returns current authenticated user; `POST /api/auth/logout` clears auth cookie. | `auth.integration.test.ts` |

### 1.2 Event Management (`REQ-EVT`)

| ID | Requirement | Acceptance Criteria | Planned Test(s) |
|---|---|---|---|
| `REQ-EVT-01` | Create Event (`POST /api/events`) | Admin can create an event with unique `eventCode`, `name`, `venue`, `category`, `eventDate` (ISO-8601 UTC), `ticketPrice` (integer minor units, >= 0), and `availableSeats` (integer >= 0). Returns `201`. | `events.integration.test.ts`, `events.unit.test.ts` |
| `REQ-EVT-02` | Unique Event Code | Creating or updating an event with an `eventCode` already used by another event (including soft-deleted records) is rejected with `409`. Updating an event while keeping its own `eventCode` succeeds. | `events.integration.test.ts` |
| `REQ-EVT-03` | List Upcoming Events (`GET /api/events`) | Authenticated users receive non-deleted events where `eventDate > now`, sorted ascending by `eventDate`. | `events.integration.test.ts` |
| `REQ-EVT-04` | Search & Filter Events (`GET /api/events/search`) | Supports case-insensitive `name` and `venue` substring match, exact `category`, `startDate`/`endDate` range, and `minPrice`/`maxPrice` range, combinable in one query. Invalid ranges (`startDate > endDate`, `minPrice > maxPrice`) return `400`. Empty matches return `200` with `[]`. Route `/api/events/search` is never shadowed by `:id`. | `events.integration.test.ts`, `events.unit.test.ts` |
| `REQ-EVT-05` | Update Event (`PUT /api/events/:id`) | Admin can update event details (`eventCode`, `name`, `venue`, `category`, `eventDate`, `ticketPrice`). `availableSeats` is not overwritten by general update to avoid clobbering concurrent bookings. Missing/deleted event returns `404`. | `events.integration.test.ts` |
| `REQ-EVT-06` | Delete Event (`DELETE /api/events/:id`) | Admin can soft-delete an event (`deleted_at` timestamp). Events with active `CONFIRMED` future bookings are rejected with `409` to protect booking integrity. Soft-deleted events are excluded from listing/search/booking while preserving historical bookings and event code uniqueness. | `events.integration.test.ts` |
| `REQ-EVT-07` | Add Seats (`POST /api/events/:id/add-seats`) | Admin can add `{ "seats": N }` where `N` is a positive integer (>= 1). Atomically increments `availableSeats` and returns updated event. Non-positive, fractional, or non-numeric `seats` return `400`. Missing/deleted event returns `404`. | `events.integration.test.ts`, `bookings.unit.test.ts` |

### 1.3 Ticket Booking (`REQ-BKG`)

| ID | Requirement | Acceptance Criteria | Planned Test(s) |
|---|---|---|---|
| `REQ-BKG-01` | Book Tickets (`POST /api/events/:id/book`) | Authenticated user (USER or ADMIN) sends `{ "tickets": N }`. `N` must be a whole number >= 1 and <= `availableSeats` within safe integer bounds. Event must exist, not be soft-deleted, and `eventDate > now` (evaluated inside the transaction). Deducts `N` seats and creates a `CONFIRMED` booking with unique `bookingReference` in a single atomic `BEGIN IMMEDIATE` transaction. Returns `201`. | `bookings/book.integration.test.ts` |
| `REQ-BKG-02` | Server-Side Price Snapshot & Overflow Protection | `ticketPriceAtBooking` is copied from the event's persisted `ticketPrice`, and `totalPrice = ticketPriceAtBooking * tickets` is computed exclusively on the server (rejecting unsafe integer overflow with `400 BOOKING_TOTAL_OUT_OF_RANGE`). Client-supplied price/total/userId fields are ignored or rejected. Subsequent event price edits do not alter historical booking totals. | `bookings/book.integration.test.ts` |
| `REQ-BKG-03` | Invalid Booking Rejection & Rollback | Missing/zero/negative/fractional/non-numeric/unsafe `tickets`, malformed JSON, sold-out events (`INSUFFICIENT_SEATS`), past/started events (`EVENT_ALREADY_STARTED`), and missing/deleted events (`EVENT_NOT_FOUND`) are rejected (`400`/`404`/`409`) without modifying `availableSeats` or creating bookings. Any failure after seat deduction rolls back the entire transaction. | `bookings/book.integration.test.ts`, `bookings/rollback.integration.test.ts` |
| `REQ-BKG-04` | Concurrency & Overselling Prevention | Simultaneous booking requests use `BEGIN IMMEDIATE` transactions + conditional `UPDATE events SET available_seats = available_seats - ? WHERE id = ? AND deleted_at IS NULL AND available_seats >= ? AND event_date > ?` so total booked seats never exceed initial availability even across concurrent worker threads. | `bookings/concurrency.integration.test.ts` |
| `REQ-BKG-05` | View My Bookings (`GET /api/bookings/me`) | Authenticated user receives only their own bookings (newest first: `booked_at DESC, id DESC`), including `bookingReference`, event summary (`name`, `eventCode`, `venue`, `category`, `eventDate`, `deleted`), `tickets`, `ticketPriceAtBooking`, `totalPrice`, `status`, `bookedAt`, `cancelledAt`. Historical bookings remain visible even if the event is past or soft-deleted. | `bookings/my-bookings.integration.test.ts` |

### 1.4 Booking Cancellation (`REQ-CAN`)

| ID | Requirement | Acceptance Criteria | Planned Test(s) |
|---|---|---|---|
| `REQ-CAN-01` | Cancel Booking (`POST /api/bookings/:id/cancel`) | Only the authenticated booking owner (even ADMIN cannot cancel another user's booking) may cancel (`403 BOOKING_CANCELLATION_FORBIDDEN` for non-owners; `404 BOOKING_NOT_FOUND` for missing booking). Booking must be `CONFIRMED` and current persisted `eventDate > now` evaluated inside `BEGIN IMMEDIATE` (`409 EVENT_ALREADY_STARTED` at or after start time). Atomically transitions `status = 'CANCELLED'`, records `cancelledAt`, and restores `tickets` to `availableSeats`. Returns `{ booking, availableSeats }`. | `bookings/cancel.integration.test.ts` |
| `REQ-CAN-02` | Prevent Double Cancellation, Overflow & Rollback | Cancelling an already `CANCELLED` booking returns `409 BOOKING_ALREADY_CANCELLED`. Concurrent cancel requests use `BEGIN IMMEDIATE` + conditional `UPDATE bookings SET status = 'CANCELLED', cancelled_at = ? WHERE id = ? AND user_id = ? AND status = 'CONFIRMED'` so seats are restored at most once. Administrative `add-seats` prevents creating an inventory state where `availableSeats + confirmedBookedTickets` would exceed `Number.MAX_SAFE_INTEGER`. Any failure during restoration rolls back the status transition. | `bookings/cancel.integration.test.ts`, `bookings/cancel-concurrency.integration.test.ts`, `bookings/rollback.integration.test.ts` |
| `REQ-CAN-03` | Preserve Booking History & `canCancel` Flag | Cancelled bookings remain persisted with original `ticketPriceAtBooking`, `totalPrice`, `tickets`, `bookedAt`, and `bookingReference`. `GET /api/bookings/me` returns `canCancel: status === 'CONFIRMED' && eventDate > now && !event.deleted` for UI convenience while backend validation remains authoritative. | `bookings/cancel.integration.test.ts`, `bookings/my-bookings.integration.test.ts` |

### 1.5 Frontend Application (`REQ-FE`)

| ID | Requirement | Acceptance Criteria | Planned Test(s) |
|---|---|---|---|
| `REQ-FE-01` | Login & Registration Screens | Forms with validation, show/hide password toggle, loading states, accessible error messages, and navigation between Login and Register. | `AuthForms.test.tsx`, `e2e/booking-journey.spec.ts` |
| `REQ-FE-02` | Event Discovery Homepage | Displays upcoming events with search input (debounced), category/date/price filters, loading/empty/error states, and Book button disabled with clear reason when sold out or started. | `EventsPage.test.tsx`, `e2e/booking-journey.spec.ts` |
| `REQ-FE-03` | Booking Modal/Flow | Shows event summary, unit price, available seats, quantity stepper/input, live total, reservation notice (no payment gateway), duplicate-submit guard, and booking reference on confirmation. | `BookingDialog.test.tsx`, `e2e/booking-journey.spec.ts` |
| `REQ-FE-04` | My Bookings Page | Lists user's bookings separated/labeled clearly (confirmed, cancelled, past), with confirmation dialog before cancelling eligible bookings. | `MyBookingsPage.test.tsx`, `e2e/cancellation.spec.ts` |
| `REQ-FE-05` | Admin Event Management | Admin-only UI to search, create, edit, add seats, and delete events with confirmation dialogs for destructive actions. Hidden/blocked for non-admin users. | `AdminEventsPage.test.tsx`, `e2e/admin.spec.ts` |
| `REQ-FE-06` | Responsive & Accessible UI | Verified at 320px–1920px viewports with no horizontal overflow, keyboard navigation, focus management in dialogs, and WCAG AA contrast. | `e2e/responsive.spec.ts` |

---

## 2. Ambiguities & Documented Assumptions

1. **Currency & Monetary Units:**  
   - *Ambiguity:* The PDF mentions `ticket price` without specifying currency or decimal vs integer representation.  
   - *Assumption:* All monetary values (`ticketPrice`, `ticketPriceAtBooking`, `totalPrice`) are stored in the database and transmitted in API payloads as **integer minor units (INR paise)** where `100 paise = ₹1.00` (e.g., `45000` = `₹450.00`). Frontend formats values using `en-IN` / `INR`.
2. **Event Categories:**  
   - *Ambiguity:* PDF lists examples `(e.g., concert, conference, sports, theatre)`.  
   - *Assumption:* Support a well-defined set of categories (`CONCERT`, `CONFERENCE`, `SPORTS`, `THEATRE`, `WORKSHOP`, `FESTIVAL`) validated via Zod, normalized case-insensitively on input/search.
3. **Event Deletion with Existing Bookings:**  
   - *Ambiguity:* PDF requires `DELETE /api/events/:id` and also requires preserving booking records.  
   - *Assumption:* Implement **soft deletion** (`deleted_at` column). If an event has active `CONFIRMED` future bookings, deletion is blocked with `409 Conflict` so users do not lose active reservations silently. Soft-deleted events are excluded from `GET /api/events`, `GET /api/events/search`, and `POST /api/events/:id/book`, while historical bookings and `eventCode` uniqueness remain intact.
4. **Updating `availableSeats` via `PUT /api/events/:id`:**  
   - *Ambiguity:* `PUT /api/events/:id` updates event details, while `POST /api/events/:id/add-seats` adds seats.  
   - *Assumption:* `PUT /api/events/:id` updates metadata (`eventCode`, `name`, `venue`, `category`, `eventDate`, `ticketPrice`) and ignores/omits `availableSeats` so admin edits cannot accidentally overwrite concurrent bookings. Inventory increases go through `POST /api/events/:id/add-seats`.
5. **Authentication Transport:**  
   - *Ambiguity:* PDF specifies token-based authentication (e.g., JWT).  
   - *Assumption:* Support **both** `HttpOnly; SameSite=Lax` cookie (`venue_token`) for browser SPA security and `Authorization: Bearer <token>` header for API clients/tests, with `POST /api/auth/logout` clearing the cookie.
6. **Event Start Time Boundary:**  
   - *Ambiguity:* "No past events" and "only before the event starts".  
   - *Assumption:* An event is bookable and cancellable strictly when `eventDate > now` (UTC). At `eventDate === now` or `eventDate < now`, booking and cancellation are rejected.
