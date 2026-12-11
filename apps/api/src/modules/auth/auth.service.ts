import crypto from 'node:crypto';
import type { Clock } from '../../shared/clock.js';
import { unauthorized } from '../../shared/errors.js';
import type { EnvConfig } from '../../config/env.js';
import { hashPassword, verifyPassword } from './auth.password.js';
import { AuthRepository } from './auth.repository.js';
import { signAuthToken } from './auth.tokens.js';
import { toPublicUser, type PublicUser } from './auth.types.js';

// Pre-computed dummy hash to equalize timing when email does not exist.
const DUMMY_BCRYPT_HASH = '$2b$10$abcdefghijklmnopqrstuvABCDEFGHIJKLMNOPQRSTUVWXYZ01234';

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
    const passwordHash = await hashPassword(input.password);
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

  async login(input: {
    email: string;
    password: string;
  }): Promise<{ user: PublicUser; token: string }> {
    const normalizedEmail = input.email.trim().toLowerCase();
    const user = this.repo.findByEmail(normalizedEmail);

    const passwordMatches = user
      ? await verifyPassword(input.password, user.passwordHash)
      : await verifyPassword(input.password, DUMMY_BCRYPT_HASH).then(() => false);

    if (!user || !passwordMatches) {
      throw unauthorized('Invalid email or password');
    }

    const token = signAuthToken({ sub: user.id, role: user.role }, this.env);
    return { user: toPublicUser(user), token };
  }
}
