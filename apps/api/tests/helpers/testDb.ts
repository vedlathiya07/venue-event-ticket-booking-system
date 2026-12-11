import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type Database from 'better-sqlite3';
import { createDatabaseConnection } from '../../src/database/connection.js';
import { runMigrations } from '../../src/database/migrator.js';

export interface TempTestDb {
  db: Database.Database;
  dbPath: string;
  reopen: () => Database.Database;
  cleanup: () => void;
}

export function createTempTestDb(prefix = 'venue-test-'): TempTestDb {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  const dbPath = path.join(tmpDir, 'test.sqlite');
  const db = createDatabaseConnection(dbPath);
  runMigrations(db);

  return {
    db,
    dbPath,
    reopen: () => createDatabaseConnection(dbPath),
    cleanup: () => {
      try {
        db.close();
      } catch {
        // Already closed by test
      }
      fs.rmSync(tmpDir, { recursive: true, force: true });
    },
  };
}
