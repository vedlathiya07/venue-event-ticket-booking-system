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
