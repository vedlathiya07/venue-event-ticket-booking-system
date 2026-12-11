import { Router } from 'express';
import type Database from 'better-sqlite3';
import type { EnvConfig } from '../../config/env.js';
import type { Clock } from '../../shared/clock.js';
import { createAuthenticateMiddleware } from '../../middleware/authMiddleware.js';
import { BookingsRepository } from './bookings.repository.js';
import { BookingsService } from './bookings.service.js';
import { BookingsController } from './bookings.controller.js';

export function createBookingsRouter(deps: {
  db: Database.Database;
  env: EnvConfig;
  clock: Clock;
}): Router {
  const router = Router();
  const repo = new BookingsRepository(deps.db);
  const service = new BookingsService(repo, deps.clock);
  const controller = new BookingsController(service);

  const authenticate = createAuthenticateMiddleware(deps.db, deps.env);

  router.post('/events/:id/book', authenticate, controller.book);
  router.get('/bookings/me', authenticate, controller.listMine);
  router.post('/bookings/:id/cancel', authenticate, controller.cancel);

  return router;
}
