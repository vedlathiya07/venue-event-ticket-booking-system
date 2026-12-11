import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadEnv } from '../config/env.js';
import { createDatabaseConnection } from './connection.js';
import { runMigrations } from './migrator.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const apiRoot = path.resolve(__dirname, '../..');

function daysFromNowIso(days: number, hourUtc = 18): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + days);
  date.setUTCHours(hourUtc, 0, 0, 0);
  return date.toISOString();
}

async function seed(): Promise<void> {
  const env = loadEnv();
  const dbPath = path.isAbsolute(env.DATABASE_PATH)
    ? env.DATABASE_PATH
    : path.resolve(apiRoot, env.DATABASE_PATH);

  const db = createDatabaseConnection(dbPath);

  try {
    runMigrations(db);
    const now = new Date().toISOString();

    const demoUsers = [
      {
        id: '11111111-1111-4111-8111-111111111111',
        name: 'Demo User',
        email: 'user@venue.dev',
        passwordHash: await bcrypt.hash('User@1234', 10),
        role: 'USER',
      },
      {
        id: '22222222-2222-4222-8222-222222222222',
        name: 'Venue Admin',
        email: 'admin@venue.dev',
        passwordHash: await bcrypt.hash('Admin@1234', 10),
        role: 'ADMIN',
      },
    ];

    const upsertUser = db.prepare(`
      INSERT INTO users (id, name, email, password_hash, role, created_at, updated_at)
      VALUES (@id, @name, @email, @passwordHash, @role, @now, @now)
      ON CONFLICT(email) DO NOTHING
    `);

    const demoEvents = [
      {
        id: 'evt-001',
        eventCode: 'CON-2026-INDIE',
        name: 'Greenhouse Sessions: Indie Acoustic Night',
        venue: 'Botanical Amphitheatre, Bengaluru',
        category: 'CONCERT',
        description:
          'An intimate open-air evening of stripped-back acoustic sets under the conservatory canopy.',
        eventDate: daysFromNowIso(7, 19),
        ticketPrice: 45000,
        availableSeats: 120,
      },
      {
        id: 'evt-002',
        eventCode: 'CONF-2026-CRAFT',
        name: 'Software Craftspersonship Summit',
        venue: 'Civic Convention Hall, Pune',
        category: 'CONFERENCE',
        description:
          'Full-day practitioner conference on TDD, evolutionary architecture, and sustainable delivery.',
        eventDate: daysFromNowIso(14, 9),
        ticketPrice: 129000,
        availableSeats: 85,
      },
      {
        id: 'evt-003',
        eventCode: 'THE-2026-GLASS',
        name: 'The Glass Conservatory',
        venue: 'National Repertory Theatre, Mumbai',
        category: 'THEATRE',
        description:
          'A contemporary two-act drama exploring memory, architecture, and family resilience.',
        eventDate: daysFromNowIso(21, 19),
        ticketPrice: 65000,
        availableSeats: 48,
      },
      {
        id: 'evt-004',
        eventCode: 'SPT-2026-METRO',
        name: 'Metro Half Marathon & Track Finals',
        venue: 'Central Athletics Stadium, Hyderabad',
        category: 'SPORTS',
        description:
          'Evening floodlit 10K and 5K track finals featuring regional club relays.',
        eventDate: daysFromNowIso(28, 17),
        ticketPrice: 30000,
        availableSeats: 250,
      },
      {
        id: 'evt-005',
        eventCode: 'WKS-2026-CERAM',
        name: 'Wheel-Thrown Stoneware Intensive',
        venue: 'Kiln & Courtyard Studio, Ahmedabad',
        category: 'WORKSHOP',
        description:
          'Hands-on weekend studio workshop covering centering, trimming, and matte mineral glazes.',
        eventDate: daysFromNowIso(10, 11),
        ticketPrice: 80000,
        availableSeats: 0,
      },
      {
        id: 'evt-006',
        eventCode: 'FST-2026-HARV',
        name: 'Autumn Jazz & Harvest Courtyard',
        venue: 'Old Mill Grounds, Kochi',
        category: 'FESTIVAL',
        description:
          'Two stages of modern jazz quartets paired with regional roasters and culinary makers.',
        eventDate: daysFromNowIso(35, 16),
        ticketPrice: 95000,
        availableSeats: 160,
      },
    ];

    const upsertEvent = db.prepare(`
      INSERT INTO events (
        id, event_code, name, venue, category, description,
        event_date, ticket_price, available_seats, deleted_at, created_at, updated_at
      ) VALUES (
        @id, @eventCode, @name, @venue, @category, @description,
        @eventDate, @ticketPrice, @availableSeats, NULL, @now, @now
      )
      ON CONFLICT(event_code) DO NOTHING
    `);

    const seedTx = db.transaction(() => {
      for (const user of demoUsers) {
        upsertUser.run({ ...user, now });
      }
      for (const event of demoEvents) {
        upsertEvent.run({ ...event, now });
      }

      const existingBooking = db
        .prepare('SELECT id FROM bookings WHERE user_id = ? LIMIT 1')
        .get('11111111-1111-4111-8111-111111111111');

      if (!existingBooking) {
        const ref = `VEN-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
        db.prepare(`
          INSERT INTO bookings (
            id, booking_reference, user_id, event_id, tickets,
            ticket_price_at_booking, total_price, status, booked_at, cancelled_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, 'CONFIRMED', ?, NULL)
        `).run(
          'bkg-seed-001',
          ref,
          '11111111-1111-4111-8111-111111111111',
          'evt-001',
          2,
          45000,
          90000,
          now,
        );
      }
    });

    seedTx();
    console.log('Seed completed successfully.');
    console.log('Demo User:  user@venue.dev / User@1234');
    console.log('Demo Admin: admin@venue.dev / Admin@1234');
  } finally {
    db.close();
  }
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
