import type { NextFunction, Request, Response } from 'express';
import { getConfig } from '../config/env';
import { getDb } from '../db/connection';
import { verifySessionToken } from '../services/security';

export interface AuthenticatedUser {
  id: string;
  email: string;
  fullName: string;
  role: string;
  city: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

export const SESSION_COOKIE_NAME = 'coliving_session';

function extractUserFromRequest(req: Request): AuthenticatedUser | null {
  const token = req.cookies?.[SESSION_COOKIE_NAME];
  if (!token || typeof token !== 'string') return null;

  const config = getConfig();
  const payload = verifySessionToken(token, config.sessionSecret);
  if (!payload) return null;

  const db = getDb();
  const userRow = db
    .prepare('SELECT id, email, full_name, role, city, token_version FROM users WHERE id = ?')
    .get(payload.sub) as
    | {
        id: string;
        email: string;
        full_name: string;
        role: string;
        city: string;
        token_version: number;
      }
    | undefined;

  if (!userRow || userRow.token_version !== payload.ver) {
    return null;
  }

  return {
    id: userRow.id,
    email: userRow.email,
    fullName: userRow.full_name,
    role: userRow.role,
    city: userRow.city
  };
}

export function attachOptionalUser(req: Request, _res: Response, next: NextFunction): void {
  const user = extractUserFromRequest(req);
  if (user) {
    req.user = user;
  }
  next();
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const user = extractUserFromRequest(req);
  if (!user) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  req.user = user;
  next();
}
