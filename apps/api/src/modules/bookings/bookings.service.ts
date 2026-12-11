import type { Clock } from '../../shared/clock.js';
import { BookingsRepository } from './bookings.repository.js';
import type { BookingRecord, CancelBookingResult, UserBookingView } from './bookings.types.js';

export class BookingsService {
  constructor(
    private readonly repo: BookingsRepository,
    private readonly clock: Clock,
  ) {}

  bookTickets(input: { userId: string; eventId: string; tickets: number }): BookingRecord {
    return this.repo.createBookingAtomic({
      userId: input.userId,
      eventId: input.eventId,
      tickets: input.tickets,
      nowIso: this.clock().toISOString(),
    });
  }

  listUserBookings(userId: string): UserBookingView[] {
    const nowIso = this.clock().toISOString();
    return this.repo.listByUser(userId).map((b) => ({
      ...b,
      canCancel: b.status === 'CONFIRMED' && b.event.eventDate > nowIso && !b.event.deleted,
    }));
  }

  cancelBooking(input: { bookingId: string; userId: string }): CancelBookingResult {
    return this.repo.cancelBookingAtomic({
      bookingId: input.bookingId,
      userId: input.userId,
      getNowIso: () => this.clock().toISOString(),
    });
  }
}
