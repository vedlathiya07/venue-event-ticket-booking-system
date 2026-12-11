export type UserRole = 'USER' | 'ADMIN';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt: string;
}

export const EVENT_CATEGORIES = [
  'CONCERT',
  'CONFERENCE',
  'SPORTS',
  'THEATRE',
  'WORKSHOP',
  'FESTIVAL',
] as const;

export type EventCategory = (typeof EVENT_CATEGORIES)[number];

export interface VenueEvent {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: EventCategory;
  description: string | null;
  eventDate: string;
  ticketPrice: number;
  availableSeats: number;
  createdAt: string;
  updatedAt: string;
}

export type BookingStatus = 'CONFIRMED' | 'CANCELLED';

export interface BookingRecord {
  id: string;
  bookingReference: string;
  userId: string;
  eventId: string;
  tickets: number;
  ticketPriceAtBooking: number;
  totalPrice: number;
  status: BookingStatus;
  bookedAt: string;
  cancelledAt: string | null;
}

export interface UserBookingView {
  id: string;
  bookingReference: string;
  eventId: string;
  tickets: number;
  ticketPriceAtBooking: number;
  totalPrice: number;
  status: BookingStatus;
  bookedAt: string;
  cancelledAt: string | null;
  canCancel: boolean;
  event: {
    id: string;
    eventCode: string;
    name: string;
    venue: string;
    category: EventCategory;
    eventDate: string;
    deleted: boolean;
  };
}
