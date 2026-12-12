# Architecture Overview (`docs/architecture.md`)

## Workspace Layout

```text
venue/ (root: d:\venue)
├── apps/
│   ├── api/                  # Express + TypeScript REST API
│   │   ├── src/
│   │   │   ├── config/       # Env validation & app config (Zod)
│   │   │   ├── database/     # SQLite connection, migration runner, migrations/, seeds/
│   │   │   ├── middleware/   # Auth, RBAC, error handler, rate limiter, request logger
│   │   │   ├── modules/      # auth/, events/, bookings/ (routes, controller, service, repo, schema)
│   │   │   ├── shared/       # AppError, clock, HTTP helpers
│   │   │   ├── app.ts        # Express app factory (no port binding) + production static serving
│   │   │   └── server.ts     # HTTP server startup & graceful shutdown
│   │   └── tests/            # Unit, integration, and concurrency tests (72 tests)
│   └── web/                  # React 19 + Vite + Tailwind SPA
│       ├── src/
│       │   ├── app/router/   # Lazy-loaded routes with Suspense boundaries
│       │   ├── components/   # Reusable UI primitives (Dialog, CustomSelect, Button, etc.)
│       │   ├── features/     # auth/, events/, bookings/, admin/
│       │   ├── layouts/      # AppShell, AuthLayout
│       │   ├── lib/          # API client, formatting, queryClient, motion tokens
│       │   ├── pages/        # Route-level pages (deprecated - features used instead)
│       │   └── styles/       # Design tokens & Tailwind entry
│       ├── public/
│       │   ├── images/       # WebP event images (7 files)
│       │   └── fonts/        # Self-hosted WOFF2 fonts (Inter, Newsreader)
│       └── tests/            # Component & behavioral tests (31 tests)
├── docs/                     # Requirements, architecture, decisions, API docs, screenshots
├── e2e/                      # Playwright end-to-end tests (3 suites)
├── prompts/                  # Original AI conversation exports
├── reports/                  # Test & coverage reports
└── .github/workflows/        # CI pipeline
```

## Layer Responsibilities (Backend)

1. **Routes & Validation (`*.routes.ts`, `*.schema.ts`):** Define Express routes, attach auth/role middleware, and validate `body`/`query`/`params` with Zod.
2. **Controllers (`*.controller.ts`):** Extract validated inputs and `req.user`, invoke service functions, and map results to HTTP status codes.
3. **Services (`*.service.ts`):** Enforce all domain rules (uniqueness, availability, time boundaries, ownership, price snapshots) and coordinate transactions.
4. **Repositories (`*.repository.ts`):** Focused, parameterized SQLite queries and `BEGIN IMMEDIATE` transactions.
5. **App vs Server Separation:** `createApp({ db, clock })` constructs an isolated Express instance for Supertest integration tests without binding a network port.
6. **Production Serving:** `createApp()` serves static frontend assets from `apps/web/dist/` with SPA fallback for client-side routing, API routes take precedence.

## Frontend Architecture

### Routing & Code Splitting
- All routes lazy-loaded via `React.lazy()` with `Suspense` boundaries
- Route-level code splitting: Login, Register, Events, EventDetails, MyBookings, Admin routes
- Manual vendor chunks: `vendor-react`, `vendor-tanstack`, `vendor-forms`, `vendor-motion`, `vendor-calendar`, `vendor-icons`
- Main bundle: 252.84 kB raw / 80.52 kB gzipped (under 500 kB warning threshold)

### State Management
| Layer | Tool | Scope |
|-------|------|-------|
| Server State | TanStack Query v5 | Events, bookings, user session, mutations |
| Form State | React Hook Form + Zod | Booking, login, register, admin forms |
| UI State | React useState/useReducer | Dialogs, filters, mobile menu, toasts |
| Animation | Motion (centralized tokens) | Page transitions, micro-interactions |

### Component Patterns
- **Compound Components**: Dialog, CustomSelect with slot-based APIs
- **Render Props**: Flexible option/value rendering
- **Primitive-First**: Accessible primitives (Dialog, CustomSelect) composed into features
- **Motion Config**: Global `reducedMotion="user"` respects OS preference

### Asset Optimization
- **Images**: 7 JPEG → WebP (85% size reduction, ~1MB → ~100-260KB each)
- **Fonts**: Google Fonts → Self-hosted WOFF2 (Inter 400/500/600/700, Newsreader 500/600)
- **Preload Hints**: `<link rel="preload" as="font" type="font/woff2" crossorigin>`
- **Font Display**: `font-display: swap` for zero CLS

## Database Design

### Schema (2 Migrations)
```sql
-- Migration 001: Core tables
users (id, email, password_hash, role, created_at)
events (id, code, name, venue, category, description, event_date, price_paise, total_seats, available_seats, status, created_at, updated_at)
bookings (id, user_id, event_id, quantity, unit_price_paise, total_price_paise, status, booked_at, cancelled_at)

-- Migration 002: Integrity triggers
trg_booking_check_seats    -- Prevents negative available_seats
trg_booking_deduct_seats   -- Atomic seat deduction on confirmed booking
trg_booking_restore_seats  -- Seat restoration on cancellation
trg_booking_type_check     -- Enforces INTEGER type constraints
```

### Connection Configuration
- **WAL Mode**: `PRAGMA journal_mode = WAL` (concurrent readers)
- **Foreign Keys**: `PRAGMA foreign_keys = ON`
- **Busy Timeout**: `PRAGMA busy_timeout = 5000` (5s)
- **Prohibited**: `:memory:` databases in production

