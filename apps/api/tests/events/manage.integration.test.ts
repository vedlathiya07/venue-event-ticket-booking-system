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

describe('POST /api/events/:id/add-seats — Cycle I: Atomic seat additions', () => {
  let testDb: TempTestDb;

  beforeEach(() => {
    testDb = createTempTestDb('venue-evt-seats-');
  });

  afterEach(() => {
    testDb.cleanup();
  });

  it('atomically increments seats for sold-out and concurrent requests, and rejects invalid/started/deleted events', async () => {
    const env = loadEnv();
    const fixedNow = () => new Date('2026-12-15T12:00:00.000Z');
    const app = createApp({ db: testDb.db, env, clock: fixedNow });
    const { token: adminToken } = await seedUserAndToken(testDb.db, env, { role: 'ADMIN' });
    const { token: userToken } = await seedUserAndToken(testDb.db, env, { role: 'USER' });

    const soldOut = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'SEAT-2026-01',
        name: 'Sold Out Event',
        venue: 'Hall A',
        category: 'CONCERT',
        eventDate: '2026-12-25T18:00:00.000Z',
        ticketPrice: 40000,
        availableSeats: 0,
      });
    const eventId = soldOut.body.event.id as string;

    // Auth & RBAC
    expect((await request(app).post(`/api/events/${eventId}/add-seats`).send({ seats: 10 })).status).toBe(401);
    expect(
      (
        await request(app)
          .post(`/api/events/${eventId}/add-seats`)
          .set('Authorization', `Bearer ${userToken}`)
          .send({ seats: 10 })
      ).status,
    ).toBe(403);

    // Invalid seat quantities -> 400
    for (const bad of [{}, { seats: 0 }, { seats: -5 }, { seats: 2.5 }, { seats: '10' }]) {
      const res = await request(app)
        .post(`/api/events/${eventId}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send(bad);
      expect(res.status).toBe(400);
    }

    // Add 50 seats to sold-out event -> 200, availableSeats = 50
    const added = await request(app)
      .post(`/api/events/${eventId}/add-seats`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 50 });
    expect(added.status).toBe(200);
    expect(added.body.event.availableSeats).toBe(50);

    // Concurrent seat additions across two DB connections (+10 and +15 => 75)
    const db2 = testDb.reopen();
    try {
      const app2 = createApp({ db: db2, env, clock: fixedNow });
      const [r1, r2] = await Promise.all([
        request(app)
          .post(`/api/events/${eventId}/add-seats`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send({ seats: 10 }),
        request(app2)
          .post(`/api/events/${eventId}/add-seats`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send({ seats: 15 }),
      ]);
      expect(r1.status).toBe(200);
      expect(r2.status).toBe(200);

      const row = testDb.db
        .prepare('SELECT available_seats FROM events WHERE id = ?')
        .get(eventId) as { available_seats: number };
      expect(row.available_seats).toBe(75);
    } finally {
      db2.close();
    }

    // Missing event -> 404
    const missing = await request(app)
      .post('/api/events/no-such-id/add-seats')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 10 });
    expect(missing.status).toBe(404);

    // Started event -> 409 EVENT_ALREADY_STARTED
    const started = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'SEAT-2026-PAST',
        name: 'Started Event',
        venue: 'Hall B',
        category: 'CONCERT',
        eventDate: '2026-12-15T12:00:00.000Z',
        ticketPrice: 20000,
        availableSeats: 10,
      });
    const startedRes = await request(app)
      .post(`/api/events/${started.body.event.id}/add-seats`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 10 });
    expect(startedRes.status).toBe(409);
    expect(startedRes.body.error.code).toBe('EVENT_ALREADY_STARTED');
  });

  it('prevents add-seats from creating an un-cancellable safe-integer overflow state', async () => {
    const env = loadEnv();
    const fixedNow = () => new Date('2026-12-15T12:00:00.000Z');
    const app = createApp({ db: testDb.db, env, clock: fixedNow });
    const { token: adminToken } = await seedUserAndToken(testDb.db, env, { role: 'ADMIN' });
    const { token: userToken } = await seedUserAndToken(testDb.db, env, { role: 'USER' });

    const evt = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'SEAT-CAP-01',
        name: 'Capacity Guard Event',
        venue: 'Hall',
        category: 'CONCERT',
        eventDate: '2026-12-25T18:00:00.000Z',
        ticketPrice: 1000,
        availableSeats: Number.MAX_SAFE_INTEGER - 10,
      });
    const eventId = evt.body.event.id as string;

    const bookRes = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 5 });
    expect(bookRes.status).toBe(201);

    // Adding 12 seats would make available(MAX-3) + confirmed(5) > MAX_SAFE_INTEGER
    const overflowRes = await request(app)
      .post(`/api/events/${eventId}/add-seats`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 12 });
    expect(overflowRes.status).toBe(400);
    expect(overflowRes.body.error.code).toBe('INVENTORY_OUT_OF_RANGE');

    // Adding 10 seats fits within MAX_SAFE_INTEGER total capacity
    const safeRes = await request(app)
      .post(`/api/events/${eventId}/add-seats`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 10 });
    expect(safeRes.status).toBe(200);

    // Subsequent cancellation restores all 5 seats safely
    const cancelRes = await request(app)
      .post(`/api/bookings/${bookRes.body.booking.id}/cancel`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.availableSeats).toBe(Number.MAX_SAFE_INTEGER);
  });
});
