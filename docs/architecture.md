# Architecture Overview (`docs/architecture.md`)

## Workspace Layout

```text
event-ticket-booking-system/ (root: d:\venue)
├── apps/
│   ├── api/                  # Express + TypeScript REST API
│   │   ├── src/
│   │   │   ├── config/       # Env validation & app config
│   │   │   ├── database/     # SQLite connection, migration runner, migrations/, seeds/
│   │   │   ├── middleware/   # Auth, RBAC, error handler, rate limiter, request logger
│   │   │   ├── modules/      # auth/, events/, bookings/ (routes, controller, service, repo, schema)
│   │   │   ├── shared/       # AppError, clock, HTTP helpers
│   │   │   ├── app.ts        # Express app factory (no port binding)
│   │   │   └── server.ts     # HTTP server startup & graceful shutdown
│   │   └── tests/            # Unit, integration, and concurrency tests
│   └── web/                  # React + Vite + Tailwind SPA
│       ├── src/
│       │   ├── components/   # Reusable UI primitives (Button, Input, Modal, Badge, etc.)
│       │   ├── features/     # auth/, events/, bookings/, admin/
│       │   ├── layouts/      # AppShell, AuthLayout
│       │   ├── lib/          # API client, formatting, queryClient
│       │   ├── pages/        # Route-level pages
│       │   ├── routes/       # Router & route guards
│       │   └── styles/       # Design tokens & Tailwind entry
│       └── tests/            # Component & behavioral tests
├── docs/                     # Requirements, architecture, decisions, API docs, screenshots
├── e2e/                      # Playwright end-to-end tests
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
