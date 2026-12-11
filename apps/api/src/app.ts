import express, { type Express } from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import type Database from 'better-sqlite3';
import { errorHandler } from './middleware/errorHandler.js';
import { systemClock, type Clock } from './shared/clock.js';
import { loadEnv, type EnvConfig } from './config/env.js';
import { createAuthRouter } from './modules/auth/auth.routes.js';
import { createBookingsRouter } from './modules/bookings/bookings.routes.js';
import { createEventsRouter } from './modules/events/events.routes.js';

export interface AppDependencies {
  db: Database.Database;
  clock?: Clock;
  env?: EnvConfig;
  authRateLimitMax?: number;
}

export function createApp({
  db,
  clock = systemClock,
  env = loadEnv(),
  authRateLimitMax,
}: AppDependencies): Express {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: env.CORS_ORIGIN,
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '64kb' }));
  app.use(cookieParser());

  app.get('/api/health', (_req, res) => {
    const row = db.prepare('SELECT 1 AS ok').get() as { ok: number } | undefined;
    res.status(200).json({
      status: row?.ok === 1 ? 'ok' : 'degraded',
      service: 'venue-api',
    });
  });

  app.use('/api/auth', createAuthRouter({ db, env, clock, authRateLimitMax }));
  app.use('/api/events', createEventsRouter({ db, env, clock }));
  app.use('/api', createBookingsRouter({ db, env, clock }));

  app.use(errorHandler);
  return app;
}
