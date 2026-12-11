import type { NextFunction, Request, RequestHandler, Response } from 'express';
import type { UserRole } from '../modules/auth/auth.types.js';
import { forbidden, unauthorized } from '../shared/errors.js';

export function requireRole(...allowedRoles: UserRole[]): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(unauthorized('Authentication required'));
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      next(forbidden('Administrator access required'));
      return;
    }

    next();
  };
}
