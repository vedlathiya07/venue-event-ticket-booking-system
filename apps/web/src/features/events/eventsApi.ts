import { apiRequest } from '../../lib/api/client';
import type { EventCategory, VenueEvent } from '../../lib/api/types';

export interface EventSearchParams {
  name?: string;
  venue?: string;
  category?: EventCategory | '';
  startDate?: string;
  endDate?: string;
  minPrice?: number;
  maxPrice?: number;
}

export const eventKeys = {
  all: ['events'] as const,
  upcoming: ['events', 'upcoming'] as const,
  search: (filters: EventSearchParams) => ['events', 'search', filters] as const,
  detail: (id: string) => ['events', 'detail', id] as const,
};

export function hasActiveEventFilters(filters: EventSearchParams): boolean {
  return Boolean(
    filters.name?.trim() ||
      filters.venue?.trim() ||
      filters.category ||
      filters.startDate ||
      filters.endDate ||
      filters.minPrice !== undefined ||
      filters.maxPrice !== undefined,
  );
}

export function fetchUpcomingEvents(signal?: AbortSignal): Promise<{ events: VenueEvent[] }> {
  return apiRequest<{ events: VenueEvent[] }>('/api/events', { signal });
}

export function fetchEventById(id: string, signal?: AbortSignal): Promise<{ event: VenueEvent }> {
  return apiRequest<{ event: VenueEvent }>(`/api/events/${encodeURIComponent(id)}`, { signal });
}

export function searchEvents(
  filters: EventSearchParams,
  signal?: AbortSignal,
): Promise<{ events: VenueEvent[] }> {
  const params = new URLSearchParams();
  if (filters.name?.trim()) params.set('name', filters.name.trim());
  if (filters.venue?.trim()) params.set('venue', filters.venue.trim());
  if (filters.category) params.set('category', filters.category);
  if (filters.startDate) params.set('startDate', filters.startDate);
  if (filters.endDate) params.set('endDate', filters.endDate);
  if (filters.minPrice !== undefined) params.set('minPrice', String(filters.minPrice));
  if (filters.maxPrice !== undefined) params.set('maxPrice', String(filters.maxPrice));

  const query = params.toString();
  return apiRequest<{ events: VenueEvent[] }>(
    query ? `/api/events/search?${query}` : '/api/events',
    { signal },
  );
}
