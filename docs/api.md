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
