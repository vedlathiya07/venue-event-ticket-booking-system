import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createDatabaseConnection } from '../src/database/connection.js';
import { runMigrations } from '../src/database/migrator.js';
import { initializeProductionData } from '../src/database/production-init.js';

describe('Production Data Initialization', () => {
  let tmpDir: string;
  let dbPath: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'venue-prod-init-'));
    dbPath = path.join(tmpDir, 'test.sqlite');
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('skips initialization when SEED_DEMO_DATA is false', async () => {
    const db = createDatabaseConnection(dbPath);
    try {
      runMigrations(db);
      await initializeProductionData(db, {
        SEED_DEMO_DATA: false,
        ADMIN_EMAIL: undefined,
        ADMIN_PASSWORD: undefined,
      });

      const eventCount = db.prepare('SELECT COUNT(*) as count FROM events').get() as { count: number };
      expect(eventCount.count).toBe(0);
    } finally {
      db.close();
    }
  });

  it('seeds 30 demo events across all 6 categories when enabled', async () => {
    const db = createDatabaseConnection(dbPath);
    try {
      runMigrations(db);
      await initializeProductionData(db, {
        SEED_DEMO_DATA: true,
        ADMIN_EMAIL: undefined,
        ADMIN_PASSWORD: undefined,
      });

      const eventCount = db.prepare('SELECT COUNT(*) as count FROM events').get() as { count: number };
      expect(eventCount.count).toBe(32);

      // Verify all categories are represented
      const categories = db
        .prepare('SELECT DISTINCT category FROM events')
        .all() as Array<{ category: string }>;
      const categorySet = new Set(categories.map((c) => c.category));
      expect(categorySet).toContain('CONCERT');
      expect(categorySet).toContain('CONFERENCE');
      expect(categorySet).toContain('THEATRE');
      expect(categorySet).toContain('SPORTS');
      expect(categorySet).toContain('WORKSHOP');
      expect(categorySet).toContain('FESTIVAL');
      expect(categorySet.size).toBe(6);
    } finally {
      db.close();
    }
  });

  it('is idempotent - running twice does not duplicate events', async () => {
    const db = createDatabaseConnection(dbPath);
    try {
      runMigrations(db);
      await initializeProductionData(db, {
        SEED_DEMO_DATA: true,
        ADMIN_EMAIL: undefined,
        ADMIN_PASSWORD: undefined,
      });
      await initializeProductionData(db, {
        SEED_DEMO_DATA: true,
        ADMIN_EMAIL: undefined,
        ADMIN_PASSWORD: undefined,
      });

      const eventCount = db.prepare('SELECT COUNT(*) as count FROM events').get() as { count: number };
      expect(eventCount.count).toBe(32);
    } finally {
      db.close();
    }
  });

  it('provisions admin user when ADMIN_EMAIL and ADMIN_PASSWORD are provided', async () => {
    const db = createDatabaseConnection(dbPath);
    try {
      runMigrations(db);
      await initializeProductionData(db, {
        SEED_DEMO_DATA: true,
        ADMIN_EMAIL: 'admin@production.example.com',
        ADMIN_PASSWORD: 'SecureAdminPass123',
      });

      const admin = db
        .prepare('SELECT id, email, role FROM users WHERE email = ?')
        .get('admin@production.example.com') as { id: string; email: string; role: string } | undefined;
      expect(admin).toBeDefined();
      expect(admin?.role).toBe('ADMIN');
      expect(admin?.email).toBe('admin@production.example.com');
    } finally {
      db.close();
    }
  });

  it('does not duplicate admin user on repeated execution', async () => {
    const db = createDatabaseConnection(dbPath);
    try {
      runMigrations(db);
      await initializeProductionData(db, {
        SEED_DEMO_DATA: true,
        ADMIN_EMAIL: 'admin@production.example.com',
        ADMIN_PASSWORD: 'SecureAdminPass123',
      });
      await initializeProductionData(db, {
        SEED_DEMO_DATA: true,
        ADMIN_EMAIL: 'admin@production.example.com',
        ADMIN_PASSWORD: 'SecureAdminPass123',
      });

      const adminCount = db
        .prepare('SELECT COUNT(*) as count FROM users WHERE email = ?')
        .get('admin@production.example.com') as { count: number };
      expect(adminCount.count).toBe(1);
    } finally {
      db.close();
    }
  });

  it('hashes admin password with bcrypt', async () => {
    const db = createDatabaseConnection(dbPath);
    try {
      runMigrations(db);
      await initializeProductionData(db, {
        SEED_DEMO_DATA: true,
        ADMIN_EMAIL: 'admin@production.example.com',
        ADMIN_PASSWORD: 'SecureAdminPass123',
      });

      const admin = db
        .prepare('SELECT password_hash FROM users WHERE email = ?')
        .get('admin@production.example.com') as { password_hash: string } | undefined;
      expect(admin?.password_hash).toBeDefined();
      expect(admin?.password_hash.startsWith('$2')).toBe(true); // bcrypt hash prefix
    } finally {
      db.close();
    }
  });

  it('does not provision admin when credentials are not provided', async () => {
    const db = createDatabaseConnection(dbPath);
    try {
      runMigrations(db);
      await initializeProductionData(db, {
        SEED_DEMO_DATA: true,
        ADMIN_EMAIL: undefined,
        ADMIN_PASSWORD: undefined,
      });

      const userCount = db.prepare('SELECT COUNT(*) as count FROM users').get() as { count: number };
      expect(userCount.count).toBe(0);
    } finally {
      db.close();
    }
  });

  it('events have unique event codes', async () => {
    const db = createDatabaseConnection(dbPath);
    try {
      runMigrations(db);
      await initializeProductionData(db, {
        SEED_DEMO_DATA: true,
        ADMIN_EMAIL: undefined,
        ADMIN_PASSWORD: undefined,
      });

      const codes = db.prepare('SELECT event_code FROM events').all() as Array<{ event_code: string }>;
      const codeSet = new Set(codes.map((c) => c.event_code));
      expect(codeSet.size).toBe(32);
    } finally {
      db.close();
    }
  });

  it('events have future dates within 90 days', async () => {
    const db = createDatabaseConnection(dbPath);
    try {
      runMigrations(db);
      await initializeProductionData(db, {
        SEED_DEMO_DATA: true,
        ADMIN_EMAIL: undefined,
        ADMIN_PASSWORD: undefined,
      });

      const now = new Date();
      const ninetyDaysLater = new Date(now.getTime() + 90 * 24 * 60 * 60 * 1000);

      const events = db
        .prepare('SELECT event_date FROM events')
        .all() as Array<{ event_date: string }>;

      for (const event of events) {
        const eventDate = new Date(event.event_date);
        expect(eventDate.getTime()).toBeGreaterThan(now.getTime());
        expect(eventDate.getTime()).toBeLessThanOrEqual(ninetyDaysLater.getTime());
      }
    } finally {
      db.close();
    }
  });

  it('includes some sold-out events (available_seats = 0)', async () => {
    const db = createDatabaseConnection(dbPath);
    try {
      runMigrations(db);
      await initializeProductionData(db, {
        SEED_DEMO_DATA: true,
        ADMIN_EMAIL: undefined,
        ADMIN_PASSWORD: undefined,
      });

      const soldOutCount = db
        .prepare('SELECT COUNT(*) as count FROM events WHERE available_seats = 0')
        .get() as { count: number };
      expect(soldOutCount.count).toBeGreaterThan(0);
    } finally {
      db.close();
    }
  });

  it('events have varied ticket prices', async () => {
    const db = createDatabaseConnection(dbPath);
    try {
      runMigrations(db);
      await initializeProductionData(db, {
        SEED_DEMO_DATA: true,
        ADMIN_EMAIL: undefined,
        ADMIN_PASSWORD: undefined,
      });

      const prices = db.prepare('SELECT ticket_price FROM events').all() as Array<{ ticket_price: number }>;
      const uniquePrices = new Set(prices.map((p) => p.ticket_price));
      // Should have multiple different price points
      expect(uniquePrices.size).toBeGreaterThan(10);
    } finally {
      db.close();
    }
  });

  it('does not overwrite existing events or bookings', async () => {
    const db = createDatabaseConnection(dbPath);
    try {
      runMigrations(db);

      // Pre-seed some data
      const now = new Date().toISOString();
      db.prepare(`
        INSERT INTO events (id, event_code, name, venue, category, event_date, ticket_price, available_seats, created_at, updated_at)
        VALUES ('pre-existing-1', 'PRE-EXISTING', 'Pre-existing Event', 'Test Venue', 'CONCERT', ?, 50000, 100, ?, ?)
      `).run(now, now, now);

      // Add a booking for the pre-existing event
      const userId = crypto.randomUUID();
      db.prepare(`
        INSERT INTO users (id, name, email, password_hash, role, created_at, updated_at)
        VALUES (?, 'Test User', 'test@example.com', 'hash', 'USER', ?, ?)
      `).run(userId, now, now);

      db.prepare(`
        INSERT INTO bookings (id, booking_reference, user_id, event_id, tickets, ticket_price_at_booking, total_price, status, booked_at)
        VALUES ('booking-1', 'VEN-TEST01', ?, 'pre-existing-1', 2, 50000, 100000, 'CONFIRMED', ?)
      `).run(userId, now);

      // Run initialization
      await initializeProductionData(db, {
        SEED_DEMO_DATA: true,
        ADMIN_EMAIL: undefined,
        ADMIN_PASSWORD: undefined,
      });

      // Verify pre-existing event and booking are preserved
      const preEvent = db
        .prepare('SELECT * FROM events WHERE id = ?')
        .get('pre-existing-1') as { id: string; event_code: string; name: string } | undefined;
      expect(preEvent).toBeDefined();
      expect(preEvent?.event_code).toBe('PRE-EXISTING');

      const booking = db
        .prepare('SELECT * FROM bookings WHERE id = ?')
        .get('booking-1') as { id: string; booking_reference: string } | undefined;
      expect(booking).toBeDefined();
      expect(booking?.booking_reference).toBe('VEN-TEST01');

      // Should have 32 new events + 1 pre-existing = 33 total
      const eventCount = db.prepare('SELECT COUNT(*) as count FROM events').get() as { count: number };
      expect(eventCount.count).toBe(33);
    } finally {
      db.close();
    }
  });
});