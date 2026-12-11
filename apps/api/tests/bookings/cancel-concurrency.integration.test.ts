import { Worker } from 'node:worker_threads';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { loadEnv } from '../../src/config/env.js';
import { BookingsRepository } from '../../src/modules/bookings/bookings.repository.js';
import { seedUserAndToken } from '../helpers/authHelper.js';
import { createTempTestDb, type TempTestDb } from '../helpers/testDb.js';

interface WorkerResult {
  ok: boolean;
  status: number;
  code?: string;
  bookingId?: string;
  availableSeats?: number;
}

function runConcurrentWorkers(
  dbPath: string,
  nowIso: string,
  actions: Array<
    | { type: 'book'; userId: string; eventId: string; tickets: number }
    | { type: 'cancel'; bookingId: string; userId: string }
    | { type: 'add-seats'; eventId: string; seats: number }
    | { type: 'delete-event'; eventId: string }
  >,
): Promise<WorkerResult[]> {
  const barrierBuffer = new SharedArrayBuffer(4);
  const workerUrl = new URL('./bookingWorker.ts', import.meta.url);

  return Promise.all(
    actions.map(
      (action) =>
        new Promise<WorkerResult>((resolve, reject) => {
          const worker = new Worker(workerUrl, {
            execArgv: ['--import', 'tsx'],
            workerData: {
              dbPath,
              barrierBuffer,
              totalWorkers: actions.length,
              nowIso,
              action,
            },
          });
          worker.on('message', (msg: WorkerResult) => resolve(msg));
          worker.on('error', reject);
          worker.on('exit', (code) => {
            if (code !== 0) {
              reject(new Error(`Worker exited with code ${code}`));
            }
          });
        }),
    ),
  );
}

