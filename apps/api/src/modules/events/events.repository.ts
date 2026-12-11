import type Database from 'better-sqlite3';
import { conflict, isSqliteUniqueConstraintError } from '../../shared/errors.js';
import type { EventCategory, EventRecord } from './events.types.js';

export interface EventRow {
  id: string;
  event_code: string;
  name: string;
  venue: string;
  category: EventCategory;
  description: string | null;
  event_date: string;
  ticket_price: number;
  available_seats: number;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

export function mapEventRow(row: EventRow): EventRecord {
  return {
    id: row.id,
    eventCode: row.event_code,
    name: row.name,
    venue: row.venue,
    category: row.category,
    description: row.description,
    eventDate: row.event_date,
    ticketPrice: row.ticket_price,
    availableSeats: row.available_seats,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export class EventsRepository {
  constructor(private readonly db: Database.Database) {}

  createEvent(input: {
    id: string;
    eventCode: string;
    name: string;
    venue: string;
    category: EventCategory;
    description: string | null;
    eventDate: string;
    ticketPrice: number;
    availableSeats: number;
    now: string;
  }): EventRecord {
    try {
      this.db
        .prepare(
          `INSERT INTO events (
            id, event_code, name, venue, category, description,
            event_date, ticket_price, available_seats, deleted_at, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?)`,
        )
        .run(
          input.id,
          input.eventCode,
          input.name,
          input.venue,
          input.category,
          input.description,
          input.eventDate,
          input.ticketPrice,
          input.availableSeats,
          input.now,
          input.now,
        );
    } catch (err) {
      if (isSqliteUniqueConstraintError(err)) {
        throw conflict('EVENT_CODE_ALREADY_EXISTS', 'An event with this event code already exists');
      }
      throw err;
    }

    return {
      id: input.id,
      eventCode: input.eventCode,
      name: input.name,
      venue: input.venue,
      category: input.category,
      description: input.description,
      eventDate: input.eventDate,
      ticketPrice: input.ticketPrice,
      availableSeats: input.availableSeats,
      createdAt: input.now,
      updatedAt: input.now,
    };
  }

  listUpcoming(nowIso: string): EventRecord[] {
    const rows = this.db
      .prepare(
        `SELECT id, event_code, name, venue, category, description,
                event_date, ticket_price, available_seats, deleted_at, created_at, updated_at
         FROM events
         WHERE deleted_at IS NULL AND event_date > ?
         ORDER BY event_date ASC, created_at ASC, id ASC`,
      )
      .all(nowIso) as EventRow[];

    return rows.map(mapEventRow);
  }
}
