import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { loadEnv } from '../../src/config/env.js';
import { seedUserAndToken } from '../helpers/authHelper.js';
import { createTempTestDb, type TempTestDb } from '../helpers/testDb.js';

describe('POST /api/bookings/:id/cancel — Cycle A: Successful cancellation', () => {
  let testDb: TempTestDb;

  beforeEach(() => {
    testDb = createTempTestDb('venue-bkg-cancel-');
  });

  afterEach(() => {
    testDb.cleanup();
  });

  it('cancels a CONFIRMED booking atomically, preserves monetary fields, and restores seats', async () => {
    const env = loadEnv();
    let currentTime = new Date('2026-12-15T12:00:00.000Z');
    const app = createApp({ db: testDb.db, env, clock: () => currentTime });
    const { token: adminToken } = await seedUserAndToken(testDb.db, env, { role: 'ADMIN' });
    const { userId, token: userToken } = await seedUserAndToken(testDb.db, env, { role: 'USER' });

    const evtRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'CAN-2026-01',
        name: 'Symphony Night',
        venue: 'Grand Hall',
        category: 'CONCERT',
        eventDate: '2026-12-25T18:00:00.000Z',
        ticketPrice: 50000,
        availableSeats: 10,
      });
    const eventId = evtRes.body.event.id as string;

    const bookRes = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 3 });
    expect(bookRes.status).toBe(201);
    const bookingId = bookRes.body.booking.id as string;
    const bookingRef = bookRes.body.booking.bookingReference as string;

    // Advance clock to cancellation time (still before eventDate)
    currentTime = new Date('2026-12-16T09:30:00.000Z');

    const cancelRes = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${userToken}`);

    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.availableSeats).toBe(10);
    expect(cancelRes.body.booking).toEqual({
      id: bookingId,
      bookingReference: bookingRef,
      userId,
      eventId,
      tickets: 3,
      ticketPriceAtBooking: 50000,
      totalPrice: 150000,
      status: 'CANCELLED',
      bookedAt: '2026-12-15T12:00:00.000Z',
      cancelledAt: '2026-12-16T09:30:00.000Z',
    });

    testDb.db.close();
    const reopened = testDb.reopen();
    try {
      const evtRow = reopened
        .prepare('SELECT available_seats FROM events WHERE id = ?')
        .get(eventId) as { available_seats: number };
      expect(evtRow.available_seats).toBe(10);

      const bkgRow = reopened
        .prepare('SELECT status, cancelled_at, tickets, total_price FROM bookings WHERE id = ?')
        .get(bookingId) as {
        status: string;
        cancelled_at: string;
        tickets: number;
        total_price: number;
      };
      expect(bkgRow).toEqual({
        status: 'CANCELLED',
        cancelled_at: '2026-12-16T09:30:00.000Z',
        tickets: 3,
        total_price: 150000,
      });
    } finally {
      reopened.close();
    }
  });
});
