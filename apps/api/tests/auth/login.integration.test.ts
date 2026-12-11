import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { loadEnv } from '../../src/config/env.js';
import { createTempTestDb, type TempTestDb } from '../helpers/testDb.js';

function extractCookieToken(setCookieHeader: string[] | string | undefined): string | undefined {
  const raw = Array.isArray(setCookieHeader) ? setCookieHeader.join('; ') : (setCookieHeader ?? '');
  const match = raw.match(/venue_token=([^;]+)/);
  return match?.[1];
}

describe('POST /api/auth/login — Cycle E: Successful login', () => {
  let testDb: TempTestDb;

  beforeEach(() => {
    testDb = createTempTestDb('venue-auth-login-');
  });

  afterEach(() => {
    testDb.cleanup();
  });

  it('authenticates valid credentials, sets HttpOnly cookie, and issues signed JWT with exp', async () => {
    const env = loadEnv();
    const app = createApp({ db: testDb.db, env });

    await request(app).post('/api/auth/register').send({
      name: 'Priya Nair',
      email: 'priya@example.com',
      password: 'Password123!',
    });

    const res = await request(app).post('/api/auth/login').send({
      email: '  PRIYA@Example.com ',
      password: 'Password123!',
    });

    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({
      name: 'Priya Nair',
      email: 'priya@example.com',
      role: 'USER',
    });
    expect(res.body.user.passwordHash).toBeUndefined();
    expect(res.body.user.password_hash).toBeUndefined();

    const setCookie = res.headers['set-cookie'];
    expect(String(setCookie)).toContain('HttpOnly');
    expect(String(setCookie)).toContain('SameSite=Lax');

    const token = extractCookieToken(setCookie);
    expect(token).toBeDefined();
    const decoded = jwt.verify(token!, env.JWT_SECRET) as jwt.JwtPayload;
    expect(decoded.sub).toBe(res.body.user.id);
    expect(decoded.role).toBe('USER');
    expect(typeof decoded.exp).toBe('number');
    expect(decoded.exp!).toBeGreaterThan(decoded.iat!);
  });
});

describe('POST /api/auth/login — Cycle F: Invalid login & rate limiting', () => {
  let testDb: TempTestDb;

  beforeEach(() => {
    testDb = createTempTestDb('venue-auth-login-inv-');
  });

  afterEach(() => {
    testDb.cleanup();
  });

  it('returns identical generic 401 error for wrong password and unregistered email', async () => {
    const app = createApp({ db: testDb.db });

    await request(app).post('/api/auth/register').send({
      name: 'Priya Nair',
      email: 'priya@example.com',
      password: 'Password123!',
    });

    const wrongPassword = await request(app).post('/api/auth/login').send({
      email: 'priya@example.com',
      password: 'WrongPassword!',
    });

    const unknownEmail = await request(app).post('/api/auth/login').send({
      email: 'nobody@example.com',
      password: 'Password123!',
    });

    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(wrongPassword.body).toEqual(unknownEmail.body);
    expect(wrongPassword.body.error.code).toBe('UNAUTHORIZED');
    expect(wrongPassword.body.error.message).toBe('Invalid email or password');
  });

  it('rejects invalid login input types with 400 VALIDATION_ERROR', async () => {
    const app = createApp({ db: testDb.db });
    const res = await request(app).post('/api/auth/login').send({
      email: 'not-an-email',
      password: '',
    });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rate-limits excessive login attempts when rate limiting is enabled', async () => {
    const app = createApp({ db: testDb.db, authRateLimitMax: 3 });

    for (let i = 0; i < 3; i += 1) {
      const res = await request(app).post('/api/auth/login').send({
        email: 'nobody@example.com',
        password: 'Password123!',
      });
      expect(res.status).toBe(401);
    }

    const blocked = await request(app).post('/api/auth/login').send({
      email: 'nobody@example.com',
      password: 'Password123!',
    });
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe('RATE_LIMIT_EXCEEDED');
  });
});
