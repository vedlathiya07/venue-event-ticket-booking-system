import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadEnv } from './config/env.js';
import { createDatabaseConnection } from './database/connection.js';
import { runMigrations } from './database/migrator.js';
import { initializeProductionData } from './database/production-init.js';
import { createApp } from './app.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const apiRoot = path.resolve(__dirname, '..');

const env = loadEnv();
const dbPath = path.isAbsolute(env.DATABASE_PATH)
  ? env.DATABASE_PATH
  : path.resolve(apiRoot, env.DATABASE_PATH);

const db = createDatabaseConnection(dbPath);
runMigrations(db);
await initializeProductionData(db, {
  SEED_DEMO_DATA: env.SEED_DEMO_DATA,
  ADMIN_EMAIL: env.ADMIN_EMAIL,
  ADMIN_PASSWORD: env.ADMIN_PASSWORD,
});

const app = createApp({ db, env });

const server = app.listen(env.PORT, () => {
  console.log(`Venue API listening on http://localhost:${env.PORT}`);
});

function shutdown(signal: string): void {
  console.log(`Received ${signal}, shutting down gracefully...`);
  server.close(() => {
    db.close();
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
