import crypto from 'node:crypto';
import type { Clock } from '../../shared/clock.js';
import { EventsRepository } from './events.repository.js';
import type { SearchEventsFilters, UpdateEventInput } from './events.schema.js';
import type { EventCategory, EventRecord } from './events.types.js';

export interface CreateEventInput {
  eventCode: string;
  name: string;
  venue: string;
  category: EventCategory;
  description?: string | null;
  eventDate: string;
  ticketPrice: number;
  availableSeats: number;
}

export class EventsService {
  constructor(
    private readonly repo: EventsRepository,
    private readonly clock: Clock,
  ) {}

  createEvent(input: CreateEventInput): EventRecord {
    const now = this.clock().toISOString();
    return this.repo.createEvent({
      id: crypto.randomUUID(),
      eventCode: input.eventCode,
      name: input.name,
      venue: input.venue,
      category: input.category,
      description: input.description ?? null,
      eventDate: input.eventDate,
      ticketPrice: input.ticketPrice,
      availableSeats: input.availableSeats,
      now,
    });
  }

  listUpcomingEvents(): EventRecord[] {
    return this.repo.listUpcoming(this.clock().toISOString());
  }

  searchUpcomingEvents(filters: SearchEventsFilters): EventRecord[] {
    return this.repo.searchUpcoming(this.clock().toISOString(), filters);
  }

  getEventById(id: string): EventRecord {
    return this.repo.getById(id);
  }

  updateEvent(id: string, input: UpdateEventInput): EventRecord {
    return this.repo.updateEvent(id, input, this.clock().toISOString());
  }

  deleteEvent(id: string): void {
    this.repo.softDeleteEvent(id, this.clock().toISOString());
  }

  addSeats(id: string, seats: number): EventRecord {
    return this.repo.addSeats(id, seats, this.clock().toISOString());
  }
}
