# Venue REST API Documentation (`docs/api.md`)

Base URL: `/api`  
Content-Type: `application/json`  
Monetary units: **INR paise** (integer minor units, `100 paise = ₹1.00`)  
Timestamps: **ISO-8601 UTC** (`YYYY-MM-DDTHH:mm:ss.sssZ`)

---

## Error Format

All error responses share a consistent envelope:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid request data",
    "fieldErrors": {
      "email": ["Please provide a valid email address"]
    }
  }
}
```

---

## Authentication

Supports `HttpOnly` cookie (`venue_token`, `SameSite=Lax`) and `Authorization: Bearer <token>`. If both are provided with differing tokens, the API returns `401 CONFLICTING_CREDENTIALS`.

| Method | Endpoint | Access | Notes |
|---|---|---|---|
| `POST` | `/api/auth/register` | Public | Creates `USER` account, sets cookie, returns `{ user, token }` |
| `POST` | `/api/auth/login` | Public | Authenticates credentials, sets cookie, returns `{ user, token }` |
| `GET` | `/api/auth/me` | Authenticated | Returns `{ user }` |
| `POST` | `/api/auth/logout` | Authenticated | Clears `venue_token` cookie |

---

## Events

### `POST /api/events` (Admin only)

Creates a new event. `eventCode` is trimmed and uppercased (`CON-2026-INDIE`). `category` is normalized to uppercase (`CONCERT`, `CONFERENCE`, `SPORTS`, `THEATRE`, `WORKSHOP`, `FESTIVAL`).

**Request:**
```json
{
  "eventCode": "CON-2026-INDIE",
  "name": "Greenhouse Sessions",
  "venue": "Botanical Amphitheatre, Bengaluru",
  "category": "CONCERT",
  "description": "Acoustic evening under the conservatory canopy.",
  "eventDate": "2026-12-25T18:00:00.000Z",
  "ticketPrice": 45000,
  "availableSeats": 120
}
```

**Responses:**
- `201 Created`: `{ "event": { ... } }`
- `400 VALIDATION_ERROR`: Invalid fields, non-integer price/seats, or out-of-range numbers
- `401 UNAUTHORIZED` / `403 FORBIDDEN`
- `409 EVENT_CODE_ALREADY_EXISTS`: Event code already exists (including soft-deleted events)

### `GET /api/events` (Authenticated)

Returns all non-deleted upcoming events (`eventDate > now`), sorted ascending by `eventDate` (secondary sort by `createdAt`, `id`). Sold-out upcoming events are included.

**Response (`200 OK`):** `{ "events": [ ... ] }`

### `GET /api/events/search` (Authenticated)

Searches non-deleted upcoming events (`eventDate > now`) using combined `AND` filters in SQLite.

**Query Parameters:**
- `name`: Case-insensitive substring match (`LIKE` wildcards `%`, `_`, `\` are escaped)
- `venue`: Case-insensitive substring match (`LIKE` wildcards escaped)
- `category`: Exact category match (case-insensitive input normalized to uppercase)
- `startDate`: ISO-8601 UTC inclusive lower bound (`eventDate >= startDate`)
- `endDate`: ISO-8601 UTC inclusive upper bound (`eventDate <= endDate`)
- `minPrice`: Integer paise `>= 0` inclusive lower bound (`ticketPrice >= minPrice`)
- `maxPrice`: Integer paise `>= 0` inclusive upper bound (`ticketPrice <= maxPrice`)

**Responses:**
- `200 OK`: `{ "events": [ ... ] }`
- `400 VALIDATION_ERROR`: Invalid types or inverted ranges (`startDate > endDate`, `minPrice > maxPrice`)

### `GET /api/events/:id` (Authenticated)

Retrieves full details for an active (non-deleted) event by ID, including sold-out or started events so direct links and booking-history references resolve cleanly. Registered after `/api/events/search`.

**Responses:**
- `200 OK`: `{ "event": { ... } }`
- `401 UNAUTHORIZED`
- `404 EVENT_NOT_FOUND`: Event does not exist or is soft-deleted

### `PUT /api/events/:id` (Admin only)

Full replacement of editable event details (`eventCode`, `name`, `venue`, `category`, `description`, `eventDate`, `ticketPrice`). Does **not** accept or overwrite `availableSeats` so concurrent bookings are never clobbered.

**Responses:**
- `200 OK`: `{ "event": { ... } }`
- `400 VALIDATION_ERROR`
- `404 EVENT_NOT_FOUND`
- `409 EVENT_CODE_ALREADY_EXISTS`: Trying to use another event's code (retaining own code succeeds)

### `DELETE /api/events/:id` (Admin only)

Soft-deletes an event (`deleted_at`) inside a `BEGIN IMMEDIATE` transaction.

**Responses:**
- `204 No Content`
- `404 EVENT_NOT_FOUND` (missing or already deleted)
- `409 EVENT_HAS_ACTIVE_BOOKINGS`: Event has `CONFIRMED` bookings and has not yet started

### `POST /api/events/:id/add-seats` (Admin only)

Atomically increments `availableSeats` by a positive whole number. Rejects additions to started events.

**Request:** `{ "seats": 50 }`

**Responses:**
- `200 OK`: `{ "event": { ... } }`
- `400 VALIDATION_ERROR`: Non-positive, fractional, non-numeric, or overflow quantity
- `404 EVENT_NOT_FOUND`
- `409 EVENT_ALREADY_STARTED`

---

## Bookings

### `POST /api/events/:id/book` (Authenticated)

Books `tickets` seats for an upcoming, non-deleted event inside an atomic `BEGIN IMMEDIATE` SQLite transaction. User identity is taken strictly from the authenticated JWT (`req.user.id`).

**Request:**
```json
{
  "tickets": 2
}
```

**Response (`201 Created`):**
```json
{
  "booking": {
    "id": "uuid",
    "bookingReference": "VEN-A1B2C3",
    "userId": "uuid",
    "eventId": "uuid",
    "tickets": 2,
    "ticketPriceAtBooking": 45000,
    "totalPrice": 90000,
    "status": "CONFIRMED",
    "bookedAt": "2026-12-15T12:00:00.000Z",
    "cancelledAt": null
  }
}
```

**Error Responses:**
- `400 VALIDATION_ERROR`: Missing, zero, negative, fractional, or non-integer `tickets`
- `400 BOOKING_TOTAL_OUT_OF_RANGE`: `ticketPrice * tickets` exceeds `Number.MAX_SAFE_INTEGER`
- `401 UNAUTHORIZED`
- `404 EVENT_NOT_FOUND`: Event does not exist or is soft-deleted
- `409 EVENT_ALREADY_STARTED`: `eventDate <= now` at transaction decision point
- `409 INSUFFICIENT_SEATS`: Event is sold out or `availableSeats < tickets`
- `503 DATABASE_BUSY`: Temporary SQLite lock contention

### `GET /api/bookings/me` (Authenticated)

Returns the authenticated user's booking history ordered newest first (`bookedAt DESC, id DESC`), joined with event details. Historical bookings remain visible even if the event is past or soft-deleted. `canCancel` is computed server-side (`status === 'CONFIRMED' && eventDate > now && !event.deleted`).

**Response (`200 OK`):**
```json
{
  "bookings": [
    {
      "id": "uuid",
      "bookingReference": "VEN-A1B2C3",
      "eventId": "uuid",
      "tickets": 2,
      "ticketPriceAtBooking": 45000,
      "totalPrice": 90000,
      "status": "CONFIRMED",
      "bookedAt": "2026-12-15T12:00:00.000Z",
      "cancelledAt": null,
      "canCancel": true,
      "event": {
        "id": "uuid",
        "eventCode": "CON-2026-INDIE",
        "name": "Greenhouse Sessions",
        "venue": "Botanical Amphitheatre, Bengaluru",
        "category": "CONCERT",
        "eventDate": "2026-12-25T18:00:00.000Z",
        "deleted": false
      }
    }
  ]
}
```

### `POST /api/bookings/:id/cancel` (Booking Owner only)

Cancels a `CONFIRMED` booking before the event starts inside an atomic `BEGIN IMMEDIATE` transaction, marking the booking `CANCELLED`, recording `cancelledAt`, and restoring `tickets` to the event's `availableSeats`. Original booking prices and quantities are preserved.

**Response (`200 OK`):**
```json
{
  "booking": {
    "id": "uuid",
    "bookingReference": "VEN-A1B2C3",
    "userId": "uuid",
    "eventId": "uuid",
    "tickets": 2,
    "ticketPriceAtBooking": 45000,
    "totalPrice": 90000,
    "status": "CANCELLED",
    "bookedAt": "2026-12-15T12:00:00.000Z",
    "cancelledAt": "2026-12-16T09:30:00.000Z"
  },
  "availableSeats": 120
}
```

**Error Responses:**
- `401 UNAUTHORIZED`
- `403 BOOKING_CANCELLATION_FORBIDDEN`: Authenticated user does not own this booking
- `404 BOOKING_NOT_FOUND`: Booking does not exist
- `409 BOOKING_ALREADY_CANCELLED`: Booking is already `CANCELLED`
- `409 EVENT_ALREADY_STARTED`: `eventDate <= now` at transaction decision point
- `400 INVENTORY_OUT_OF_RANGE`: Restoring seats would exceed safe integer bounds
- `503 DATABASE_BUSY`: Temporary SQLite lock contention

---

## Frontend Integration Reference

- **Auth Transport:** SPA sends `credentials: 'include'` so `HttpOnly; SameSite=Lax` cookie (`venue_token`) is attached automatically; `Origin` must match `CORS_ORIGIN` (`http://localhost:5173` in dev) for state-changing requests. Do not store tokens in `localStorage`.
- **Headers:** `Content-Type: application/json` for JSON request bodies.
- **Money:** All prices are integer INR paise (`ticketPrice / 100` formatted via `Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' })`).
- **Timestamps:** ISO-8601 UTC strings (`Z`). Format in user's local timezone on display.
