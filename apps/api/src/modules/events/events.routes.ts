import { Router } from 'express';
import type Database from 'better-sqlite3';
import type { EnvConfig } from '../../config/env.js';
import type { Clock } from '../../shared/clock.js';
import { createAuthenticateMiddleware } from '../../middleware/authMiddleware.js';
import { requireRole } from '../../middleware/requireRole.js';
import { EventsRepository } from './events.repository.js';
import { EventsService } from './events.service.js';
import { EventsController } from './events.controller.js';

export function createEventsRouter(deps: {
  db: Database.Database;
  env: EnvConfig;
  clock: Clock;
}): Router {
  const router = Router();
  const repo = new EventsRepository(deps.db);
  const service = new EventsService(repo, deps.clock);
  const controller = new EventsController(service);

  const authenticate = createAuthenticateMiddleware(deps.db, deps.env);
  const requireAdmin = requireRole('ADMIN');

  router.use(authenticate);
  router.get('/', controller.listUpcoming);
  router.get('/search', controller.search);
  router.get('/:id', controller.getById);
  router.post('/', requireAdmin, controller.create);
  router.put('/:id', requireAdmin, controller.update);
  router.delete('/:id', requireAdmin, controller.remove);
  router.post('/:id/add-seats', requireAdmin, controller.addSeats);

  return router;
}
