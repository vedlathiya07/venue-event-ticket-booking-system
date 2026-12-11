import { Worker } from 'node:worker_threads';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { loadEnv } from '../../src/config/env.js';
import { seedUserAndToken } from '../helpers/authHelper.js';
import { createTempTestDb, type TempTestDb } from '../helpers/testDb.js';

interface WorkerResult {
  ok: boolean;
  status: number;
  code?: string;
  bookingId?: string;
}

function runConcurrentWorkers(
  dbPath: string,
  nowIso: string,
  actions: Array<
    | { type: 'book'; userId: string; eventId: string; tickets: number }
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

describe('Concurrent booking & admin interactions — Cycles H-I (Worker Threads)', () => {
  let testDb: TempTestDb;
  const nowIso = '2026-12-15T12:00:00.000Z';

  beforeEach(() => {
    testDb = createTempTestDb('venue-bkg-conc-');
  });

  afterEach(() => {
    testDb.cleanup();
  });

  function insertEvent(id: string, code: string, seats: number, price = 25000): void {
    const ts = '2026-12-10T00:00:00.000Z';
    testDb.db
      .prepare(
        `INSERT INTO events (
          id, event_code, name, venue, category, description,
          event_date, ticket_price, available_seats, deleted_at, created_at, updated_at
        ) VALUES (?, ?, ?, 'Main Hall', 'CONCERT', NULL, '2026-12-25T18:00:00.000Z', ?, ?, NULL, ?, ?)`,
      )
      .run(id, code, `Event ${code}`, price, seats, ts, ts);
  }

  it('Scenario 1: 1 seat + 2 simultaneous 1-ticket workers -> 1 wins, 1 gets INSUFFICIENT_SEATS', async () => {
    const env = loadEnv();
    const { userId: u1 } = await seedUserAndToken(testDb.db, env, { role: 'USER' });
    const { userId: u2 } = await seedUserAndToken(testDb.db, env, { role: 'USER' });
    insertEvent('evt-s1', 'CONC-S1', 1);

    const results = await runConcurrentWorkers(testDb.dbPath, nowIso, [
      { type: 'book', userId: u1, eventId: 'evt-s1', tickets: 1 },
      { type: 'book', userId: u2, eventId: 'evt-s1', tickets: 1 },
    ]);

    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(results.filter((r) => !r.ok && r.code === 'INSUFFICIENT_SEATS')).toHaveLength(1);

    const evt = testDb.db
      .prepare('SELECT available_seats FROM events WHERE id = ?')
      .get('evt-s1') as { available_seats: number };
    expect(evt.available_seats).toBe(0);

    const cnt = testDb.db
      .prepare("SELECT COUNT(*) AS cnt FROM bookings WHERE event_id = ? AND status = 'CONFIRMED'")
      .get('evt-s1') as { cnt: number };
    expect(cnt.cnt).toBe(1);
  });

  it('Scenario 2: 5 seats + 2 simultaneous 4-ticket workers -> 1 wins (4), 1 rejected, 1 seat left', async () => {
    const env = loadEnv();
    const { userId: u1 } = await seedUserAndToken(testDb.db, env, { role: 'USER' });
    const { userId: u2 } = await seedUserAndToken(testDb.db, env, { role: 'USER' });
    insertEvent('evt-s2', 'CONC-S2', 5);

    const results = await runConcurrentWorkers(testDb.dbPath, nowIso, [
      { type: 'book', userId: u1, eventId: 'evt-s2', tickets: 4 },
      { type: 'book', userId: u2, eventId: 'evt-s2', tickets: 4 },
    ]);

    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(results.filter((r) => !r.ok && r.code === 'INSUFFICIENT_SEATS')).toHaveLength(1);

    const evt = testDb.db
      .prepare('SELECT available_seats FROM events WHERE id = ?')
      .get('evt-s2') as { available_seats: number };
    expect(evt.available_seats).toBe(1);
  });

  it('Scenario 3: 10 seats + 5 simultaneous 3-ticket workers -> 3 win (9 booked), 2 rejected, 1 seat left', async () => {
    const env = loadEnv();
    const users = await Promise.all(
      Array.from({ length: 5 }, () => seedUserAndToken(testDb.db, env, { role: 'USER' })),
    );
    insertEvent('evt-s3', 'CONC-S3', 10);

    const results = await runConcurrentWorkers(
      testDb.dbPath,
      nowIso,
      users.map((u) => ({ type: 'book', userId: u.userId, eventId: 'evt-s3', tickets: 3 })),
    );

    expect(results.filter((r) => r.ok)).toHaveLength(3);
    expect(results.filter((r) => !r.ok && r.code === 'INSUFFICIENT_SEATS')).toHaveLength(2);

    const evt = testDb.db
      .prepare('SELECT available_seats FROM events WHERE id = ?')
      .get('evt-s3') as { available_seats: number };
    expect(evt.available_seats).toBe(1);

    const sum = testDb.db
      .prepare('SELECT SUM(tickets) AS total FROM bookings WHERE event_id = ?')
      .get('evt-s3') as { total: number };
    expect(sum.total).toBe(9);
  });

  it('Scenario 4: 10 seats + 4 simultaneous 2-ticket workers -> all 4 win (8 booked), 2 seats left', async () => {
    const env = loadEnv();
    const users = await Promise.all(
      Array.from({ length: 4 }, () => seedUserAndToken(testDb.db, env, { role: 'USER' })),
    );
    insertEvent('evt-s4', 'CONC-S4', 10);

    const results = await runConcurrentWorkers(
      testDb.dbPath,
      nowIso,
      users.map((u) => ({ type: 'book', userId: u.userId, eventId: 'evt-s4', tickets: 2 })),
    );

    expect(results.every((r) => r.ok)).toBe(true);

    const evt = testDb.db
      .prepare('SELECT available_seats FROM events WHERE id = ?')
      .get('evt-s4') as { available_seats: number };
    expect(evt.available_seats).toBe(2);
  });

  it('Cycle I: concurrent booking + admin add-seats and booking + soft-delete serialize cleanly', async () => {
    const env = loadEnv();
    const { userId } = await seedUserAndToken(testDb.db, env, { role: 'USER' });

    // 1. Booking + add-seats
    insertEvent('evt-ci1', 'CONC-CI1', 5);
    const addBookResults = await runConcurrentWorkers(testDb.dbPath, nowIso, [
      { type: 'book', userId, eventId: 'evt-ci1', tickets: 3 },
      { type: 'add-seats', eventId: 'evt-ci1', seats: 10 },
    ]);
    expect(addBookResults.every((r) => r.ok)).toBe(true);
    const evt1 = testDb.db
      .prepare('SELECT available_seats FROM events WHERE id = ?')
      .get('evt-ci1') as { available_seats: number };
    expect(evt1.available_seats).toBe(12); // 5 - 3 + 10

    // 2. Booking + soft-delete (mutually exclusive: never both succeed!)
    insertEvent('evt-ci2', 'CONC-CI2', 5);
    const delBookResults = await runConcurrentWorkers(testDb.dbPath, nowIso, [
      { type: 'book', userId, eventId: 'evt-ci2', tickets: 2 },
      { type: 'delete-event', eventId: 'evt-ci2' },
    ]);
    const successes = delBookResults.filter((r) => r.ok);
    const failures = delBookResults.filter((r) => !r.ok);
    expect(successes).toHaveLength(1);
    expect(failures).toHaveLength(1);
  });
});
