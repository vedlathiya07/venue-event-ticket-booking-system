import { Router } from 'express';
import type Database from 'better-sqlite3';
import type { EnvConfig } from '../../config/env.js';
import type { Clock } from '../../shared/clock.js';
import { AuthRepository } from './auth.repository.js';
import { AuthService } from './auth.service.js';
import { AuthController } from './auth.controller.js';

export function createAuthRouter(deps: {
  db: Database.Database;
  env: EnvConfig;
  clock: Clock;
}): Router {
  const router = Router();
  const repo = new AuthRepository(deps.db);
  const service = new AuthService(repo, deps.env, deps.clock);
  const controller = new AuthController(service, deps.env);

  router.post('/register', controller.register);
  router.post('/login', controller.login);

  return router;
}
