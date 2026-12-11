import express from 'express';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { loadEnv } from '../../src/config/env.js';
import { errorHandler } from '../../src/middleware/errorHandler.js';
import { createAuthenticateMiddleware } from '../../src/middleware/authMiddleware.js';
import { requireRole } from '../../src/middleware/requireRole.js';
import { hashPassword } from '../../src/modules/auth/auth.password.js';
import { createTempTestDb, type TempTestDb } from '../helpers/testDb.js';

describe('Administrator authorization & privilege escalation — Cycle H', () => {
  let testDb: TempTestDb;

  beforeEach(() => {
    testDb = createTempTestDb('venue-auth-rbac-');
  });

  afterEach(() => {
    testDb.cleanup();
  });

  it('prevents self-assignment of ADMIN role during registration', async () => {
    const app = createApp({ db: testDb.db });

    const res = await request(app).post('/api/auth/register').send({
      name: 'Sneaky User',
      email: 'sneaky@example.com',
      password: 'Password123!',
      role: 'ADMIN',
    });

    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe('USER');

    const row = testDb.db
      .prepare('SELECT role FROM users WHERE email = ?')
      .get('sneaky@example.com') as { role: string };
    expect(row.role).toBe('USER');
  });

  it('enforces ADMIN role from DB, rejects USER with 403, and ignores forged role claims', async () => {
    const env = loadEnv();
    const adminApp = express();
    const authenticate = createAuthenticateMiddleware(testDb.db, env);
    adminApp.get('/admin-only', authenticate, requireRole('ADMIN'), (req, res) => {
      res.status(200).json({ ok: true, role: req.user?.role });
    });
    adminApp.use(errorHandler);

    // 1. Unauthenticated -> 401
    const unauth = await request(adminApp).get('/admin-only');
    expect(unauth.status).toBe(401);

    // 2. Normal user -> 403, even with forged ADMIN claim in JWT
    const now = new Date().toISOString();
    const userPassHash = await hashPassword('UserPass123!');
    testDb.db
      .prepare(
        `INSERT INTO users (id, name, email, password_hash, role, created_at, updated_at)
         VALUES (?, ?, ?, ?, 'USER', ?, ?)`,
      )
      .run('user-1', 'Normal User', 'user@example.com', userPassHash, now, now);

    const forgedToken = jwt.sign({ sub: 'user-1', role: 'ADMIN' }, env.JWT_SECRET, {
      expiresIn: '1h',
    });
    const forgedRes = await request(adminApp)
      .get('/admin-only')
      .set('Authorization', `Bearer ${forgedToken}`);
    expect(forgedRes.status).toBe(403);
    expect(forgedRes.body.error.code).toBe('FORBIDDEN');

    // 3. Provisioned ADMIN -> 200
    const adminPassHash = await hashPassword('AdminPass123!');
    testDb.db
      .prepare(
        `INSERT INTO users (id, name, email, password_hash, role, created_at, updated_at)
         VALUES (?, ?, ?, ?, 'ADMIN', ?, ?)`,
      )
      .run('admin-1', 'Admin User', 'admin@example.com', adminPassHash, now, now);

    const adminToken = jwt.sign({ sub: 'admin-1', role: 'ADMIN' }, env.JWT_SECRET, {
      expiresIn: '1h',
    });
    const adminRes = await request(adminApp)
      .get('/admin-only')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminRes.status).toBe(200);
    expect(adminRes.body).toEqual({ ok: true, role: 'ADMIN' });
  });
});
