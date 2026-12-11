import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { createTempTestDb, type TempTestDb } from '../helpers/testDb.js';

describe('POST /api/auth/register — Cycle A: Successful registration', () => {
  let testDb: TempTestDb;

  beforeEach(() => {
    testDb = createTempTestDb('venue-auth-reg-');
  });

  afterEach(() => {
    testDb.cleanup();
  });

  it('creates a persistent USER account, sets HttpOnly cookie, and never exposes password hash', async () => {
    const app = createApp({ db: testDb.db });

    const res = await request(app).post('/api/auth/register').send({
      name: 'Aarav Mehta',
      email: 'aarav@example.com',
      password: 'Password123!',
    });

    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({
      name: 'Aarav Mehta',
      email: 'aarav@example.com',
      role: 'USER',
    });
    expect(res.body.user.id).toEqual(expect.any(String));
    expect(res.body.user.passwordHash).toBeUndefined();
    expect(res.body.user.password_hash).toBeUndefined();
    expect(res.body.user.password).toBeUndefined();

    const setCookie = res.headers['set-cookie'];
    expect(setCookie).toBeDefined();
    expect(String(setCookie)).toContain('venue_token=');
    expect(String(setCookie)).toContain('HttpOnly');

    // Verify persistence across a fresh database connection
    testDb.db.close();
    const reopened = testDb.reopen();
    try {
      const row = reopened
        .prepare('SELECT id, name, email, password_hash, role FROM users WHERE email = ?')
        .get('aarav@example.com') as
        | { id: string; name: string; email: string; password_hash: string; role: string }
        | undefined;

      expect(row).toBeDefined();
      expect(row?.name).toBe('Aarav Mehta');
      expect(row?.role).toBe('USER');
      expect(row?.password_hash).not.toBe('Password123!');
    } finally {
      reopened.close();
    }
  });
});
