import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import type { Clock } from '../../shared/clock.js';
import type { EnvConfig } from '../../config/env.js';
import { AuthRepository } from './auth.repository.js';
import { signAuthToken } from './auth.tokens.js';
import { toPublicUser, type PublicUser } from './auth.types.js';

// Cost factor 10 balances brute-force resistance with <100ms interactive auth latency.
const BCRYPT_ROUNDS = 10;

export class AuthService {
  constructor(
    private readonly repo: AuthRepository,
    private readonly env: EnvConfig,
    private readonly clock: Clock,
  ) {}

  async register(input: {
    name: string;
    email: string;
    password: string;
  }): Promise<{ user: PublicUser; token: string }> {
    const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
    const now = this.clock().toISOString();

    const user = this.repo.createUser({
      id: crypto.randomUUID(),
      name: input.name,
      email: input.email,
      passwordHash,
      role: 'USER',
      now,
    });

    const token = signAuthToken({ sub: user.id, role: user.role }, this.env);
    return { user: toPublicUser(user), token };
  }
}
