import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { loadEnv } from '../../src/config/env.js';
import { seedUserAndToken } from '../helpers/authHelper.js';
import { createTempTestDb, type TempTestDb } from '../helpers/testDb.js';

describe('POST /api/events — Cycle A: Admin event creation', () => {
  let testDb: TempTestDb;

  beforeEach(() => {
    testDb = createTempTestDb('venue-evt-create-');
  });

  afterEach(() => {
    testDb.cleanup();
  });

  it('allows ADMIN to create and persist an event in SQLite', async () => {
    const env = loadEnv();
    const app = createApp({ db: testDb.db, env });
    const { token: adminToken } = await seedUserAndToken(testDb.db, env, { role: 'ADMIN' });

    const payload = {
      eventCode: 'CON-2026-INDIE',
      name: 'Greenhouse Sessions',
      venue: 'Botanical Amphitheatre, Bengaluru',
      category: 'CONCERT',
      description: 'Intimate acoustic evening.',
      eventDate: '2026-12-25T18:00:00.000Z',
      ticketPrice: 45000,
      availableSeats: 120,
    };

    const res = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(payload);

    expect(res.status).toBe(201);
    expect(res.body.event).toMatchObject({
      eventCode: 'CON-2026-INDIE',
      name: 'Greenhouse Sessions',
      venue: 'Botanical Amphitheatre, Bengaluru',
      category: 'CONCERT',
      description: 'Intimate acoustic evening.',
      eventDate: '2026-12-25T18:00:00.000Z',
      ticketPrice: 45000,
      availableSeats: 120,
    });
    expect(res.body.event.id).toEqual(expect.any(String));
    expect(res.body.event.createdAt).toEqual(expect.any(String));
    expect(res.body.event.updatedAt).toEqual(expect.any(String));

    testDb.db.close();
    const reopened = testDb.reopen();
    try {
      const row = reopened
        .prepare('SELECT event_code, ticket_price, available_seats FROM events WHERE id = ?')
        .get(res.body.event.id) as
        | { event_code: string; ticket_price: number; available_seats: number }
        | undefined;
      expect(row).toEqual({
        event_code: 'CON-2026-INDIE',
        ticket_price: 45000,
        available_seats: 120,
      });
    } finally {
      reopened.close();
    }
  });

  it('rejects unauthenticated (401), normal USER (403), and forged ADMIN claim (403)', async () => {
    const env = loadEnv();
    const app = createApp({ db: testDb.db, env });
    const { userId, token: userToken } = await seedUserAndToken(testDb.db, env, { role: 'USER' });
    const forgedToken = jwt.sign({ sub: userId, role: 'ADMIN' }, env.JWT_SECRET, {
      expiresIn: '1h',
    });

    const payload = {
      eventCode: 'CON-2026-RBAC',
      name: 'RBAC Event',
      venue: 'Hall A',
      category: 'CONCERT',
      eventDate: '2026-12-25T18:00:00.000Z',
      ticketPrice: 10000,
      availableSeats: 50,
    };

    const unauth = await request(app).post('/api/events').send(payload);
    expect(unauth.status).toBe(401);

    const normalUser = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${userToken}`)
      .send(payload);
    expect(normalUser.status).toBe(403);

    const forged = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${forgedToken}`)
      .send(payload);
    expect(forged.status).toBe(403);
  });
});

describe('POST /api/events — Cycle C: Input validation & normalization', () => {
  let testDb: TempTestDb;

  beforeEach(() => {
    testDb = createTempTestDb('venue-evt-val-');
  });

  afterEach(() => {
    testDb.cleanup();
  });

  it('rejects invalid event payloads with 400 without modifying database state', async () => {
    const env = loadEnv();
    const app = createApp({ db: testDb.db, env });
    const { token: adminToken } = await seedUserAndToken(testDb.db, env, { role: 'ADMIN' });

    const invalidCases = [
      {},
      {
        eventCode: '   ',
        name: 'Valid Name',
        venue: 'Valid Venue',
        category: 'CONCERT',
        eventDate: '2026-12-25T18:00:00.000Z',
        ticketPrice: 10000,
        availableSeats: 10,
      },
      {
        eventCode: 'EVT-1',
        name: 'Valid Name',
        venue: 'Valid Venue',
        category: 'INVALID_CAT',
        eventDate: '2026-12-25T18:00:00.000Z',
        ticketPrice: 10000,
        availableSeats: 10,
      },
      {
        eventCode: 'EVT-2',
        name: 'Valid Name',
        venue: 'Valid Venue',
        category: 'CONCERT',
        eventDate: 'not-a-date',
        ticketPrice: 10000,
        availableSeats: 10,
      },
      {
        eventCode: 'EVT-3',
        name: 'Valid Name',
        venue: 'Valid Venue',
        category: 'CONCERT',
        eventDate: '2026-12-25T18:00:00.000Z',
        ticketPrice: -100,
        availableSeats: 10,
      },
      {
        eventCode: 'EVT-4',
        name: 'Valid Name',
        venue: 'Valid Venue',
        category: 'CONCERT',
        eventDate: '2026-12-25T18:00:00.000Z',
        ticketPrice: 99.5,
        availableSeats: 10,
      },
      {
        eventCode: 'EVT-5',
        name: 'Valid Name',
        venue: 'Valid Venue',
        category: 'CONCERT',
        eventDate: '2026-12-25T18:00:00.000Z',
        ticketPrice: 10000,
        availableSeats: -1,
      },
      {
        eventCode: 'EVT-6',
        name: 'Valid Name',
        venue: 'Valid Venue',
        category: 'CONCERT',
        eventDate: '2026-12-25T18:00:00.000Z',
        ticketPrice: 10000,
        availableSeats: 5.5,
      },
      {
        eventCode: 'EVT-7',
        name: 'Valid Name',
        venue: 'Valid Venue',
        category: 'CONCERT',
        eventDate: '2026-12-25T18:00:00.000Z',
        ticketPrice: Number.MAX_SAFE_INTEGER + 1,
        availableSeats: 10,
      },
    ];

    for (const payload of invalidCases) {
      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(payload);
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    }

    const count = testDb.db.prepare('SELECT COUNT(*) AS cnt FROM events').get() as { cnt: number };
    expect(count.cnt).toBe(0);
  });

  it('trims and normalizes eventCode, category, and UTC eventDate', async () => {
    const env = loadEnv();
    const app = createApp({ db: testDb.db, env });
    const { token: adminToken } = await seedUserAndToken(testDb.db, env, { role: 'ADMIN' });

    const res = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: '  con-2026-norm  ',
        name: '  Normalized Event  ',
        venue: '  Main Hall  ',
        category: 'concert',
        eventDate: '2026-12-25T23:30:00+05:30',
        ticketPrice: 0,
        availableSeats: 0,
      });

    expect(res.status).toBe(201);
    expect(res.body.event).toMatchObject({
      eventCode: 'CON-2026-NORM',
      name: 'Normalized Event',
      venue: 'Main Hall',
      category: 'CONCERT',
      eventDate: '2026-12-25T18:00:00.000Z',
      ticketPrice: 0,
      availableSeats: 0,
    });
  });
});
