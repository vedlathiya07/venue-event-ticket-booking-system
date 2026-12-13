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
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const apiRoot = path.resolve(__dirname, '..');
const webDistPath = path.resolve(apiRoot, '..', 'web', 'dist');

export interface AppDependencies {
  db: Database.Database;
  clock?: Clock;
  env?: EnvConfig;
  authRateLimitMax?: number;
  serveStatic?: boolean;
}

export function createApp({
  db,
  clock = systemClock,
  env = loadEnv(),
  authRateLimitMax,
  serveStatic = env.NODE_ENV === 'production',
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
  const row = db.prepare('SELECT 1 AS ok').get() as
    { ok: number } | undefined;

  const isHealthy = row?.ok === 1;

  res.status(isHealthy ? 200 : 503).json({
    success: isHealthy,
    status: isHealthy ? 'ok' : 'degraded',
    service: 'venue-api',
    environment: env.NODE_ENV || 'development',
  });
});

  app.use('/api/auth', createAuthRouter({ db, env, clock, authRateLimitMax }));
  app.use('/api/events', createEventsRouter({ db, env, clock }));
  app.use('/api', createBookingsRouter({ db, env, clock }));

  // Production static serving with SPA fallback
  if (serveStatic) {
    app.use(express.static(webDistPath, {
      maxAge: '1y',
      etag: true,
      lastModified: true,
    }));

    // SPA fallback - serve index.html for all non-API, non-asset routes
    app.get('*', (req, res, next) => {
      // Skip API routes
      if (req.path.startsWith('/api/')) {
        return next();
      }
      // Skip asset files (they should have been served by express.static)
      if (req.path.startsWith('/assets/')) {
        return next();
      }
      // Serve index.html for SPA routing
      res.sendFile(path.join(webDistPath, 'index.html'), (err) => {
        if (err) {
          next(err);
        }
      });
    });
  }

  app.use(errorHandler);
  return app;
}