describe('Concurrent cancellation & mixed inventory operations — Cycles G-H (Worker Threads)', () => {
  let testDb: TempTestDb;
  const nowIso = '2026-12-15T12:00:00.000Z';

  beforeEach(() => {
    testDb = createTempTestDb('venue-can-conc-');
  });

  afterEach(() => {
    testDb.cleanup();
  });

  function insertEvent(id: string, code: string, seats: number): void {
    const ts = '2026-12-10T00:00:00.000Z';
    testDb.db
      .prepare(
        `INSERT INTO events (
          id, event_code, name, venue, category, description,
          event_date, ticket_price, available_seats, deleted_at, created_at, updated_at
        ) VALUES (?, ?, ?, 'Hall', 'CONCERT', NULL, '2026-12-25T18:00:00.000Z', 25000, ?, NULL, ?, ?)`,
      )
      .run(id, code, `Event ${code}`, seats, ts, ts);
  }

  it('Cycle G: simultaneous cancellation of the same booking restores seats at most once', async () => {
    const env = loadEnv();
    const { userId } = await seedUserAndToken(testDb.db, env, { role: 'USER' });
    insertEvent('evt-cc1', 'CC-1', 10);

    const repo = new BookingsRepository(testDb.db);
    const booking = repo.createBookingAtomic({
      userId,
      eventId: 'evt-cc1',
      tickets: 3,
      nowIso,
    });

    const results = await runConcurrentWorkers(testDb.dbPath, nowIso, [
      { type: 'cancel', bookingId: booking.id, userId },
      { type: 'cancel', bookingId: booking.id, userId },
    ]);

    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(results.filter((r) => !r.ok && r.code === 'BOOKING_ALREADY_CANCELLED')).toHaveLength(1);

    const evt = testDb.db
      .prepare('SELECT available_seats FROM events WHERE id = ?')
      .get('evt-cc1') as { available_seats: number };
    expect(evt.available_seats).toBe(10);
  });

  it('Cycle G: simultaneous cancellation of distinct bookings restores exact total tickets', async () => {
    const env = loadEnv();
    const { userId: u1 } = await seedUserAndToken(testDb.db, env, { role: 'USER' });
    const { userId: u2 } = await seedUserAndToken(testDb.db, env, { role: 'USER' });
    const { userId: u3 } = await seedUserAndToken(testDb.db, env, { role: 'USER' });
    insertEvent('evt-cc2', 'CC-2', 10);

    const repo = new BookingsRepository(testDb.db);
    const b1 = repo.createBookingAtomic({ userId: u1, eventId: 'evt-cc2', tickets: 2, nowIso });
    const b2 = repo.createBookingAtomic({ userId: u2, eventId: 'evt-cc2', tickets: 3, nowIso });
    const b3 = repo.createBookingAtomic({ userId: u3, eventId: 'evt-cc2', tickets: 1, nowIso });

    const results = await runConcurrentWorkers(testDb.dbPath, nowIso, [
      { type: 'cancel', bookingId: b1.id, userId: u1 },
      { type: 'cancel', bookingId: b2.id, userId: u2 },
      { type: 'cancel', bookingId: b3.id, userId: u3 },
    ]);

    expect(results.every((r) => r.ok)).toBe(true);

    const evt = testDb.db
      .prepare('SELECT available_seats FROM events WHERE id = ?')
      .get('evt-cc2') as { available_seats: number };
    expect(evt.available_seats).toBe(10);
  });

  it('Cycle H: concurrent cancel + book + add-seats preserves inventory invariant', async () => {
    const env = loadEnv();
    const { userId: u1 } = await seedUserAndToken(testDb.db, env, { role: 'USER' });
    const { userId: u2 } = await seedUserAndToken(testDb.db, env, { role: 'USER' });
    insertEvent('evt-cc3', 'CC-3', 5);

    const repo = new BookingsRepository(testDb.db);
    const b1 = repo.createBookingAtomic({ userId: u1, eventId: 'evt-cc3', tickets: 3, nowIso });
    // Now available_seats = 2, confirmed = 3

    // Concurrent: u1 cancels 3, u2 books 2, admin adds 4
    const results = await runConcurrentWorkers(testDb.dbPath, nowIso, [
      { type: 'cancel', bookingId: b1.id, userId: u1 },
      { type: 'book', userId: u2, eventId: 'evt-cc3', tickets: 2 },
      { type: 'add-seats', eventId: 'evt-cc3', seats: 4 },
    ]);
    expect(results.every((r) => r.ok)).toBe(true);

    const evt = testDb.db
      .prepare('SELECT available_seats FROM events WHERE id = ?')
      .get('evt-cc3') as { available_seats: number };
    const confirmed = testDb.db
      .prepare(
        "SELECT COALESCE(SUM(tickets), 0) AS sum FROM bookings WHERE event_id = ? AND status = 'CONFIRMED'",
      )
      .get('evt-cc3') as { sum: number };

    // Initial (5) + added (4) - confirmedBooked (2) === 7
    expect(evt.available_seats).toBe(5 + 4 - confirmed.sum);
  });

  it('Cycle H: concurrent cancel of last confirmed booking + soft-delete serializes cleanly', async () => {
    const env = loadEnv();
    const { userId } = await seedUserAndToken(testDb.db, env, { role: 'USER' });
    insertEvent('evt-cc4', 'CC-4', 5);

    const repo = new BookingsRepository(testDb.db);
    const b1 = repo.createBookingAtomic({ userId, eventId: 'evt-cc4', tickets: 2, nowIso });

    const results = await runConcurrentWorkers(testDb.dbPath, nowIso, [
      { type: 'cancel', bookingId: b1.id, userId },
      { type: 'delete-event', eventId: 'evt-cc4' },
    ]);

    const cancelRes = results[0]!;
    const delRes = results[1]!;
    expect(cancelRes.ok).toBe(true);

    const evt = testDb.db
      .prepare('SELECT available_seats, deleted_at FROM events WHERE id = ?')
      .get('evt-cc4') as { available_seats: number; deleted_at: string | null };
    expect(evt.available_seats).toBe(5);

    // If delete ran before cancel -> 409 EVENT_HAS_ACTIVE_BOOKINGS & deleted_at IS NULL
    // If cancel ran before delete -> 204 & deleted_at IS NOT NULL
    if (delRes.ok) {
      expect(evt.deleted_at).not.toBeNull();
    } else {
      expect(delRes.code).toBe('EVENT_HAS_ACTIVE_BOOKINGS');
      expect(evt.deleted_at).toBeNull();
    }
  });
});
