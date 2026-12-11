# TDD Evidence Log (`docs/tdd-evidence.md`)

This log records genuine Red-Green-Refactor cycles executed during development, including actual test commands, observed failures in RED, passing results in GREEN, and commit hashes.

---

## Milestone 2 — Authentication & Authorization

### Cycle A — Successful User Registration (`REQ-AUTH-01`)
- **RED:** `tests/auth/register.integration.test.ts` — `npm run test:api` failed with `expected 404 to be 201` (commit `09d386a`).
- **GREEN:** Implemented `AuthRepository`, `AuthService` (bcrypt cost 10, `USER` role), `AuthController`, `auth.routes.ts`, and wired `/api/auth` in `app.ts`. `npm run test:api` passed (2/2).

