import type { NextFunction, Request, Response } from 'express';
import { AppError, isSqliteBusyError } from '../shared/errors.js';

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      error: {
        code: err.code,
        message: err.message,
        ...(err.fieldErrors ? { fieldErrors: err.fieldErrors } : {}),
      },
    });
    return;
  }

  if (isSqliteBusyError(err)) {
    res.status(503).json({
      error: {
        code: 'DATABASE_BUSY',
        message: 'Service is temporarily busy. Please try again.',
      },
    });
    return;
  }

  if (err instanceof SyntaxError && 'body' in err) {
    res.status(400).json({
      error: {
        code: 'INVALID_JSON',
        message: 'Malformed JSON request body',
      },
    });
    return;
  }

  const message = err instanceof Error ? err.message : 'Unexpected server error';
  if (process.env.NODE_ENV !== 'test') {
    console.error('[API Error]', message);
  }

  res.status(500).json({
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: 'An unexpected error occurred',
    },
  });
}
