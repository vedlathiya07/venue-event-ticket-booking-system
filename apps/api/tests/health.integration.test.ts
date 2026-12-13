import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { createDatabaseConnection } from '../src/database/connection.js';
import { runMigrations } from '../src/database/migrator.js';

describe('GET /api/health', () => {
  let tmpDir: string;
  let dbPath: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'venue-health-'));
    dbPath = path.join(tmpDir, 'test.sqlite');
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('returns 200 ok when connected to persistent SQLite database', async () => {
    const db = createDatabaseConnection(dbPath);
    try {
      runMigrations(db);
      const app = createApp({ db });
      const res = await request(app).get('/api/health');
      expect(res.status).toBe(200);
      expect(res.body).toEqual({
        success: true,
        status: 'ok',
        service: 'venue-api',
        environment: 'test',
      });
    } finally {
      db.close();
    }
  });
});
