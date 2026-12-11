import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { loadEnv } from '../../src/config/env.js';
import { seedUserAndToken } from '../helpers/authHelper.js';
import { createTempTestDb, type TempTestDb } from '../helpers/testDb.js';

describe('POST /api/events/:id/book — Cycle A: Successful booking', () => {
  let testDb: TempTestDb;

  beforeEach(() => {
    testDb = createTempTestDb('venue-bkg-book-');
  });

  afterEach(() => {
    testDb.cleanup();
  });

  it('creates a CONFIRMED booking atomically, deducts seats, and persists across DB reopen', async () => {
    const env = loadEnv();
    const fixedNow = () => new Date('2026-12-15T12:00:00.000Z');
    const app = createApp({ db: testDb.db, env, clock: fixedNow });
    const { token: adminToken } = await seedUserAndToken(testDb.db, env, { role: 'ADMIN' });
    const { userId, token: userToken } = await seedUserAndToken(testDb.db, env, { role: 'USER' });

    const created = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'BKG-2026-01',
        name: 'Acoustic Night',
        venue: 'Main Hall',
        category: 'CONCERT',
        eventDate: '2026-12-25T18:00:00.000Z',
        ticketPrice: 45000,
        availableSeats: 10,
      });
    const eventId = created.body.event.id as string;

    const res = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 2 });

    expect(res.status).toBe(201);
    expect(res.body.booking).toMatchObject({
      userId,
      eventId,
      tickets: 2,
      ticketPriceAtBooking: 45000,
      totalPrice: 90000,
      status: 'CONFIRMED',
      bookedAt: '2026-12-15T12:00:00.000Z',
      cancelledAt: null,
    });
    expect(res.body.booking.id).toEqual(expect.any(String));
    expect(res.body.booking.bookingReference).toMatch(/^VEN-[A-Z0-9]+$/);

    testDb.db.close();
    const reopened = testDb.reopen();
    try {
      const eventRow = reopened
        .prepare('SELECT available_seats FROM events WHERE id = ?')
        .get(eventId) as { available_seats: number };
      expect(eventRow.available_seats).toBe(8);

      const bookingRow = reopened
        .prepare('SELECT tickets, total_price, status FROM bookings WHERE id = ?')
        .get(res.body.booking.id) as
        | { tickets: number; total_price: number; status: string }
        | undefined;
      expect(bookingRow).toEqual({ tickets: 2, total_price: 90000, status: 'CONFIRMED' });
    } finally {
      reopened.close();
    }
  });
});
