import { apiRequest } from '../../lib/api/client';
import type { EventCategory, VenueEvent } from '../../lib/api/types';

export interface CreateEventPayload {
  eventCode: string;
  name: string;
  venue: string;
  category: EventCategory;
  description?: string | null;
  eventDate: string;
  ticketPrice: number;
  availableSeats: number;
}

export type UpdateEventPayload = Omit<CreateEventPayload, 'availableSeats'>;

export function createAdminEvent(payload: CreateEventPayload): Promise<{ event: VenueEvent }> {
  return apiRequest<{ event: VenueEvent }>('/api/events', {
    method: 'POST',
    body: payload,
  });
}

export function updateAdminEvent(
  id: string,
  payload: UpdateEventPayload,
): Promise<{ event: VenueEvent }> {
  return apiRequest<{ event: VenueEvent }>(`/api/events/${id}`, {
    method: 'PUT',
    body: payload,
  });
}

export function deleteAdminEvent(id: string): Promise<void> {
  return apiRequest<void>(`/api/events/${id}`, {
    method: 'DELETE',
  });
}

export function addAdminEventSeats(id: string, seats: number): Promise<{ event: VenueEvent }> {
  return apiRequest<{ event: VenueEvent }>(`/api/events/${id}/add-seats`, {
    method: 'POST',
    body: { seats },
  });
}
