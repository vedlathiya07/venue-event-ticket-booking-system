import type Database from 'better-sqlite3';
import crypto from 'node:crypto';
import { AppError, conflict, notFound } from '../../shared/errors.js';
import type {
  BookingRecord,
  BookingStatus,
  CancelBookingResult,
  UserBookingView,
} from './bookings.types.js';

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
    const tx = this.db.transaction((): BookingRecord => {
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

  listByUser(userId: string): UserBookingView[] {
    const rows = this.db
      .prepare(
        `SELECT
           b.id,
           b.booking_reference,
           b.event_id,
           b.tickets,
           b.ticket_price_at_booking,
           b.total_price,
           b.status,
           b.booked_at,
           b.cancelled_at,
           e.event_code,
           e.name AS event_name,
           e.venue AS event_venue,
           e.category AS event_category,
           e.event_date,
           e.deleted_at
         FROM bookings b
         INNER JOIN events e ON e.id = b.event_id
         WHERE b.user_id = ?
         ORDER BY b.booked_at DESC, b.id DESC`,
      )
      .all(userId) as Array<{
      id: string;
      booking_reference: string;
      event_id: string;
      tickets: number;
      ticket_price_at_booking: number;
      total_price: number;
      status: BookingStatus;
      booked_at: string;
      cancelled_at: string | null;
      event_code: string;
      event_name: string;
      event_venue: string;
      event_category: string;
      event_date: string;
      deleted_at: string | null;
    }>;

    return rows.map((row) => ({
      id: row.id,
      bookingReference: row.booking_reference,
      eventId: row.event_id,
      tickets: row.tickets,
      ticketPriceAtBooking: row.ticket_price_at_booking,
      totalPrice: row.total_price,
      status: row.status,
      bookedAt: row.booked_at,
      cancelledAt: row.cancelled_at,
      event: {
        id: row.event_id,
        eventCode: row.event_code,
        name: row.event_name,
        venue: row.event_venue,
        category: row.event_category,
        eventDate: row.event_date,
        deleted: row.deleted_at !== null,
      },
    }));
  }

  cancelBookingAtomic(input: {
    bookingId: string;
    userId: string;
    getNowIso: () => string;
  }): CancelBookingResult {
    const tx = this.db.transaction((): CancelBookingResult => {
      const row = this.db
        .prepare(
          `SELECT
             b.id,
             b.booking_reference,
             b.user_id,
             b.event_id,
             b.tickets,
             b.ticket_price_at_booking,
             b.total_price,
             b.status,
             b.booked_at,
             b.cancelled_at,
             e.event_date,
             e.available_seats
           FROM bookings b
           INNER JOIN events e ON e.id = b.event_id
           WHERE b.id = ?`,
        )
        .get(input.bookingId) as
        | {
            id: string;
            booking_reference: string;
            user_id: string;
            event_id: string;
            tickets: number;
            ticket_price_at_booking: number;
            total_price: number;
            status: BookingStatus;
            booked_at: string;
            cancelled_at: string | null;
            event_date: string;
            available_seats: number;
          }
        | undefined;

      if (!row) {
        throw new AppError(404, 'BOOKING_NOT_FOUND', 'Booking not found');
      }

      if (row.user_id !== input.userId) {
        throw new AppError(
          403,
          'BOOKING_CANCELLATION_FORBIDDEN',
          'You do not have permission to cancel this booking.',
        );
      }

      if (row.status !== 'CONFIRMED') {
        throw conflict('BOOKING_ALREADY_CANCELLED', 'This booking has already been cancelled.');
      }

      const nowIso = input.getNowIso();
      if (row.event_date <= nowIso) {
        throw conflict(
          'EVENT_ALREADY_STARTED',
          'Tickets can no longer be cancelled because the event has started.',
        );
      }

      const restoredSeats = row.available_seats + row.tickets;
      if (!Number.isSafeInteger(restoredSeats)) {
        throw new AppError(
          400,
          'INVENTORY_OUT_OF_RANGE',
          'Restoring seats would exceed supported integer range',
        );
      }

      const cancelUpdate = this.db
        .prepare(
          `UPDATE bookings
           SET status = 'CANCELLED', cancelled_at = ?
           WHERE id = ? AND user_id = ? AND status = 'CONFIRMED'`,
        )
        .run(nowIso, input.bookingId, input.userId);

      if (cancelUpdate.changes !== 1) {
        throw conflict('BOOKING_ALREADY_CANCELLED', 'This booking has already been cancelled.');
      }

      const eventUpdate = this.db
        .prepare('UPDATE events SET available_seats = available_seats + ?, updated_at = ? WHERE id = ?')
        .run(row.tickets, nowIso, row.event_id);

      if (eventUpdate.changes !== 1) {
        throw notFound('Event not found');
      }

      return {
        booking: {
          id: row.id,
          bookingReference: row.booking_reference,
          userId: row.user_id,
          eventId: row.event_id,
          tickets: row.tickets,
          ticketPriceAtBooking: row.ticket_price_at_booking,
          totalPrice: row.total_price,
          status: 'CANCELLED',
          bookedAt: row.booked_at,
          cancelledAt: nowIso,
        },
        availableSeats: restoredSeats,
      };
    });

    return tx.immediate();
  }
}
