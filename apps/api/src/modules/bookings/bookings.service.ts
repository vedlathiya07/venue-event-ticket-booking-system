import type { Clock } from '../../shared/clock.js';
import { BookingsRepository } from './bookings.repository.js';
import type { BookingRecord, UserBookingView } from './bookings.types.js';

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
    return this.repo.listByUser(userId);
  }
}
