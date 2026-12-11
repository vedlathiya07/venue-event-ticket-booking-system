import { describe, expect, it } from 'vitest';
import { hashPassword, verifyPassword } from '../../src/modules/auth/auth.password.js';

describe('Password security — Cycle D', () => {
  it('hashes passwords with bcrypt cost >= 10 and never returns plaintext', async () => {
    const hash = await hashPassword('SuperSecret123!');

    expect(hash).not.toBe('SuperSecret123!');
    expect(hash).toMatch(/^\$2[ab]\$10\$/);
  });

  it('verifies matching passwords and rejects non-matching passwords', async () => {
    const hash = await hashPassword('SuperSecret123!');

    await expect(verifyPassword('SuperSecret123!', hash)).resolves.toBe(true);
    await expect(verifyPassword('WrongPassword!', hash)).resolves.toBe(false);
  });
});
