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
});
