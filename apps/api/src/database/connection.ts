import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';

export function createDatabaseConnection(databasePath: string): Database.Database {
  if (databasePath === ':memory:') {
    throw new Error('In-memory SQLite database is prohibited by project requirements');
  }

  const resolvedPath = path.resolve(databasePath);
  fs.mkdirSync(path.dirname(resolvedPath), { recursive: true });

  const db = new Database(resolvedPath);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.pragma('busy_timeout = 5000');

  return db;
}