### Concurrency Model
- SQLite `BEGIN IMMEDIATE` transactions for write operations
- Triggers enforce constraints at DB level (not just application)
- Worker-thread tests with `SharedArrayBuffer` + `Atomics` verify:
  - No double-booking
  - No lost updates
  - No negative available_seats
  - Correct seat restoration on cancellation

## Authentication & Authorization

### Dual JWT Transport
1. **HttpOnly Cookie**: `Secure` in production, `SameSite=Lax`, path `/`
2. **Bearer Token**: `Authorization: Bearer <jwt>` for API clients

### Token Payload
```typescript
{
  sub: number;        // user.id
  email: string;
  role: 'USER' | 'ADMIN';  // From DB at issuance
  iat: number;
  exp: number;        // 15 minutes
}
```

### CSRF Protection
- Origin/Referer validation on state-changing requests (POST/PUT/DELETE/PATCH)
- Only enforced when authenticated via cookie
- Exempt for Bearer token authentication

### Role Resolution
- Role stored in JWT at issuance (from DB)
- Middleware re-validates role against DB on each request
- Prevents privilege escalation via forged tokens

### Password Security
- bcrypt cost 10 (configurable via `BCRYPT_COST`)
- Timing-safe comparison with dummy hash for non-existent users
- Rejects passwords > 72 bytes (bcrypt limit)

## API Design

### Endpoints (11 Total)

| Method | Path | Auth | Role | Description |
|--------|------|------|------|-------------|
| POST | `/api/auth/register` | ❌ | — | Register user |
| POST | `/api/auth/login` | ❌ | — | Login |
| POST | `/api/auth/logout` | ✅ | — | Logout |
| GET | `/api/auth/me` | ✅ | — | Current user |
| GET | `/api/events` | ✅ | — | List/search events |
| GET | `/api/events/search` | ✅ | — | Search events |
| GET | `/api/events/:id` | ✅ | — | Event details |
| POST | `/api/events` | ✅ | ADMIN | Create event |
| PUT | `/api/events/:id` | ✅ | ADMIN | Update event |
| DELETE | `/api/events/:id` | ✅ | ADMIN | Soft delete |
| POST | `/api/events/:id/add-seats` | ✅ | ADMIN | Add seats |
| POST | `/api/events/:id/book` | ✅ | — | Book tickets |
| GET | `/api/bookings/me` | ✅ | — | My bookings |
| POST | `/api/bookings/:id/cancel` | ✅ | — | Cancel booking |

### Response Format
```typescript
// Success
{ data: T }

// Error
{ error: string, code?: string, details?: unknown }
```

### Error Codes
| Code | HTTP | Description |
|------|------|-------------|
| `VALIDATION_ERROR` | 400 | Zod schema validation failed |
| `UNAUTHORIZED` | 401 | Missing/invalid/expired token |
| `CONFLICTING_CREDENTIALS` | 401 | Both cookie and Bearer present |
| `FORBIDDEN` | 403 | Insufficient role |
| `NOT_FOUND` | 404 | Resource not found |
| `CONFLICT` | 409 | Duplicate email, event code |
| `INSUFFICIENT_SEATS` | 409 | Not enough seats available |
| `EVENT_NOT_BOOKABLE` | 409 | Past/deleted/started event |
| `BOOKING_NOT_CANCELLABLE` | 409 | Past event, already cancelled |
| `INTERNAL_ERROR` | 500 | Unexpected server error |

## Security Headers (Helmet)

```typescript
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      fontSrc: ["'self'", "data:"],
      imgSrc: ["'self'", "data:"],
      scriptSrc: ["'self'"],
      connectSrc: ["'self'"],
    },
  },
  hsts: { maxAge: 31536000, includeSubDomains: true },
  referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
}));
```

## Performance Targets

| Metric | Target | Actual |
|--------|--------|--------|
| Main JS bundle (raw) | < 500 kB | 252.84 kB |
| Main JS bundle (gzip) | < 150 kB | 80.52 kB |
| LCP (production) | < 2.5s | TBD |
| CLS | < 0.1 | TBD |
| Backend test coverage (lines) | > 90% | 93.75% |
| Frontend test coverage (lines) | > 85% | 91.19% |
| E2E pass rate | 100% | 100% |
| Axe-core violations | 0 | 0 |
| Horizontal overflow (9 viewports) | 0 | 0 |

## Deployment Architecture

```
┌─────────────┐     ┌──────────────────┐
│   Client    │────▶│  Express Server  │
│  (Browser)  │     │  (Node.js 22 LTS)│
└─────────────┘     │  Port 4000       │
                    │  ┌────────────┐  │
                    │  │  SQLite    │  │
                    │  │  (WAL)     │  │
                    │  └────────────┘  │
                    └──────────────────┘
```

### Production Checklist
- [ ] `NODE_ENV=production`
- [ ] `JWT_SECRET` = 64-char random (not default)
- [ ] `DATABASE_PATH` = persistent volume
- [ ] `CORS_ORIGIN` = specific domain
- [ ] `COOKIE_SECURE=true`
- [ ] `RATE_LIMIT_ENABLED=true`
- [ ] Reverse proxy (nginx) for TLS termination
- [ ] Process manager (PM2/systemd) for restart on failure
- [ ] Log aggregation (stdout JSON)
- [ ] Backup strategy for SQLite + WAL + SHM

---

*Last Updated: Milestone 8 — Production Ready*