import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { loadEnv } from '../../src/config/env.js';
import { seedUserAndToken } from '../helpers/authHelper.js';
import { createTempTestDb, type TempTestDb } from '../helpers/testDb.js';

describe('PUT /api/events/:id — Cycle G: Event updates', () => {
  let testDb: TempTestDb;

  beforeEach(() => {
    testDb = createTempTestDb('venue-evt-upd-');
  });

  afterEach(() => {
    testDb.cleanup();
  });

  it('allows ADMIN to update details, retains own code, preserves seats & historical bookings, and rejects conflicts', async () => {
    const env = loadEnv();
    const app = createApp({ db: testDb.db, env });
    const { token: adminToken } = await seedUserAndToken(testDb.db, env, { role: 'ADMIN' });
    const { userId, token: userToken } = await seedUserAndToken(testDb.db, env, { role: 'USER' });

    const created1 = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'UPD-2026-01',
        name: 'Original Name',
        venue: 'Original Venue',
        category: 'CONCERT',
        eventDate: '2026-12-25T18:00:00.000Z',
        ticketPrice: 40000,
        availableSeats: 75,
      });
    const eventId1 = created1.body.event.id as string;

    await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'UPD-2026-02',
        name: 'Other Event',
        venue: 'Other Venue',
        category: 'SPORTS',
        eventDate: '2026-12-26T18:00:00.000Z',
        ticketPrice: 50000,
        availableSeats: 50,
      });

    // Seed a historical booking on eventId1 to verify price changes do not mutate it
    const now = new Date().toISOString();
    testDb.db
      .prepare(
        `INSERT INTO bookings (
          id, booking_reference, user_id, event_id, tickets,
          ticket_price_at_booking, total_price, status, booked_at, cancelled_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 'CONFIRMED', ?, NULL)`,
      )
      .run('bkg-hist-1', 'VEN-HIST01', userId, eventId1, 2, 40000, 80000, now);

    // Normal user rejected -> 403
    const forbiddenRes = await request(app)
      .put(`/api/events/${eventId1}`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        eventCode: 'UPD-2026-01',
        name: 'Hacked',
        venue: 'Hacked',
        category: 'CONCERT',
        eventDate: '2026-12-25T18:00:00.000Z',
        ticketPrice: 1000,
      });
    expect(forbiddenRes.status).toBe(403);

    // Nonexistent event -> 404
    const missingRes = await request(app)
      .put('/api/events/nonexistent-id')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'UPD-2026-99',
        name: 'Updated Name',
        venue: 'Updated Venue',
        category: 'THEATRE',
        eventDate: '2026-12-28T19:00:00.000Z',
        ticketPrice: 55000,
      });
    expect(missingRes.status).toBe(404);
    expect(missingRes.body.error.code).toBe('EVENT_NOT_FOUND');

    // Conflict with another event's code -> 409
    const conflictRes = await request(app)
      .put(`/api/events/${eventId1}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'upd-2026-02',
        name: 'Updated Name',
        venue: 'Updated Venue',
        category: 'THEATRE',
        eventDate: '2026-12-28T19:00:00.000Z',
        ticketPrice: 55000,
      });
    expect(conflictRes.status).toBe(409);
    expect(conflictRes.body.error.code).toBe('EVENT_CODE_ALREADY_EXISTS');

    // Valid update retaining own code (case-normalized) & attempting to pass availableSeats (ignored)
    const okRes = await request(app)
      .put(`/api/events/${eventId1}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'upd-2026-01',
        name: 'Updated Name',
        venue: 'Updated Venue',
        category: 'THEATRE',
        description: 'New description',
        eventDate: '2026-12-28T19:00:00.000Z',
        ticketPrice: 55000,
        availableSeats: 999,
      });

    expect(okRes.status).toBe(200);
    expect(okRes.body.event).toMatchObject({
      id: eventId1,
      eventCode: 'UPD-2026-01',
      name: 'Updated Name',
      venue: 'Updated Venue',
      category: 'THEATRE',
      description: 'New description',
      eventDate: '2026-12-28T19:00:00.000Z',
      ticketPrice: 55000,
      availableSeats: 75, // unchanged!
    });

    // Historical booking price remains untouched
    const histBooking = testDb.db
      .prepare('SELECT ticket_price_at_booking, total_price FROM bookings WHERE id = ?')
      .get('bkg-hist-1') as { ticket_price_at_booking: number; total_price: number };
    expect(histBooking).toEqual({ ticket_price_at_booking: 40000, total_price: 80000 });
  });
});

