import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { loadEnv } from '../../src/config/env.js';
import { seedUserAndToken } from '../helpers/authHelper.js';
import { createTempTestDb, type TempTestDb } from '../helpers/testDb.js';

describe('Booking transaction rollback — Cycle G', () => {
  let testDb: TempTestDb;

  beforeEach(() => {
    testDb = createTempTestDb('venue-bkg-rollback-');
  });

  afterEach(() => {
    testDb.cleanup();
  });

  it('rolls back seat deduction when booking insertion fails inside the transaction', async () => {
    const env = loadEnv();
    const fixedNow = () => new Date('2026-12-15T12:00:00.000Z');
    const app = createApp({ db: testDb.db, env, clock: fixedNow });
    const { token: adminToken } = await seedUserAndToken(testDb.db, env, { role: 'ADMIN' });
    const { token: userToken } = await seedUserAndToken(testDb.db, env, { role: 'USER' });

    const created = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'RBK-2026-01',
        name: 'Rollback Event',
        venue: 'Hall A',
        category: 'CONCERT',
        eventDate: '2026-12-25T18:00:00.000Z',
        ticketPrice: 40000,
        availableSeats: 10,
      });
    const eventId = created.body.event.id as string;

    // Legitimate SQLite trigger that aborts AFTER UPDATE events has executed in the transaction
    testDb.db.exec(`
      CREATE TRIGGER fail_booking_insert
      BEFORE INSERT ON bookings
      BEGIN
        SELECT RAISE(ABORT, 'Simulated database insert failure');
      END;
    `);

    const res = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 3 });

    expect(res.status).toBe(500);

    const eventRow = testDb.db
      .prepare('SELECT available_seats FROM events WHERE id = ?')
      .get(eventId) as { available_seats: number };
    expect(eventRow.available_seats).toBe(10);

    const bookingCount = testDb.db.prepare('SELECT COUNT(*) AS cnt FROM bookings').get() as {
      cnt: number;
    };
    expect(bookingCount.cnt).toBe(0);
  });

  it('rolls back booking status and cancelled_at when seat restoration fails inside cancel transaction', async () => {
    const env = loadEnv();
    const fixedNow = () => new Date('2026-12-15T12:00:00.000Z');
    const app = createApp({ db: testDb.db, env, clock: fixedNow });
    const { token: adminToken } = await seedUserAndToken(testDb.db, env, { role: 'ADMIN' });
    const { token: userToken } = await seedUserAndToken(testDb.db, env, { role: 'USER' });

    const created = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'RBK-CAN-01',
        name: 'Cancel Rollback Event',
        venue: 'Hall A',
        category: 'CONCERT',
        eventDate: '2026-12-25T18:00:00.000Z',
        ticketPrice: 40000,
        availableSeats: 10,
      });
    const eventId = created.body.event.id as string;

    const bookRes = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 4 });
    expect(bookRes.status).toBe(201);
    const bookingId = bookRes.body.booking.id as string;

    // Trigger fires AFTER UPDATE bookings SET status='CANCELLED', when UPDATE events restores seats
    testDb.db.exec(`
      CREATE TRIGGER fail_seat_restore
      BEFORE UPDATE ON events
      WHEN NEW.available_seats > OLD.available_seats
      BEGIN
        SELECT RAISE(ABORT, 'Simulated seat restoration failure');
      END;
    `);

    const cancelRes = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(cancelRes.status).toBe(500);

    const bookingRow = testDb.db
      .prepare('SELECT status, cancelled_at FROM bookings WHERE id = ?')
      .get(bookingId) as { status: string; cancelled_at: string | null };
    expect(bookingRow).toEqual({ status: 'CONFIRMED', cancelled_at: null });

    const eventRow = testDb.db
      .prepare('SELECT available_seats FROM events WHERE id = ?')
      .get(eventId) as { available_seats: number };
    expect(eventRow.available_seats).toBe(6);
  });
});
