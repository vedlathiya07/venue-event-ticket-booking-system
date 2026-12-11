import type Database from 'better-sqlite3';
import crypto from 'node:crypto';
import { AppError, conflict, notFound } from '../../shared/errors.js';
import type { BookingRecord } from './bookings.types.js';

interface EventBookingSnapshot {
  id: string;
  event_date: string;
  ticket_price: number;
  available_seats: number;
}

function generateBookingReference(): string {
  return `VEN-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
}

export class BookingsRepository {
  constructor(private readonly db: Database.Database) {}

  createBookingAtomic(input: {
    userId: string;
    eventId: string;
    tickets: number;
    nowIso: string;
  }): BookingRecord {
    const tx = this.db.transaction(() => {
      const event = this.db
        .prepare(
          `SELECT id, event_date, ticket_price, available_seats
           FROM events
           WHERE id = ? AND deleted_at IS NULL`,
        )
        .get(input.eventId) as EventBookingSnapshot | undefined;

      if (!event) {
        throw notFound('Event not found');
      }

      if (event.event_date <= input.nowIso) {
        throw conflict('EVENT_ALREADY_STARTED', 'Cannot book tickets for an event that has started');
      }

      if (event.available_seats < input.tickets) {
        throw conflict('INSUFFICIENT_SEATS', 'Not enough seats available for this event');
      }

      const totalPrice = event.ticket_price * input.tickets;
      if (!Number.isSafeInteger(totalPrice)) {
        throw new AppError(
          400,
          'BOOKING_TOTAL_OUT_OF_RANGE',
          'Booking total exceeds supported integer range',
        );
      }

      const updateResult = this.db
        .prepare(
          `UPDATE events
           SET available_seats = available_seats - ?, updated_at = ?
           WHERE id = ?
             AND available_seats >= ?
             AND deleted_at IS NULL
             AND event_date > ?`,
        )
        .run(input.tickets, input.nowIso, input.eventId, input.tickets, input.nowIso);

      if (updateResult.changes !== 1) {
        throw conflict('INSUFFICIENT_SEATS', 'Not enough seats available for this event');
      }

      const bookingId = crypto.randomUUID();
      const bookingReference = generateBookingReference();

      this.db
        .prepare(
          `INSERT INTO bookings (
            id, booking_reference, user_id, event_id, tickets,
            ticket_price_at_booking, total_price, status, booked_at, cancelled_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, 'CONFIRMED', ?, NULL)`,
        )
        .run(
          bookingId,
          bookingReference,
          input.userId,
          input.eventId,
          input.tickets,
          event.ticket_price,
          totalPrice,
          input.nowIso,
        );

      return {
        id: bookingId,
        bookingReference,
        userId: input.userId,
        eventId: input.eventId,
        tickets: input.tickets,
        ticketPriceAtBooking: event.ticket_price,
        totalPrice,
        status: 'CONFIRMED',
        bookedAt: input.nowIso,
        cancelledAt: null,
      };
    });

    return tx.immediate();
  }
}
