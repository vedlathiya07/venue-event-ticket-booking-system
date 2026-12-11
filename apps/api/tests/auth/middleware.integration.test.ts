import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { loadEnv } from '../../src/config/env.js';
import { createTempTestDb, type TempTestDb } from '../helpers/testDb.js';

function extractCookieToken(setCookieHeader: string[] | string | undefined): string {
  const raw = Array.isArray(setCookieHeader) ? setCookieHeader.join('; ') : (setCookieHeader ?? '');
  const match = raw.match(/venue_token=([^;]+)/);
  if (!match?.[1]) {
    throw new Error('Expected venue_token cookie');
  }
  return match[1];
}

describe('Auth middleware & dual JWT transport — Cycle G', () => {
  let testDb: TempTestDb;

  beforeEach(() => {
    testDb = createTempTestDb('venue-auth-mw-');
  });

  afterEach(() => {
    testDb.cleanup();
  });

  it('allows access via valid Bearer token and via valid HttpOnly cookie', async () => {
    const app = createApp({ db: testDb.db });
    const reg = await request(app).post('/api/auth/register').send({
      name: 'Rohan Das',
      email: 'rohan@example.com',
      password: 'Password123!',
    });
    const token = extractCookieToken(reg.headers['set-cookie']);

    const viaBearer = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);
    expect(viaBearer.status).toBe(200);
    expect(viaBearer.body.user.email).toBe('rohan@example.com');

    const viaCookie = await request(app)
      .get('/api/auth/me')
      .set('Cookie', [`venue_token=${token}`]);
    expect(viaCookie.status).toBe(200);
    expect(viaCookie.body.user.email).toBe('rohan@example.com');
  });

  it('rejects missing, malformed, tampered, wrongly signed, and expired tokens with 401', async () => {
    const env = loadEnv();
    const app = createApp({ db: testDb.db, env });
    const reg = await request(app).post('/api/auth/register').send({
      name: 'Rohan Das',
      email: 'rohan@example.com',
      password: 'Password123!',
    });
    const validToken = extractCookieToken(reg.headers['set-cookie']);
    const userId = reg.body.user.id as string;

    const missing = await request(app).get('/api/auth/me');
    expect(missing.status).toBe(401);

    const malformed = await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Basic abcdef');
    expect(malformed.status).toBe(401);

    const emptyBearer = await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer   ');
    expect(emptyBearer.status).toBe(401);

    const parts = validToken.split('.');
    const tampered = `${parts[0]}.${parts[1]}x.${parts[2]}`;
    const tamperedRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${tampered}`);
    expect(tamperedRes.status).toBe(401);

    const wrongSecret = jwt.sign({ sub: userId, role: 'USER' }, 'different-secret-key-1234567890', {
      expiresIn: '1h',
    });
    const wrongSecretRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${wrongSecret}`);
    expect(wrongSecretRes.status).toBe(401);

    const expired = jwt.sign({ sub: userId, role: 'USER' }, env.JWT_SECRET, {
      expiresIn: -10,
    });
    const expiredRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${expired}`);
    expect(expiredRes.status).toBe(401);
  });

  it('rejects conflicting cookie and Bearer credentials with 401 CONFLICTING_CREDENTIALS', async () => {
    const app = createApp({ db: testDb.db });

    const u1 = await request(app).post('/api/auth/register').send({
      name: 'User One',
      email: 'u1@example.com',
      password: 'Password123!',
    });
    const u2 = await request(app).post('/api/auth/register').send({
      name: 'User Two',
      email: 'u2@example.com',
      password: 'Password123!',
    });

    const token1 = extractCookieToken(u1.headers['set-cookie']);
    const token2 = extractCookieToken(u2.headers['set-cookie']);

    const res = await request(app)
      .get('/api/auth/me')
      .set('Cookie', [`venue_token=${token1}`])
      .set('Authorization', `Bearer ${token2}`);

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('CONFLICTING_CREDENTIALS');
  });

  it('enforces CSRF Origin check on cookie-authenticated state-changing requests', async () => {
    const app = createApp({ db: testDb.db });
    const reg = await request(app).post('/api/auth/register').send({
      name: 'Rohan Das',
      email: 'rohan@example.com',
      password: 'Password123!',
    });
    const token = extractCookieToken(reg.headers['set-cookie']);

    const crossOrigin = await request(app)
      .post('/api/auth/logout')
      .set('Cookie', [`venue_token=${token}`])
      .set('Origin', 'https://evil.example.com');
    expect(crossOrigin.status).toBe(403);
    expect(crossOrigin.body.error.code).toBe('CSRF_FORBIDDEN');

    const sameOrigin = await request(app)
      .post('/api/auth/logout')
      .set('Cookie', [`venue_token=${token}`])
      .set('Origin', 'http://localhost:5173');
    expect(sameOrigin.status).toBe(200);
  });
});
