import { apiRequest } from '../../lib/api/client';
import type { BookingRecord, UserBookingView } from '../../lib/api/types';

export const bookingKeys = {
  all: ['bookings'] as const,
  me: ['bookings', 'me'] as const,
};

export function bookEventTickets(input: {
  eventId: string;
  tickets: number;
}): Promise<{ booking: BookingRecord }> {
  return apiRequest<{ booking: BookingRecord }>(`/api/events/${input.eventId}/book`, {
    method: 'POST',
    body: { tickets: input.tickets },
  });
}

export function fetchMyBookings(signal?: AbortSignal): Promise<{ bookings: UserBookingView[] }> {
  return apiRequest<{ bookings: UserBookingView[] }>('/api/bookings/me', { signal });
}

export function cancelBooking(bookingId: string): Promise<{
  booking: BookingRecord;
  availableSeats: number;
}> {
  return apiRequest<{ booking: BookingRecord; availableSeats: number }>(
    `/api/bookings/${bookingId}/cancel`,
    { method: 'POST' },
  );
}
