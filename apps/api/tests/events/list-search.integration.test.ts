import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { loadEnv } from '../../src/config/env.js';
import { seedUserAndToken } from '../helpers/authHelper.js';
import { createTempTestDb, type TempTestDb } from '../helpers/testDb.js';

describe('GET /api/events — Cycle E: Upcoming-event listing', () => {
  let testDb: TempTestDb;

  beforeEach(() => {
    testDb = createTempTestDb('venue-evt-list-');
  });

  afterEach(() => {
    testDb.cleanup();
  });

  it('requires authentication and returns empty array when no upcoming events exist', async () => {
    const env = loadEnv();
    const fixedNow = () => new Date('2026-12-15T12:00:00.000Z');
    const app = createApp({ db: testDb.db, env, clock: fixedNow });
    const { token: userToken } = await seedUserAndToken(testDb.db, env, { role: 'USER' });

    const unauth = await request(app).get('/api/events');
    expect(unauth.status).toBe(401);

    const res = await request(app)
      .get('/api/events')
      .set('Authorization', `Bearer ${userToken}`);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ events: [] });
  });

  it('returns only non-deleted upcoming events sorted chronologically, including sold-out events', async () => {
    const env = loadEnv();
    const fixedNow = () => new Date('2026-12-15T12:00:00.000Z');
    const app = createApp({ db: testDb.db, env, clock: fixedNow });
    const { token: userToken } = await seedUserAndToken(testDb.db, env, { role: 'USER' });

    const insert = testDb.db.prepare(`
      INSERT INTO events (
        id, event_code, name, venue, category, description,
        event_date, ticket_price, available_seats, deleted_at, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, NULL, ?, ?, ?, ?, ?, ?)
    `);

    const ts = '2026-12-10T00:00:00.000Z';
    // Past event -> excluded
    insert.run('evt-past', 'PAST-1', 'Past Show', 'Hall', 'CONCERT', '2026-12-15T11:59:59.000Z', 10000, 10, null, ts, ts);
    // Exact current time -> excluded
    insert.run('evt-now', 'NOW-1', 'Starting Now', 'Hall', 'CONCERT', '2026-12-15T12:00:00.000Z', 10000, 10, null, ts, ts);
    // Soft-deleted future event -> excluded
    insert.run('evt-del', 'DEL-1', 'Deleted Show', 'Hall', 'CONCERT', '2026-12-20T18:00:00.000Z', 10000, 10, ts, ts, ts);
    // Upcoming later
    insert.run('evt-b', 'EVT-B', 'Later Concert', 'Hall B', 'CONCERT', '2026-12-22T18:00:00.000Z', 20000, 50, null, ts, ts);
    // Upcoming earlier & sold out -> included!
    insert.run('evt-a', 'EVT-A', 'Sold Out Summit', 'Hall A', 'CONFERENCE', '2026-12-18T09:00:00.000Z', 30000, 0, null, ts, ts);

    const res = await request(app)
      .get('/api/events')
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.status).toBe(200);
    expect(res.body.events.map((e: { id: string }) => e.id)).toEqual(['evt-a', 'evt-b']);
    expect(res.body.events[0].availableSeats).toBe(0);
  });
});
