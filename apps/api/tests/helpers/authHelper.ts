import type Database from 'better-sqlite3';
import crypto from 'node:crypto';
import type { EnvConfig } from '../../src/config/env.js';
import { hashPassword } from '../../src/modules/auth/auth.password.js';
import { signAuthToken } from '../../src/modules/auth/auth.tokens.js';
import type { UserRole } from '../../src/modules/auth/auth.types.js';

export async function seedUserAndToken(
  db: Database.Database,
  env: EnvConfig,
  options: { role: UserRole; email?: string; name?: string },
): Promise<{ userId: string; token: string }> {
  const userId = crypto.randomUUID();
  const now = new Date().toISOString();
  const passwordHash = await hashPassword('Password123!');
  const email = options.email ?? `${options.role.toLowerCase()}-${userId.slice(0, 6)}@venue.dev`;

  db.prepare(
    `INSERT INTO users (id, name, email, password_hash, role, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).run(userId, options.name ?? `Test ${options.role}`, email, passwordHash, options.role, now, now);

  const token = signAuthToken({ sub: userId, role: options.role }, env);
  return { userId, token };
}
