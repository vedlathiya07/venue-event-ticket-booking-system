import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

const e2eDbPath = path.resolve('apps/api/data/e2e.sqlite');
for (const suffix of ['', '-wal', '-shm']) {
  if (fs.existsSync(`${e2eDbPath}${suffix}`)) {
    fs.rmSync(`${e2eDbPath}${suffix}`, { force: true });
  }
}

const env = {
  ...process.env,
  NODE_ENV: 'test',
  PORT: '4000',
  DATABASE_PATH: e2eDbPath,
  CORS_ORIGIN: 'http://localhost:5173',
  JWT_SECRET: 'e2e-test-secret-key-at-least-32-chars',
};

execSync('npm run db:migrate --workspace=apps/api', { env, stdio: 'inherit' });
execSync('npm run db:seed --workspace=apps/api', { env, stdio: 'inherit' });
execSync('npx tsx apps/api/src/server.ts', { env, stdio: 'inherit' });
