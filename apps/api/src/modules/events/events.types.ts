export const EVENT_CATEGORIES = [
  'CONCERT',
  'CONFERENCE',
  'SPORTS',
  'THEATRE',
  'WORKSHOP',
  'FESTIVAL',
] as const;

export type EventCategory = (typeof EVENT_CATEGORIES)[number];

export interface EventRecord {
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
