import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadEnv } from '../config/env.js';
import { createDatabaseConnection } from './connection.js';
import { runMigrations } from './migrator.js';
import { initializeProductionData } from './production-init.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const apiRoot = path.resolve(__dirname, '../..');

async function seed(): Promise<void> {
  const env = loadEnv();

  // Allow seed in production only if SEED_DEMO_DATA is explicitly enabled
  if (env.NODE_ENV === 'production' && !env.SEED_DEMO_DATA) {
    console.error('Seed script cannot run in production environment.');
    console.error('Set SEED_DEMO_DATA=true to enable production seeding.');
    process.exit(1);
  }

  const dbPath = path.isAbsolute(env.DATABASE_PATH)
    ? env.DATABASE_PATH
    : path.resolve(apiRoot, env.DATABASE_PATH);

  const db = createDatabaseConnection(dbPath);

  try {
    runMigrations(db);

    // Use the shared production initialization for demo data
    await initializeProductionData(db, {
      SEED_DEMO_DATA: true,
      ADMIN_EMAIL: undefined,
      ADMIN_PASSWORD: undefined,
    });

    // Add development-only demo users and a sample booking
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

    const devTx = db.transaction(() => {
      for (const user of demoUsers) {
        upsertUser.run({ ...user, now });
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

    devTx();
    console.log('Development seed completed successfully.');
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
