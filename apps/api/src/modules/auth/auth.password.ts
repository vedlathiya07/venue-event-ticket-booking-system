import bcrypt from 'bcryptjs';

// Cost factor 10 provides strong brute-force resistance while keeping login/register <100ms.
const BCRYPT_ROUNDS = 10;

export function hashPassword(plainText: string): Promise<string> {
  return bcrypt.hash(plainText, BCRYPT_ROUNDS);
}

export function verifyPassword(plainText: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plainText, hash);
}
