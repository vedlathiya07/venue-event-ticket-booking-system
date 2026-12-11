import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadEnv } from '../config/env.js';
import { createDatabaseConnection } from './connection.js';
import { runMigrations } from './migrator.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const apiRoot = path.resolve(__dirname, '../..');

const env = loadEnv();
const dbPath = path.isAbsolute(env.DATABASE_PATH)
  ? env.DATABASE_PATH
  : path.resolve(apiRoot, env.DATABASE_PATH);

const db = createDatabaseConnection(dbPath);
try {
  const applied = runMigrations(db);
  if (applied.length === 0) {
    console.log('Database is already up to date.');
  } else {
    console.log(`Applied migrations: ${applied.join(', ')}`);
  }
} finally {
  db.close();
}
