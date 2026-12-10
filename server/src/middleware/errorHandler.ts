import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { getConfig } from '../config/env';

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof ZodError) {
    res.status(400).json({
      error: 'Validation failed',
      details: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message }))
    });
    return;
  }

  const isProd = getConfig().nodeEnv === 'production';
  const message =
    !isProd && err instanceof Error ? err.message : 'An unexpected server error occurred.';

  if (!isProd && err instanceof Error) {
    console.error('[server error]', err);
  }

  res.status(500).json({ error: message });
}
