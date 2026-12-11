import type Database from 'better-sqlite3';
import { AppError, conflict, isSqliteUniqueConstraintError } from '../../shared/errors.js';
import type { SearchEventsFilters, UpdateEventInput } from './events.schema.js';
import type { EventCategory, EventRecord } from './events.types.js';

const EVENT_COLUMNS = `
  id, event_code, name, venue, category, description,
  event_date, ticket_price, available_seats, deleted_at, created_at, updated_at
`;

function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, (ch) => `\\${ch}`);
}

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
        `SELECT ${EVENT_COLUMNS}
         FROM events
         WHERE deleted_at IS NULL AND event_date > ?
         ORDER BY event_date ASC, created_at ASC, id ASC`,
      )
      .all(nowIso) as EventRow[];

    return rows.map(mapEventRow);
  }

  searchUpcoming(nowIso: string, filters: SearchEventsFilters): EventRecord[] {
    const conditions: string[] = ['deleted_at IS NULL', 'event_date > ?'];
    const params: Array<string | number> = [nowIso];

    if (filters.name !== undefined) {
      conditions.push("LOWER(name) LIKE LOWER(?) ESCAPE '\\'");
      params.push(`%${escapeLikePattern(filters.name)}%`);
    }
    if (filters.venue !== undefined) {
      conditions.push("LOWER(venue) LIKE LOWER(?) ESCAPE '\\'");
      params.push(`%${escapeLikePattern(filters.venue)}%`);
    }
    if (filters.category !== undefined) {
      conditions.push('category = ?');
      params.push(filters.category);
    }
    if (filters.startDate !== undefined) {
      conditions.push('event_date >= ?');
      params.push(filters.startDate);
    }
    if (filters.endDate !== undefined) {
      conditions.push('event_date <= ?');
      params.push(filters.endDate);
    }
    if (filters.minPrice !== undefined) {
      conditions.push('ticket_price >= ?');
      params.push(filters.minPrice);
    }
    if (filters.maxPrice !== undefined) {
      conditions.push('ticket_price <= ?');
      params.push(filters.maxPrice);
    }

    const sql = `
      SELECT ${EVENT_COLUMNS}
      FROM events
      WHERE ${conditions.join(' AND ')}
      ORDER BY event_date ASC, created_at ASC, id ASC
    `;

    const rows = this.db.prepare(sql).all(...params) as EventRow[];
    return rows.map(mapEventRow);
  }

  getById(id: string): EventRecord {
    const row = this.db
      .prepare(
        `SELECT ${EVENT_COLUMNS}
         FROM events
         WHERE id = ? AND deleted_at IS NULL`,
      )
      .get(id) as EventRow | undefined;

    if (!row) {
      throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found');
    }

    return mapEventRow(row);
  }

  updateEvent(id: string, input: UpdateEventInput, nowIso: string): EventRecord {
    try {
      const result = this.db
        .prepare(
          `UPDATE events
           SET event_code = ?,
               name = ?,
               venue = ?,
               category = ?,
               description = ?,
               event_date = ?,
               ticket_price = ?,
               updated_at = ?
           WHERE id = ? AND deleted_at IS NULL`,
        )
        .run(
          input.eventCode,
          input.name,
          input.venue,
          input.category,
          input.description,
          input.eventDate,
          input.ticketPrice,
          nowIso,
          id,
        );

      if (result.changes === 0) {
        throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found');
      }
    } catch (err) {
      if (isSqliteUniqueConstraintError(err)) {
        throw conflict('EVENT_CODE_ALREADY_EXISTS', 'An event with this event code already exists');
      }
      throw err;
    }

    const updated = this.db
      .prepare(`SELECT ${EVENT_COLUMNS} FROM events WHERE id = ?`)
      .get(id) as EventRow;

    return mapEventRow(updated);
  }

  softDeleteEvent(id: string, nowIso: string): void {
    const tx = this.db.transaction(() => {
      const event = this.db
        .prepare('SELECT id, event_date FROM events WHERE id = ? AND deleted_at IS NULL')
        .get(id) as { id: string; event_date: string } | undefined;

      if (!event) {
        throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found');
      }

      if (event.event_date > nowIso) {
        const activeBooking = this.db
          .prepare("SELECT id FROM bookings WHERE event_id = ? AND status = 'CONFIRMED' LIMIT 1")
          .get(id) as { id: string } | undefined;

        if (activeBooking) {
          throw conflict(
            'EVENT_HAS_ACTIVE_BOOKINGS',
            'Cannot delete an upcoming event that has confirmed bookings',
          );
        }
      }

      this.db
        .prepare('UPDATE events SET deleted_at = ?, updated_at = ? WHERE id = ?')
        .run(nowIso, nowIso, id);
    });

    tx.immediate();
  }

  addSeats(id: string, seats: number, nowIso: string): EventRecord {
    const tx = this.db.transaction(() => {
      const existing = this.db
        .prepare(
          'SELECT id, event_date, available_seats FROM events WHERE id = ? AND deleted_at IS NULL',
        )
        .get(id) as { id: string; event_date: string; available_seats: number } | undefined;

      if (!existing) {
        throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found');
      }

      if (existing.event_date <= nowIso) {
        throw conflict('EVENT_ALREADY_STARTED', 'Cannot add seats to an event that has started');
      }

      const confirmedRow = this.db
        .prepare(
          "SELECT COALESCE(SUM(tickets), 0) AS sum FROM bookings WHERE event_id = ? AND status = 'CONFIRMED'",
        )
        .get(id) as { sum: number };

      const newAvailable = existing.available_seats + seats;
      const totalCapacity = newAvailable + confirmedRow.sum;
      if (!Number.isSafeInteger(newAvailable) || !Number.isSafeInteger(totalCapacity)) {
        throw new AppError(
          400,
          'INVENTORY_OUT_OF_RANGE',
          'Seat addition would exceed safe integer capacity',
        );
      }

      this.db
        .prepare(
          'UPDATE events SET available_seats = available_seats + ?, updated_at = ? WHERE id = ?',
        )
        .run(seats, nowIso, id);

      const updated = this.db
        .prepare(`SELECT ${EVENT_COLUMNS} FROM events WHERE id = ?`)
        .get(id) as EventRow;

      return mapEventRow(updated);
    });

    return tx.immediate();
  }
}
