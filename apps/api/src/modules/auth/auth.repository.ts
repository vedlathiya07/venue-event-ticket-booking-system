import type Database from 'better-sqlite3';
import type { UserRecord, UserRole } from './auth.types.js';

interface UserRow {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  role: UserRole;
  created_at: string;
  updated_at: string;
}

function mapRow(row: UserRow): UserRecord {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    passwordHash: row.password_hash,
    role: row.role,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export class AuthRepository {
  constructor(private readonly db: Database.Database) {}

  createUser(input: {
    id: string;
    name: string;
    email: string;
    passwordHash: string;
    role: UserRole;
    now: string;
  }): UserRecord {
    this.db
      .prepare(
        `
        INSERT INTO users (id, name, email, password_hash, role, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `,
      )
      .run(input.id, input.name, input.email, input.passwordHash, input.role, input.now, input.now);

    return {
      id: input.id,
      name: input.name,
      email: input.email,
      passwordHash: input.passwordHash,
      role: input.role,
      createdAt: input.now,
      updatedAt: input.now,
    };
  }

  findByEmail(email: string): UserRecord | undefined {
    const row = this.db
      .prepare(
        'SELECT id, name, email, password_hash, role, created_at, updated_at FROM users WHERE email = ?',
      )
      .get(email) as UserRow | undefined;

    return row ? mapRow(row) : undefined;
  }

  findById(id: string): UserRecord | undefined {
    const row = this.db
      .prepare(
        'SELECT id, name, email, password_hash, role, created_at, updated_at FROM users WHERE id = ?',
      )
      .get(id) as UserRow | undefined;

    return row ? mapRow(row) : undefined;
  }
}
