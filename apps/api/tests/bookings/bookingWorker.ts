import { parentPort, workerData } from 'node:worker_threads';
import { createDatabaseConnection } from '../../src/database/connection.js';
import { BookingsRepository } from '../../src/modules/bookings/bookings.repository.js';
import { EventsRepository } from '../../src/modules/events/events.repository.js';
import { AppError } from '../../src/shared/errors.js';

interface WorkerPayload {
  dbPath: string;
  barrierBuffer: SharedArrayBuffer;
  totalWorkers: number;
  nowIso: string;
  action:
    | { type: 'book'; userId: string; eventId: string; tickets: number }
    | { type: 'cancel'; bookingId: string; userId: string }
    | { type: 'add-seats'; eventId: string; seats: number }
    | { type: 'delete-event'; eventId: string };
}

const data = workerData as WorkerPayload;
const signal = new Int32Array(data.barrierBuffer);

// Synchronize all worker threads to contend at the exact same moment
Atomics.add(signal, 0, 1);
while (Atomics.load(signal, 0) < data.totalWorkers) {
  Atomics.wait(signal, 0, Atomics.load(signal, 0), 5);
}

const db = createDatabaseConnection(data.dbPath);
try {
  if (data.action.type === 'book') {
    const repo = new BookingsRepository(db);
    const booking = repo.createBookingAtomic({
      userId: data.action.userId,
      eventId: data.action.eventId,
      tickets: data.action.tickets,
      nowIso: data.nowIso,
    });
    parentPort?.postMessage({ ok: true, status: 201, bookingId: booking.id });
  } else if (data.action.type === 'cancel') {
    const repo = new BookingsRepository(db);
    const result = repo.cancelBookingAtomic({
      bookingId: data.action.bookingId,
      userId: data.action.userId,
      getNowIso: () => data.nowIso,
    });
    parentPort?.postMessage({ ok: true, status: 200, availableSeats: result.availableSeats });
  } else if (data.action.type === 'add-seats') {
    const repo = new EventsRepository(db);
    const event = repo.addSeats(data.action.eventId, data.action.seats, data.nowIso);
    parentPort?.postMessage({ ok: true, status: 200, availableSeats: event.availableSeats });
  } else {
    const repo = new EventsRepository(db);
    repo.softDeleteEvent(data.action.eventId, data.nowIso);
    parentPort?.postMessage({ ok: true, status: 204 });
  }
} catch (err) {
  if (err instanceof AppError) {
    parentPort?.postMessage({ ok: false, status: err.statusCode, code: err.code });
  } else {
    parentPort?.postMessage({
      ok: false,
      status: 500,
      code: err instanceof Error ? err.message : 'UNKNOWN_ERROR',
    });
  }
} finally {
  db.close();
}
