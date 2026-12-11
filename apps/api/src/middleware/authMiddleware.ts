import type { NextFunction, Request, RequestHandler, Response } from 'express';
import type Database from 'better-sqlite3';
import type { EnvConfig } from '../config/env.js';
import { AuthRepository } from '../modules/auth/auth.repository.js';
import { AUTH_COOKIE_NAME, verifyAuthToken } from '../modules/auth/auth.tokens.js';
import { toPublicUser } from '../modules/auth/auth.types.js';
import { AppError, unauthorized } from '../shared/errors.js';

const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function extractBearerToken(authHeader: string | undefined): string | undefined {
  if (authHeader === undefined) {
    return undefined;
  }
  if (!authHeader.startsWith('Bearer ')) {
    throw unauthorized('Malformed Authorization header');
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    throw unauthorized('Missing bearer token');
  }
  return token;
}

function verifySameOriginForCookie(req: Request, env: EnvConfig): void {
  if (!STATE_CHANGING_METHODS.has(req.method)) {
    return;
  }

  const originHeader = req.get('origin');
  const refererHeader = req.get('referer');

  let requestOrigin: string | undefined;
  if (originHeader) {
    requestOrigin = originHeader;
  } else if (refererHeader) {
    try {
      requestOrigin = new URL(refererHeader).origin;
    } catch {
      throw new AppError(403, 'CSRF_FORBIDDEN', 'Invalid request origin');
    }
  }

  if (requestOrigin && requestOrigin !== env.CORS_ORIGIN) {
    throw new AppError(403, 'CSRF_FORBIDDEN', 'Cross-origin request rejected');
  }
}

export function createAuthenticateMiddleware(
  db: Database.Database,
  env: EnvConfig,
): RequestHandler {
  const repo = new AuthRepository(db);

  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      const bearerToken = extractBearerToken(req.get('authorization'));
      const cookieToken =
        typeof req.cookies?.[AUTH_COOKIE_NAME] === 'string' &&
        req.cookies[AUTH_COOKIE_NAME].length > 0
          ? req.cookies[AUTH_COOKIE_NAME]
          : undefined;

      if (bearerToken && cookieToken && bearerToken !== cookieToken) {
        throw new AppError(
          401,
          'CONFLICTING_CREDENTIALS',
          'Conflicting authentication credentials provided',
        );
      }

      const token = bearerToken ?? cookieToken;
      if (!token) {
        throw unauthorized('Authentication required');
      }

      if (!bearerToken && cookieToken) {
        verifySameOriginForCookie(req, env);
      }

      let payload;
      try {
        payload = verifyAuthToken(token, env);
      } catch {
        throw unauthorized('Invalid or expired authentication token');
      }

      // Always resolve identity and role from the database rather than trusting token claims alone.
      const user = repo.findById(payload.sub);
      if (!user) {
        throw unauthorized('Invalid or expired authentication token');
      }

      req.user = toPublicUser(user);
      next();
    } catch (err) {
      next(err);
    }
  };
}
