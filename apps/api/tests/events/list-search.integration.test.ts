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

describe('GET /api/events/search — Cycle F: Event search & filtering', () => {
  let testDb: TempTestDb;

  beforeEach(() => {
    testDb = createTempTestDb('venue-evt-search-');
  });

  afterEach(() => {
    testDb.cleanup();
  });

  function seedSearchEvents() {
    const insert = testDb.db.prepare(`
      INSERT INTO events (
        id, event_code, name, venue, category, description,
        event_date, ticket_price, available_seats, deleted_at, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, NULL, ?, ?, ?, ?, ?, ?)
    `);
    const ts = '2026-12-10T00:00:00.000Z';

    insert.run('e1', 'C1', 'Indie Acoustic Night', 'Botanical Hall, Bengaluru', 'CONCERT', '2026-12-20T18:00:00.000Z', 45000, 100, null, ts, ts);
    insert.run('e2', 'C2', '100% Pure Jazz', 'Blue Note, Mumbai', 'CONCERT', '2026-12-25T19:00:00.000Z', 90000, 50, null, ts, ts);
    insert.run('e3', 'C3', 'Craftsperson Summit', 'Civic Hall, Pune', 'CONFERENCE', '2026-12-22T09:00:00.000Z', 120000, 80, null, ts, ts);
    insert.run('e4', 'C4', 'Past Acoustic Night', 'Botanical Hall, Bengaluru', 'CONCERT', '2026-12-14T18:00:00.000Z', 45000, 100, null, ts, ts);
    insert.run('e5', 'C5', 'Deleted Acoustic', 'Botanical Hall, Bengaluru', 'CONCERT', '2026-12-21T18:00:00.000Z', 45000, 100, ts, ts, ts);
  }

  it('filters by name, venue, category, date range, price range, and combined AND filters', async () => {
    const env = loadEnv();
    const fixedNow = () => new Date('2026-12-15T12:00:00.000Z');
    const app = createApp({ db: testDb.db, env, clock: fixedNow });
    const { token: userToken } = await seedUserAndToken(testDb.db, env, { role: 'USER' });
    seedSearchEvents();

    // Case-insensitive name (excludes past & deleted)
    const byName = await request(app)
      .get('/api/events/search?name=acoustic')
      .set('Authorization', `Bearer ${userToken}`);
    expect(byName.status).toBe(200);
    expect(byName.body.events.map((e: { id: string }) => e.id)).toEqual(['e1']);

    // Literal LIKE wildcard escaping (%)
    const byPercent = await request(app)
      .get('/api/events/search?name=100%25')
      .set('Authorization', `Bearer ${userToken}`);
    expect(byPercent.status).toBe(200);
    expect(byPercent.body.events.map((e: { id: string }) => e.id)).toEqual(['e2']);

    // Venue + Category
    const byVenueCat = await request(app)
      .get('/api/events/search?venue=pune&category=conference')
      .set('Authorization', `Bearer ${userToken}`);
    expect(byVenueCat.status).toBe(200);
    expect(byVenueCat.body.events.map((e: { id: string }) => e.id)).toEqual(['e3']);

    // Date range & Price range (inclusive)
    const byRanges = await request(app)
      .get('/api/events/search?startDate=2026-12-20T18:00:00.000Z&endDate=2026-12-25T19:00:00.000Z&minPrice=45000&maxPrice=90000')
      .set('Authorization', `Bearer ${userToken}`);
    expect(byRanges.status).toBe(200);
    expect(byRanges.body.events.map((e: { id: string }) => e.id)).toEqual(['e1', 'e2']);

    // No matches -> empty array
    const noMatch = await request(app)
      .get('/api/events/search?name=nonexistent')
      .set('Authorization', `Bearer ${userToken}`);
    expect(noMatch.status).toBe(200);
    expect(noMatch.body).toEqual({ events: [] });
  });

  it('rejects invalid date ranges, inverted price ranges, and invalid filter values with 400', async () => {
    const env = loadEnv();
    const app = createApp({ db: testDb.db, env });
    const { token: userToken } = await seedUserAndToken(testDb.db, env, { role: 'USER' });

    const invertedDates = await request(app)
      .get('/api/events/search?startDate=2026-12-25T00:00:00.000Z&endDate=2026-12-20T00:00:00.000Z')
      .set('Authorization', `Bearer ${userToken}`);
    expect(invertedDates.status).toBe(400);

    const invertedPrices = await request(app)
      .get('/api/events/search?minPrice=50000&maxPrice=10000')
      .set('Authorization', `Bearer ${userToken}`);
    expect(invertedPrices.status).toBe(400);

    const badPrice = await request(app)
      .get('/api/events/search?minPrice=-5')
      .set('Authorization', `Bearer ${userToken}`);
    expect(badPrice.status).toBe(400);
  });
});
