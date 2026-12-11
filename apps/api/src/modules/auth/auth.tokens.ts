import jwt from 'jsonwebtoken';
import type { Response } from 'express';
import type { EnvConfig } from '../../config/env.js';
import type { UserRole } from './auth.types.js';

export const AUTH_COOKIE_NAME = 'venue_token';

export interface AuthTokenPayload {
  sub: string;
  role: UserRole;
  iat?: number;
  exp?: number;
}

export function signAuthToken(
  payload: { sub: string; role: UserRole },
  env: EnvConfig,
): string {
  return jwt.sign(payload, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'],
  });
}

export function setAuthCookie(res: Response, token: string, env: EnvConfig): void {
  res.cookie(AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.COOKIE_SECURE || env.NODE_ENV === 'production',
    path: '/',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}
