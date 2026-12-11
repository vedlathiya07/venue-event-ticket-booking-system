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

describe('POST /api/auth/register — Cycle B: Validation', () => {
  let testDb: TempTestDb;

  beforeEach(() => {
    testDb = createTempTestDb('venue-auth-val-');
  });

  afterEach(() => {
    testDb.cleanup();
  });

  it('rejects missing required fields with 400 and fieldErrors', async () => {
    const app = createApp({ db: testDb.db });
    const res = await request(app).post('/api/auth/register').send({});

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.fieldErrors).toBeDefined();
  });

  it('rejects invalid email, whitespace name, short password, and non-string field types', async () => {
    const app = createApp({ db: testDb.db });

    const invalidEmail = await request(app).post('/api/auth/register').send({
      name: 'Aarav',
      email: 'not-an-email',
      password: 'Password123!',
    });
    expect(invalidEmail.status).toBe(400);
    expect(invalidEmail.body.error.fieldErrors.email).toBeDefined();

    const emptyName = await request(app).post('/api/auth/register').send({
      name: '   ',
      email: 'aarav@example.com',
      password: 'Password123!',
    });
    expect(emptyName.status).toBe(400);
    expect(emptyName.body.error.fieldErrors.name).toBeDefined();

    const weakPassword = await request(app).post('/api/auth/register').send({
      name: 'Aarav',
      email: 'aarav@example.com',
      password: '123',
    });
    expect(weakPassword.status).toBe(400);
    expect(weakPassword.body.error.fieldErrors.password).toBeDefined();

    const wrongType = await request(app).post('/api/auth/register').send({
      name: 123,
      email: 456,
      password: true,
    });
    expect(wrongType.status).toBe(400);
    expect(wrongType.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects passwords exceeding bcrypt 72 UTF-8 byte limit (including multibyte Unicode)', async () => {
    const app = createApp({ db: testDb.db });

    // 73 ASCII bytes
    const tooLongAscii = await request(app).post('/api/auth/register').send({
      name: 'Aarav',
      email: 'long@example.com',
      password: 'a'.repeat(73),
    });
    expect(tooLongAscii.status).toBe(400);
    expect(tooLongAscii.body.error.fieldErrors.password).toBeDefined();

    // 25 4-byte emojis = 100 UTF-8 bytes (< 72 characters, > 72 bytes)
    const tooLongUnicode = await request(app).post('/api/auth/register').send({
      name: 'Aarav',
      email: 'emoji@example.com',
      password: '🔐'.repeat(25),
    });
    expect(tooLongUnicode.status).toBe(400);
    expect(tooLongUnicode.body.error.fieldErrors.password).toBeDefined();
  });

  it('rejects malformed JSON request body with 400 INVALID_JSON', async () => {
    const app = createApp({ db: testDb.db });
    const res = await request(app)
      .post('/api/auth/register')
      .set('Content-Type', 'application/json')
      .send('{"name": "Aarav",');

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_JSON');
  });
});

describe('POST /api/auth/register — Cycle C: Email uniqueness & normalization', () => {
  let testDb: TempTestDb;

  beforeEach(() => {
    testDb = createTempTestDb('venue-auth-uniq-');
  });

  afterEach(() => {
    testDb.cleanup();
  });

  it('rejects duplicate email regardless of casing or surrounding whitespace with 409', async () => {
    const app = createApp({ db: testDb.db });

    const first = await request(app).post('/api/auth/register').send({
      name: 'Aarav',
      email: 'aarav@example.com',
      password: 'Password123!',
    });
    expect(first.status).toBe(201);

    const second = await request(app).post('/api/auth/register').send({
      name: 'Aarav Duplicate',
      email: '  AARAV@Example.COM ',
      password: 'Password123!',
    });
    expect(second.status).toBe(409);
    expect(second.body.error.code).toBe('EMAIL_ALREADY_EXISTS');
  });

  it('prevents duplicate accounts when concurrent registration requests arrive', async () => {
    const app = createApp({ db: testDb.db });

    const [r1, r2] = await Promise.all([
      request(app).post('/api/auth/register').send({
        name: 'User One',
        email: 'race@example.com',
        password: 'Password123!',
      }),
      request(app).post('/api/auth/register').send({
        name: 'User Two',
        email: 'RACE@example.com',
        password: 'Password123!',
      }),
    ]);

    const statuses = [r1.status, r2.status].sort();
    expect(statuses).toEqual([201, 409]);
  });
});
