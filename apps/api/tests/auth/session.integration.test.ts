import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { createTempTestDb, type TempTestDb } from '../helpers/testDb.js';

describe('Session restoration & logout — Cycle I', () => {
  let testDb: TempTestDb;

  beforeEach(() => {
    testDb = createTempTestDb('venue-auth-sess-');
  });

  afterEach(() => {
    testDb.cleanup();
  });

  it('restores session via GET /api/auth/me and clears cookie session on POST /api/auth/logout', async () => {
    const app = createApp({ db: testDb.db });
    const agent = request.agent(app);

    const regRes = await agent.post('/api/auth/register').send({
      name: 'Neha Kulkarni',
      email: 'neha@example.com',
      password: 'Password123!',
    });
    expect(regRes.status).toBe(201);

    const meBeforeLogout = await agent.get('/api/auth/me');
    expect(meBeforeLogout.status).toBe(200);
    expect(meBeforeLogout.body.user).toMatchObject({
      name: 'Neha Kulkarni',
      email: 'neha@example.com',
      role: 'USER',
    });

    const logoutRes = await agent.post('/api/auth/logout');
    expect(logoutRes.status).toBe(200);
    expect(String(logoutRes.headers['set-cookie'])).toContain('venue_token=;');

    const meAfterLogout = await agent.get('/api/auth/me');
    expect(meAfterLogout.status).toBe(401);
  });
});
