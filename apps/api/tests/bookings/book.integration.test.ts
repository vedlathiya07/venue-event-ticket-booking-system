import jwt from 'jsonwebtoken';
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

describe('POST /api/events/:id/book — Cycles B-F: Validation, eligibility, availability, pricing, ownership', () => {
  let testDb: TempTestDb;

  beforeEach(() => {
    testDb = createTempTestDb('venue-bkg-rules-');
  });

  afterEach(() => {
    testDb.cleanup();
  });

  it('Cycle B: rejects invalid ticket quantities without changing inventory or bookings', async () => {
    const env = loadEnv();
    const fixedNow = () => new Date('2026-12-15T12:00:00.000Z');
    const app = createApp({ db: testDb.db, env, clock: fixedNow });
    const { token: adminToken } = await seedUserAndToken(testDb.db, env, { role: 'ADMIN' });
    const { token: userToken } = await seedUserAndToken(testDb.db, env, { role: 'USER' });

    const created = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'VAL-2026-01',
        name: 'Validation Event',
        venue: 'Hall A',
        category: 'CONCERT',
        eventDate: '2026-12-25T18:00:00.000Z',
        ticketPrice: 20000,
        availableSeats: 15,
      });
    const eventId = created.body.event.id as string;

    const invalidPayloads = [
      {},
      { tickets: 0 },
      { tickets: -2 },
      { tickets: 1.5 },
      { tickets: '2' },
      { tickets: null },
      { tickets: Number.MAX_SAFE_INTEGER + 1 },
    ];

    for (const payload of invalidPayloads) {
      const res = await request(app)
        .post(`/api/events/${eventId}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send(payload);
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    }

    const malformed = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .set('Content-Type', 'application/json')
      .send('{"tickets": 2');
    expect(malformed.status).toBe(400);

    const evtRow = testDb.db
      .prepare('SELECT available_seats FROM events WHERE id = ?')
      .get(eventId) as { available_seats: number };
    expect(evtRow.available_seats).toBe(15);

    const bkgCount = testDb.db.prepare('SELECT COUNT(*) AS cnt FROM bookings').get() as {
      cnt: number;
    };
    expect(bkgCount.cnt).toBe(0);
  });

  it('Cycle C: rejects nonexistent, soft-deleted, past, and at-start-time events', async () => {
    const env = loadEnv();
    const fixedNow = () => new Date('2026-12-15T12:00:00.000Z');
    const app = createApp({ db: testDb.db, env, clock: fixedNow });
    const { token: adminToken } = await seedUserAndToken(testDb.db, env, { role: 'ADMIN' });
    const { token: userToken } = await seedUserAndToken(testDb.db, env, { role: 'USER' });

    const missing = await request(app)
      .post('/api/events/no-such-event/book')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 1 });
    expect(missing.status).toBe(404);

    // Soft-deleted event
    const delEvt = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'ELIG-DEL',
        name: 'Deleted Event',
        venue: 'Hall',
        category: 'CONCERT',
        eventDate: '2026-12-25T18:00:00.000Z',
        ticketPrice: 10000,
        availableSeats: 10,
      });
    await request(app)
      .delete(`/api/events/${delEvt.body.event.id}`)
      .set('Authorization', `Bearer ${adminToken}`);

    const delBook = await request(app)
      .post(`/api/events/${delEvt.body.event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 1 });
    expect(delBook.status).toBe(404);

    // Past & exact-start-time events
    for (const [code, dt] of [
      ['ELIG-PAST', '2026-12-15T11:59:59.000Z'],
      ['ELIG-NOW', '2026-12-15T12:00:00.000Z'],
    ]) {
      const evt = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: code,
          name: code,
          venue: 'Hall',
          category: 'CONCERT',
          eventDate: dt,
          ticketPrice: 10000,
          availableSeats: 10,
        });
      const res = await request(app)
        .post(`/api/events/${evt.body.event.id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 1 });
      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('EVENT_ALREADY_STARTED');
    }
  });

  it('Cycle D: enforces seat availability, exact depletion, sold-out rejection, and post-add-seats booking', async () => {
    const env = loadEnv();
    const fixedNow = () => new Date('2026-12-15T12:00:00.000Z');
    const app = createApp({ db: testDb.db, env, clock: fixedNow });
    const { token: adminToken } = await seedUserAndToken(testDb.db, env, { role: 'ADMIN' });
    const { token: userToken } = await seedUserAndToken(testDb.db, env, { role: 'USER' });

    const created = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'AVAIL-01',
        name: 'Limited Show',
        venue: 'Hall',
        category: 'THEATRE',
        eventDate: '2026-12-25T18:00:00.000Z',
        ticketPrice: 30000,
        availableSeats: 5,
      });
    const eventId = created.body.event.id as string;

    // Exceeding availability -> 409 INSUFFICIENT_SEATS
    const over = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 6 });
    expect(over.status).toBe(409);
    expect(over.body.error.code).toBe('INSUFFICIENT_SEATS');

    // Partial + exact remaining
    expect(
      (
        await request(app)
          .post(`/api/events/${eventId}/book`)
          .set('Authorization', `Bearer ${userToken}`)
          .send({ tickets: 2 })
      ).status,
    ).toBe(201);
    expect(
      (
        await request(app)
          .post(`/api/events/${eventId}/book`)
          .set('Authorization', `Bearer ${userToken}`)
          .send({ tickets: 3 })
      ).status,
    ).toBe(201);

    // Sold out -> 409
    const soldOut = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 1 });
    expect(soldOut.status).toBe(409);
    expect(soldOut.body.error.code).toBe('INSUFFICIENT_SEATS');

    // Admin adds seats -> bookable again
    await request(app)
      .post(`/api/events/${eventId}/add-seats`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 4 });
    const afterAdd = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 4 });
    expect(afterAdd.status).toBe(201);
  });

  it('Cycle E: computes total server-side, supports free events, guards overflow, and preserves historical prices', async () => {
    const env = loadEnv();
    const fixedNow = () => new Date('2026-12-15T12:00:00.000Z');
    const app = createApp({ db: testDb.db, env, clock: fixedNow });
    const { token: adminToken } = await seedUserAndToken(testDb.db, env, { role: 'ADMIN' });
    const { token: userToken } = await seedUserAndToken(testDb.db, env, { role: 'USER' });

    // Free event
    const freeEvt = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'PRICE-FREE',
        name: 'Community Meetup',
        venue: 'Park',
        category: 'WORKSHOP',
        eventDate: '2026-12-25T18:00:00.000Z',
        ticketPrice: 0,
        availableSeats: 20,
      });
    const freeRes = await request(app)
      .post(`/api/events/${freeEvt.body.event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 3, ticketPriceAtBooking: 999, totalPrice: 999 });
    expect(freeRes.status).toBe(201);
    expect(freeRes.body.booking.ticketPriceAtBooking).toBe(0);
    expect(freeRes.body.booking.totalPrice).toBe(0);

    // Paid event -> price change does not alter old booking
    const paidEvt = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'PRICE-PAID',
        name: 'Jazz Gala',
        venue: 'Hall',
        category: 'CONCERT',
        eventDate: '2026-12-25T18:00:00.000Z',
        ticketPrice: 50000,
        availableSeats: 20,
      });
    const paidId = paidEvt.body.event.id as string;

    const firstBook = await request(app)
      .post(`/api/events/${paidId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 2, totalPrice: 1 });
    expect(firstBook.status).toBe(201);
    expect(firstBook.body.booking.totalPrice).toBe(100000);

    await request(app)
      .put(`/api/events/${paidId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'PRICE-PAID',
        name: 'Jazz Gala',
        venue: 'Hall',
        category: 'CONCERT',
        eventDate: '2026-12-25T18:00:00.000Z',
        ticketPrice: 75000,
      });

    const secondBook = await request(app)
      .post(`/api/events/${paidId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 2 });
    expect(secondBook.status).toBe(201);
    expect(secondBook.body.booking.ticketPriceAtBooking).toBe(75000);
    expect(secondBook.body.booking.totalPrice).toBe(150000);

    const oldRow = testDb.db
      .prepare('SELECT ticket_price_at_booking, total_price FROM bookings WHERE id = ?')
      .get(firstBook.body.booking.id) as { ticket_price_at_booking: number; total_price: number };
    expect(oldRow).toEqual({ ticket_price_at_booking: 50000, total_price: 100000 });

    // Overflow guard
    const maxEvt = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'PRICE-MAX',
        name: 'Overflow Test',
        venue: 'Hall',
        category: 'CONCERT',
        eventDate: '2026-12-25T18:00:00.000Z',
        ticketPrice: Number.MAX_SAFE_INTEGER,
        availableSeats: 10,
      });
    const overflowRes = await request(app)
      .post(`/api/events/${maxEvt.body.event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 2 });
    expect(overflowRes.status).toBe(400);
    expect(overflowRes.body.error.code).toBe('BOOKING_TOTAL_OUT_OF_RANGE');
  });

  it('Cycle F: enforces auth, rejects expired tokens, and derives ownership from JWT rather than body userId', async () => {
    const env = loadEnv();
    const fixedNow = () => new Date('2026-12-15T12:00:00.000Z');
    const app = createApp({ db: testDb.db, env, clock: fixedNow });
    const { token: adminToken } = await seedUserAndToken(testDb.db, env, { role: 'ADMIN' });
    const { userId, token: userToken } = await seedUserAndToken(testDb.db, env, { role: 'USER' });

    const created = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'OWN-01',
        name: 'Ownership Show',
        venue: 'Hall',
        category: 'CONCERT',
        eventDate: '2026-12-25T18:00:00.000Z',
        ticketPrice: 10000,
        availableSeats: 10,
      });
    const eventId = created.body.event.id as string;

    expect((await request(app).post(`/api/events/${eventId}/book`).send({ tickets: 1 })).status).toBe(401);

    const expired = jwt.sign({ sub: userId, role: 'USER' }, env.JWT_SECRET, { expiresIn: -5 });
    expect(
      (
        await request(app)
          .post(`/api/events/${eventId}/book`)
          .set('Authorization', `Bearer ${expired}`)
          .send({ tickets: 1 })
      ).status,
    ).toBe(401);

    const spoofed = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 1, userId: 'another-user-id' });
    expect(spoofed.status).toBe(201);
    expect(spoofed.body.booking.userId).toBe(userId);

    // Admin can also book
    const adminBook = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ tickets: 1 });
    expect(adminBook.status).toBe(201);
  });
});
