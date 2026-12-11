import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { loadEnv } from '../../src/config/env.js';
import { seedUserAndToken } from '../helpers/authHelper.js';
import { createTempTestDb, type TempTestDb } from '../helpers/testDb.js';

describe('GET /api/bookings/me — Cycle J: User-scoped booking history', () => {
  let testDb: TempTestDb;

  beforeEach(() => {
    testDb = createTempTestDb('venue-bkg-me-');
  });

  afterEach(() => {
    testDb.cleanup();
  });

  it('requires authentication and returns empty array when user has no bookings', async () => {
    const env = loadEnv();
    const app = createApp({ db: testDb.db, env });
    const { token: userToken } = await seedUserAndToken(testDb.db, env, { role: 'USER' });

    expect((await request(app).get('/api/bookings/me')).status).toBe(401);

    const res = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${userToken}`);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ bookings: [] });
  });

  it('returns only own bookings newest-first, preserving historical prices, past, cancelled, and soft-deleted events', async () => {
    const env = loadEnv();
    let currentTime = new Date('2026-12-15T10:00:00.000Z');
    const app = createApp({ db: testDb.db, env, clock: () => currentTime });
    const { token: adminToken } = await seedUserAndToken(testDb.db, env, { role: 'ADMIN' });
    const { userId: user1Id, token: user1Token } = await seedUserAndToken(testDb.db, env, {
      role: 'USER',
    });
    const { token: user2Token } = await seedUserAndToken(testDb.db, env, { role: 'USER' });

    // Create two events
    const evt1 = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'MY-EVT-1',
        name: 'First Concert',
        venue: 'Hall 1',
        category: 'CONCERT',
        eventDate: '2026-12-20T18:00:00.000Z',
        ticketPrice: 40000,
        availableSeats: 50,
      });
    const evt1Id = evt1.body.event.id as string;

    const evt2 = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'MY-EVT-2',
        name: 'Soft Deleted Theatre',
        venue: 'Hall 2',
        category: 'THEATRE',
        eventDate: '2026-12-22T19:00:00.000Z',
        ticketPrice: 60000,
        availableSeats: 50,
      });
    const evt2Id = evt2.body.event.id as string;

    // User 1 books evt1 at t=10:00
    const b1 = await request(app)
      .post(`/api/events/${evt1Id}/book`)
      .set('Authorization', `Bearer ${user1Token}`)
      .send({ tickets: 2 });
    expect(b1.status).toBe(201);

    // User 2 books evt1 (must NOT appear in User 1's list)
    await request(app)
      .post(`/api/events/${evt1Id}/book`)
      .set('Authorization', `Bearer ${user2Token}`)
      .send({ tickets: 1 });

    // Admin updates evt1 ticket price -> historical booking must retain 40000 / 80000
    await request(app)
      .put(`/api/events/${evt1Id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'MY-EVT-1',
        name: 'First Concert',
        venue: 'Hall 1',
        category: 'CONCERT',
        eventDate: '2026-12-20T18:00:00.000Z',
        ticketPrice: 90000,
      });

    // Seed a cancelled booking on evt2 at t=11:00 and soft-delete evt2
    testDb.db
      .prepare(
        `INSERT INTO bookings (
          id, booking_reference, user_id, event_id, tickets,
          ticket_price_at_booking, total_price, status, booked_at, cancelled_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 'CANCELLED', ?, ?)`,
      )
      .run(
        'bkg-cancelled-1',
        'VEN-CAN01',
        user1Id,
        evt2Id,
        1,
        60000,
        60000,
        '2026-12-15T11:00:00.000Z',
        '2026-12-15T11:30:00.000Z',
      );
    await request(app)
      .delete(`/api/events/${evt2Id}`)
      .set('Authorization', `Bearer ${adminToken}`);

    // Advance clock past evt1 date so evt1 is now a past-event booking
    currentTime = new Date('2026-12-21T00:00:00.000Z');

    const res = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${user1Token}`);

    expect(res.status).toBe(200);
    expect(res.body.bookings).toHaveLength(2);

    // Newest first: bkg-cancelled-1 (11:00) then b1 (10:00)
    expect(res.body.bookings[0]).toMatchObject({
      id: 'bkg-cancelled-1',
      bookingReference: 'VEN-CAN01',
      status: 'CANCELLED',
      canCancel: false,
      tickets: 1,
      ticketPriceAtBooking: 60000,
      totalPrice: 60000,
      cancelledAt: '2026-12-15T11:30:00.000Z',
      event: {
        id: evt2Id,
        eventCode: 'MY-EVT-2',
        name: 'Soft Deleted Theatre',
        deleted: true,
      },
    });

    expect(res.body.bookings[1]).toMatchObject({
      id: b1.body.booking.id,
      status: 'CONFIRMED',
      canCancel: false, // eventDate has passed
      tickets: 2,
      ticketPriceAtBooking: 40000,
      totalPrice: 80000,
      cancelledAt: null,
      event: {
        id: evt1Id,
        eventCode: 'MY-EVT-1',
        name: 'First Concert',
        deleted: false,
      },
    });
  });
});