describe('DELETE /api/events/:id — Cycle H: Safe soft deletion', () => {
  let testDb: TempTestDb;

  beforeEach(() => {
    testDb = createTempTestDb('venue-evt-del-');
  });

  afterEach(() => {
    testDb.cleanup();
  });

  it('soft-deletes eligible event, hides from listing/search, rejects repeat delete, and preserves code uniqueness', async () => {
    const env = loadEnv();
    const fixedNow = () => new Date('2026-12-15T12:00:00.000Z');
    const app = createApp({ db: testDb.db, env, clock: fixedNow });
    const { token: adminToken } = await seedUserAndToken(testDb.db, env, { role: 'ADMIN' });
    const { token: userToken } = await seedUserAndToken(testDb.db, env, { role: 'USER' });

    const created = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'DEL-2026-01',
        name: 'Deletable Event',
        venue: 'Hall A',
        category: 'CONCERT',
        eventDate: '2026-12-25T18:00:00.000Z',
        ticketPrice: 25000,
        availableSeats: 40,
      });
    const eventId = created.body.event.id as string;

    // Normal user -> 403
    const forbidden = await request(app)
      .delete(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(forbidden.status).toBe(403);

    // Nonexistent -> 404
    const missing = await request(app)
      .delete('/api/events/no-such-event')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(missing.status).toBe(404);
    expect(missing.body.error.code).toBe('EVENT_NOT_FOUND');

    // Admin deletes -> 204
    const del = await request(app)
      .delete(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(del.status).toBe(204);

    // Repeated delete -> 404
    const repeat = await request(app)
      .delete(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(repeat.status).toBe(404);

    // Hidden from listing & search
    const listRes = await request(app)
      .get('/api/events')
      .set('Authorization', `Bearer ${userToken}`);
    expect(listRes.body.events).toEqual([]);

    const searchRes = await request(app)
      .get('/api/events/search?name=Deletable')
      .set('Authorization', `Bearer ${userToken}`);
    expect(searchRes.body.events).toEqual([]);

    // Event code remains reserved
    const reuse = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'DEL-2026-01',
        name: 'Reused Code',
        venue: 'Hall B',
        category: 'CONCERT',
        eventDate: '2026-12-28T18:00:00.000Z',
        ticketPrice: 25000,
        availableSeats: 40,
      });
    expect(reuse.status).toBe(409);
  });

  it('rejects deletion when event has CONFIRMED future bookings, but allows when only CANCELLED', async () => {
    const env = loadEnv();
    const fixedNow = () => new Date('2026-12-15T12:00:00.000Z');
    const app = createApp({ db: testDb.db, env, clock: fixedNow });
    const { token: adminToken } = await seedUserAndToken(testDb.db, env, { role: 'ADMIN' });
    const { userId } = await seedUserAndToken(testDb.db, env, { role: 'USER' });

    const created = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'DEL-2026-BKG',
        name: 'Booked Event',
        venue: 'Hall C',
        category: 'THEATRE',
        eventDate: '2026-12-25T18:00:00.000Z',
        ticketPrice: 30000,
        availableSeats: 20,
      });
    const eventId = created.body.event.id as string;

    const now = '2026-12-15T12:00:00.000Z';
    testDb.db
      .prepare(
        `INSERT INTO bookings (
          id, booking_reference, user_id, event_id, tickets,
          ticket_price_at_booking, total_price, status, booked_at, cancelled_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 'CONFIRMED', ?, NULL)`,
      )
      .run('bkg-active-1', 'VEN-ACT01', userId, eventId, 2, 30000, 60000, now);

    const blocked = await request(app)
      .delete(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(blocked.status).toBe(409);
    expect(blocked.body.error.code).toBe('EVENT_HAS_ACTIVE_BOOKINGS');

    // Cancel the booking; now soft-deletion succeeds while preserving booking history
    testDb.db
      .prepare("UPDATE bookings SET status = 'CANCELLED', cancelled_at = ? WHERE id = ?")
      .run(now, 'bkg-active-1');

    const allowed = await request(app)
      .delete(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(allowed.status).toBe(204);

    const preserved = testDb.db
      .prepare('SELECT status FROM bookings WHERE id = ?')
      .get('bkg-active-1') as { status: string } | undefined;
    expect(preserved?.status).toBe('CANCELLED');
  });
});
