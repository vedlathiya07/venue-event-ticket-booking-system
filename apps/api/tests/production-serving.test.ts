import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from '../src/app.js';
import { createDatabaseConnection } from '../src/database/connection.js';
import { runMigrations } from '../src/database/migrator.js';
import { loadEnv } from '../src/config/env.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const apiRoot = path.resolve(__dirname, '..');

describe('Production Serving - SPA Fallback with API Precedence', () => {
  let app: express.Express;
  let db: ReturnType<typeof createDatabaseConnection>;

  beforeAll(() => {
    const env = loadEnv();
    const dbPath = path.isAbsolute(env.DATABASE_PATH)
      ? env.DATABASE_PATH
      : path.resolve(apiRoot, env.DATABASE_PATH);
    db = createDatabaseConnection(dbPath);
    runMigrations(db);
    // Enable static serving explicitly for tests
    app = createApp({ db, env, serveStatic: true });
  });

  afterAll(() => {
    db.close();
  });

  beforeEach(() => {
    // Reset any test-specific state if needed
  });

  describe('API routes take precedence over SPA fallback', () => {
    it('GET /api/health returns JSON health response', async () => {
      const res = await request(app).get('/api/health');
      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toMatch(/json/);
      expect(res.body).toHaveProperty('status');
      expect(res.body).toHaveProperty('service', 'venue-api');
    });

    it('GET /api/events returns JSON (requires auth)', async () => {
      const res = await request(app).get('/api/events');
      // Should be handled by API routes, not SPA fallback
      expect(res.status).not.toBe(404);
      expect(res.headers['content-type']).toMatch(/json/);
    });

    it('POST /api/auth/login returns JSON', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: 'test@test.com', password: 'password' });
      // Should be handled by API routes, not SPA fallback
      expect(res.status).not.toBe(404);
      expect(res.headers['content-type']).toMatch(/json/);
    });

    it('GET /api/events/:id returns JSON', async () => {
      const res = await request(app).get('/api/events/1');
      // Should be handled by API routes, not SPA fallback
      expect(res.status).not.toBe(404);
      expect(res.headers['content-type']).toMatch(/json/);
    });
  });

  describe('Non-API routes serve SPA (index.html)', () => {
    it('GET / returns index.html', async () => {
      const res = await request(app).get('/');
      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toMatch(/html/);
      expect(res.text).toContain('<!doctype html>');
    });

    it('GET /events/1 returns index.html (SPA handles routing)', async () => {
      const res = await request(app).get('/events/1');
      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toMatch(/html/);
      expect(res.text).toContain('<!doctype html>');
    });

    it('GET /admin/events returns index.html', async () => {
      const res = await request(app).get('/admin/events');
      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toMatch(/html/);
      expect(res.text).toContain('<!doctype html>');
    });

    it('GET /login returns index.html', async () => {
      const res = await request(app).get('/login');
      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toMatch(/html/);
      expect(res.text).toContain('<!doctype html>');
    });

    it('GET /register returns index.html', async () => {
      const res = await request(app).get('/register');
      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toMatch(/html/);
      expect(res.text).toContain('<!doctype html>');
    });

    it('GET /my-bookings returns index.html', async () => {
      const res = await request(app).get('/my-bookings');
      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toMatch(/html/);
      expect(res.text).toContain('<!doctype html>');
    });

    it('GET /unknown-route returns index.html (SPA 404 handled by React)', async () => {
      const res = await request(app).get('/unknown-route');
      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toMatch(/html/);
      expect(res.text).toContain('<!doctype html>');
    });
  });

  describe('Static assets are served correctly', () => {
    it('GET /assets/* returns actual asset files', async () => {
      // This will only work if web dist exists
      // For now, just verify the route doesn't return index.html for asset paths
      const res = await request(app).get('/assets/nonexistent.js');
      // Should either serve the file or return 404 (not index.html)
      expect(res.status).not.toBe(200);
      // If it returns 200, it should NOT be HTML
      if (res.status === 200) {
        expect(res.headers['content-type']).not.toMatch(/html/);
      }
    });
  });
});