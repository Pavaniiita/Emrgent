import type { NextFunction, Request, Response } from 'express';
import { getConfig } from '../config/env';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Defense-in-depth CSRF protection for cookie-authenticated endpoints:
 * 1) Cookies are issued with SameSite=Strict/Lax + HttpOnly.
 * 2) State-changing requests must carry the custom `X-Requested-With: coliving-client` header
 *    (which browsers block cross-origin without explicit CORS preflight approval) OR match an allowed Origin.
 */
export function csrfProtection(req: Request, res: Response, next: NextFunction): void {
  if (SAFE_METHODS.has(req.method)) {
    next();
    return;
  }

  const config = getConfig();
  const origin = req.headers.origin;
  if (origin && !config.corsOrigins.includes(origin)) {
    // Also allow same-host origin in single-server deployment (including reverse proxies)
    const rawHost = req.headers['x-forwarded-host'] || req.headers.host;
    const host = Array.isArray(rawHost) ? rawHost[0] : rawHost;
    const expectedSameHost = host ? [`http://${host}`, `https://${host}`] : [];
    if (!expectedSameHost.includes(origin)) {
      res.status(403).json({ error: 'Blocked by CSRF origin policy.' });
      return;
    }
  }

  const xRequestedWith = req.headers['x-requested-with'];
  if (xRequestedWith !== 'coliving-client') {
    res.status(403).json({ error: 'Missing required CSRF protection header.' });
    return;
  }

  next();
}
