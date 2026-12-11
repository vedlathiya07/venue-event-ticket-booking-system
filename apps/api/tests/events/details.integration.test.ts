import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { loadEnv } from '../../src/config/env.js';
import { seedUserAndToken } from '../helpers/authHelper.js';
import { createTempTestDb, type TempTestDb } from '../helpers/testDb.js';

describe('GET /api/events/:id — Event details', () => {
  let testDb: TempTestDb;

  beforeEach(() => {
    testDb = createTempTestDb('venue-evt-details-');
  });

  afterEach(() => {
    testDb.cleanup();
  });

  it('requires authentication and returns active event details including sold-out events', async () => {
    const env = loadEnv();
    const fixedNow = () => new Date('2026-12-15T12:00:00.000Z');
    const app = createApp({ db: testDb.db, env, clock: fixedNow });
    const { token: userToken } = await seedUserAndToken(testDb.db, env, { role: 'USER' });

    const ts = '2026-12-10T00:00:00.000Z';
    testDb.db
      .prepare(
        `INSERT INTO events (
          id, event_code, name, venue, category, description,
          event_date, ticket_price, available_seats, deleted_at, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        'evt-soldout',
        'WKS-2026-CLAY',
        'Stoneware Workshop',
        'Kiln Studio, Ahmedabad',
        'WORKSHOP',
        'Hands-on pottery intensive.',
        '2026-12-20T05:30:00.000Z',
        149900,
        0,
        null,
        ts,
        ts,
      );

    const unauth = await request(app).get('/api/events/evt-soldout');
    expect(unauth.status).toBe(401);

    const res = await request(app)
      .get('/api/events/evt-soldout')
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.status).toBe(200);
    expect(res.body.event).toMatchObject({
      id: 'evt-soldout',
      eventCode: 'WKS-2026-CLAY',
      name: 'Stoneware Workshop',
      venue: 'Kiln Studio, Ahmedabad',
      category: 'WORKSHOP',
      description: 'Hands-on pottery intensive.',
      ticketPrice: 149900,
      availableSeats: 0,
    });
  });

  it('returns 404 for nonexistent or soft-deleted events while preserving /api/events/search', async () => {
    const env = loadEnv();
    const fixedNow = () => new Date('2026-12-15T12:00:00.000Z');
    const app = createApp({ db: testDb.db, env, clock: fixedNow });
    const { token: userToken } = await seedUserAndToken(testDb.db, env, { role: 'USER' });

    const ts = '2026-12-10T00:00:00.000Z';
    testDb.db
      .prepare(
        `INSERT INTO events (
          id, event_code, name, venue, category, description,
          event_date, ticket_price, available_seats, deleted_at, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, NULL, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        'evt-deleted',
        'DEL-1',
        'Deleted Show',
        'Old Hall',
        'THEATRE',
        '2026-12-22T14:00:00.000Z',
        50000,
        10,
        ts,
        ts,
        ts,
      );

    const missingRes = await request(app)
      .get('/api/events/does-not-exist')
      .set('Authorization', `Bearer ${userToken}`);
    expect(missingRes.status).toBe(404);
    expect(missingRes.body.error.code).toBe('EVENT_NOT_FOUND');

    const deletedRes = await request(app)
      .get('/api/events/evt-deleted')
      .set('Authorization', `Bearer ${userToken}`);
    expect(deletedRes.status).toBe(404);
    expect(deletedRes.body.error.code).toBe('EVENT_NOT_FOUND');

    const searchRes = await request(app)
      .get('/api/events/search')
      .set('Authorization', `Bearer ${userToken}`);
    expect(searchRes.status).toBe(200);
    expect(searchRes.body).toEqual({ events: [] });
  });
});
