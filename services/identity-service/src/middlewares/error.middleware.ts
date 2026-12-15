import type { NextFunction, Request, Response } from 'express';
import { AppError } from '@paypilot/shared';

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
        details: err.details,
      },
    });
    return;
  }

  console.error('[identity-service] unhandled error:', err);

  const message =
    process.env.NODE_ENV !== 'production' && err instanceof Error
      ? err.message
      : 'Something went wrong';

  res.status(500).json({
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message,
    },
  });
}
