import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import type Database from 'better-sqlite3';
import type { EnvConfig } from '../../config/env.js';
import type { Clock } from '../../shared/clock.js';
import { createAuthenticateMiddleware } from '../../middleware/authMiddleware.js';
import { AuthRepository } from './auth.repository.js';
import { AuthService } from './auth.service.js';
import { AuthController } from './auth.controller.js';

export function createAuthRouter(deps: {
  db: Database.Database;
  env: EnvConfig;
  clock: Clock;
  authRateLimitMax?: number;
}): Router {
  const router = Router();
  const repo = new AuthRepository(deps.db);
  const service = new AuthService(repo, deps.env, deps.clock);
  const controller = new AuthController(service, deps.env);
  const authenticate = createAuthenticateMiddleware(deps.db, deps.env);

  const maxRequests =
    deps.authRateLimitMax ?? (deps.env.NODE_ENV === 'test' ? 0 : 20);

  if (maxRequests > 0) {
    const authLimiter = rateLimit({
      windowMs: 15 * 60 * 1000,
      max: maxRequests,
      standardHeaders: true,
      legacyHeaders: false,
      handler: (_req, res) => {
        res.status(429).json({
          error: {
            code: 'RATE_LIMIT_EXCEEDED',
            message: 'Too many authentication attempts. Please try again later.',
          },
        });
      },
    });
    router.post('/register', authLimiter, controller.register);
    router.post('/login', authLimiter, controller.login);
  } else {
    router.post('/register', controller.register);
    router.post('/login', controller.login);
  }

  router.get('/me', authenticate, controller.me);
  router.post('/logout', authenticate, controller.logout);

  return router;
}
