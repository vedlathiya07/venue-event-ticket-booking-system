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

describe('POST /api/bookings/:id/cancel — Cycles B-E: Ownership, status, time boundaries, and historical integrity', () => {
  let testDb: TempTestDb;

  beforeEach(() => {
    testDb = createTempTestDb('venue-bkg-cancel-rules-');
  });

  afterEach(() => {
    testDb.cleanup();
  });

  it('Cycle B & C: enforces owner-only access (even against ADMIN), handles 404, and rejects double cancellation', async () => {
    const env = loadEnv();
    const fixedNow = () => new Date('2026-12-15T12:00:00.000Z');
    const app = createApp({ db: testDb.db, env, clock: fixedNow });
    const { token: adminToken } = await seedUserAndToken(testDb.db, env, { role: 'ADMIN' });
    const { userId: ownerId, token: ownerToken } = await seedUserAndToken(testDb.db, env, {
      role: 'USER',
    });
    const { token: otherToken } = await seedUserAndToken(testDb.db, env, { role: 'USER' });

    const evtRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'CAN-OWN-01',
        name: 'Ownership Event',
        venue: 'Hall',
        category: 'CONCERT',
        eventDate: '2026-12-25T18:00:00.000Z',
        ticketPrice: 20000,
        availableSeats: 10,
      });
    const eventId = evtRes.body.event.id as string;

    const bookRes = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ tickets: 2 });
    const bookingId = bookRes.body.booking.id as string;

    // Unauthenticated & invalid token -> 401
    expect((await request(app).post(`/api/bookings/${bookingId}/cancel`)).status).toBe(401);
    expect(
      (
        await request(app)
          .post(`/api/bookings/${bookingId}/cancel`)
          .set('Authorization', 'Bearer invalid.jwt.token')
      ).status,
    ).toBe(401);

    // Nonexistent booking -> 404
    const missing = await request(app)
      .post('/api/bookings/nonexistent-booking/cancel')
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(missing.status).toBe(404);
    expect(missing.body.error.code).toBe('BOOKING_NOT_FOUND');

    // Another USER (even passing ownerId in body) -> 403
    const otherUser = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${otherToken}`)
      .send({ userId: ownerId });
    expect(otherUser.status).toBe(403);
    expect(otherUser.body.error.code).toBe('BOOKING_CANCELLATION_FORBIDDEN');

    // Non-owner ADMIN -> 403 (cannot bypass booking-owner rule)
    const nonOwnerAdmin = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(nonOwnerAdmin.status).toBe(403);
    expect(nonOwnerAdmin.body.error.code).toBe('BOOKING_CANCELLATION_FORBIDDEN');

    // Owner cancels -> 200, seats 8 -> 10
    const okCancel = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(okCancel.status).toBe(200);
    expect(okCancel.body.availableSeats).toBe(10);

    // Repeated cancellation -> 409 BOOKING_ALREADY_CANCELLED, seats remain 10
    const repeat = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(repeat.status).toBe(409);
    expect(repeat.body.error.code).toBe('BOOKING_ALREADY_CANCELLED');

    const evtRow = testDb.db
      .prepare('SELECT available_seats FROM events WHERE id = ?')
      .get(eventId) as { available_seats: number };
    expect(evtRow.available_seats).toBe(10);
  });

  it('Cycle D & E: enforces eventDate > now boundaries, handles rescheduling, and preserves historical prices', async () => {
    const env = loadEnv();
    let currentTime = new Date('2026-12-15T12:00:00.000Z');
    const app = createApp({ db: testDb.db, env, clock: () => currentTime });
    const { token: adminToken } = await seedUserAndToken(testDb.db, env, { role: 'ADMIN' });
    const { token: userToken } = await seedUserAndToken(testDb.db, env, { role: 'USER' });

    const evtRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'CAN-TIME-01',
        name: 'Timed Concert',
        venue: 'Hall',
        category: 'CONCERT',
        eventDate: '2026-12-25T18:00:00.000Z',
        ticketPrice: 40000,
        availableSeats: 20,
      });
    const eventId = evtRes.body.event.id as string;

    const b1 = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 2 });
    const b2 = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 3 });

    // Admin updates ticket price -> historical totals must remain 80000 and 120000
    await request(app)
      .put(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'CAN-TIME-01',
        name: 'Timed Concert',
        venue: 'Hall',
        category: 'CONCERT',
        eventDate: '2026-12-25T18:00:00.000Z',
        ticketPrice: 99000,
      });

    // At exact start time -> rejected
    currentTime = new Date('2026-12-25T18:00:00.000Z');
    const atStart = await request(app)
      .post(`/api/bookings/${b1.body.booking.id}/cancel`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(atStart.status).toBe(409);
    expect(atStart.body.error.code).toBe('EVENT_ALREADY_STARTED');

    // After start time -> rejected
    currentTime = new Date('2026-12-25T19:00:00.000Z');
    const afterStart = await request(app)
      .post(`/api/bookings/${b1.body.booking.id}/cancel`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(afterStart.status).toBe(409);

    // 1ms before start time -> allowed
    currentTime = new Date('2026-12-25T17:59:59.999Z');
    const justBefore = await request(app)
      .post(`/api/bookings/${b1.body.booking.id}/cancel`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(justBefore.status).toBe(200);
    expect(justBefore.body.booking.ticketPriceAtBooking).toBe(40000);
    expect(justBefore.body.booking.totalPrice).toBe(80000);

    // Reschedule event to 2026-12-26T18:00:00.000Z while clock is 2026-12-25T19:00:00.000Z
    currentTime = new Date('2026-12-25T19:00:00.000Z');
    await request(app)
      .put(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'CAN-TIME-01',
        name: 'Timed Concert',
        venue: 'Hall',
        category: 'CONCERT',
        eventDate: '2026-12-26T18:00:00.000Z',
        ticketPrice: 99000,
      });

    const rescheduledCancel = await request(app)
      .post(`/api/bookings/${b2.body.booking.id}/cancel`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(rescheduledCancel.status).toBe(200);
    expect(rescheduledCancel.body.availableSeats).toBe(20);
  });
});
