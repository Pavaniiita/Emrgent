import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { getConfig } from '../config/env';
import { getDb } from '../db/connection';
import { requireAuth, SESSION_COOKIE_NAME } from '../middleware/auth';
import {
  hashPassword,
  recordAuditLog,
  sanitizeText,
  signSessionToken,
  verifyPassword
} from '../services/security';

export const authRouter = Router();

const registerSchema = z.object({
  email: z.string().email().max(150),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128)
    .regex(/[A-Z]/, 'Password must include an uppercase letter')
    .regex(/[0-9]/, 'Password must include a number'),
  fullName: z.string().min(2).max(80),
  city: z.string().min(2).max(60).default('Bengaluru'),
  preferredLocality: z.string().max(80).default(''),
  occupation: z.string().min(2).max(80).default('Student / Professional'),
  consentGiven: z.literal(true, {
    errorMap: () => ({ message: 'Consent is required to collect lifestyle preferences.' })
  })
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1)
});

const passwordChangeSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z
    .string()
    .min(8)
    .max(128)
    .regex(/[A-Z]/, 'Password must include an uppercase letter')
    .regex(/[0-9]/, 'Password must include a number')
});

function setSessionCookie(res: import('express').Response, token: string) {
  const config = getConfig();
  res.cookie(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.cookieSecure,
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/'
  });
}

authRouter.post('/register', (req, res, next) => {
  try {
    const data = registerSchema.parse(req.body);
    const db = getDb();
    const email = data.email.trim().toLowerCase();

    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const userId = `u-${crypto.randomUUID()}`;
    const now = new Date().toISOString();
    const passwordHash = hashPassword(data.password);

    db.prepare(
      `INSERT INTO users (
        id, email, password_hash, full_name, role, city, preferred_locality,
        occupation, verified_identity, verification_badge, expected_move_date,
        bio, token_version, created_at
      ) VALUES (?, ?, ?, ?, 'resident', ?, ?, ?, 0, 'Email Verified', '2026-02-01', '', 1, ?)`
    ).run(
      userId,
      email,
      passwordHash,
      sanitizeText(data.fullName),
      sanitizeText(data.city),
      sanitizeText(data.preferredLocality),
      sanitizeText(data.occupation),
      now
    );

    db.prepare(
      `INSERT INTO lifestyle_profiles (user_id, consent_given, updated_at) VALUES (?, 1, ?)`
    ).run(userId, now);

    const token = signSessionToken(
      { id: userId, email, role: 'resident', token_version: 1 },
      getConfig().sessionSecret
    );
    setSessionCookie(res, token);

    recordAuditLog(db, {
      userId,
      action: 'AUTH_REGISTER',
      detail: 'User registered with explicit lifestyle data consent',
      ipAddress: req.ip
    });

    res.status(201).json({
      user: {
        id: userId,
        email,
        fullName: sanitizeText(data.fullName),
        role: 'resident',
        city: sanitizeText(data.city)
      }
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/login', (req, res, next) => {
  try {
    const data = loginSchema.parse(req.body);
    const db = getDb();
    const email = data.email.trim().toLowerCase();

    const user = db
      .prepare(
        'SELECT id, email, password_hash, full_name, role, city, token_version FROM users WHERE email = ?'
      )
      .get(email) as
      | {
          id: string;
          email: string;
          password_hash: string;
          full_name: string;
          role: string;
          city: string;
          token_version: number;
        }
      | undefined;

    if (!user || !verifyPassword(data.password, user.password_hash)) {
      recordAuditLog(db, {
        userId: user?.id || null,
        action: 'AUTH_LOGIN_FAILED',
        detail: `Failed login attempt for ${email}`,
        ipAddress: req.ip
      });
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const token = signSessionToken(user, getConfig().sessionSecret);
    setSessionCookie(res, token);

    recordAuditLog(db, {
      userId: user.id,
      action: 'AUTH_LOGIN_SUCCESS',
      detail: 'Session cookie issued',
      ipAddress: req.ip
    });

    res.json({
      user: {
        id: user.id,
        email: user.email,
        fullName: user.full_name,
        role: user.role,
        city: user.city
      }
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/logout', (req, res) => {
  const db = getDb();
  if (req.user) {
    recordAuditLog(db, {
      userId: req.user.id,
      action: 'AUTH_LOGOUT',
      detail: 'User logged out',
      ipAddress: req.ip
    });
  }
  res.clearCookie(SESSION_COOKIE_NAME, { path: '/' });
  res.json({ ok: true });
});

authRouter.get('/me', requireAuth, (req, res) => {
  const db = getDb();
  const user = db
    .prepare(
      `SELECT id, email, full_name, role, city, preferred_locality, occupation,
              institution_or_company, verified_identity, verification_badge, expected_move_date, bio
       FROM users WHERE id = ?`
    )
    .get(req.user!.id);
  res.json({ user });
});

authRouter.post('/change-password', requireAuth, (req, res, next) => {
  try {
    const data = passwordChangeSchema.parse(req.body);
    const db = getDb();
    const row = db
      .prepare('SELECT id, email, role, password_hash, token_version FROM users WHERE id = ?')
      .get(req.user!.id) as
      | { id: string; email: string; role: string; password_hash: string; token_version: number }
      | undefined;

    if (!row || !verifyPassword(data.currentPassword, row.password_hash)) {
      res.status(400).json({ error: 'Current password is incorrect.' });
      return;
    }

    const newHash = hashPassword(data.newPassword);
    const nextVersion = row.token_version + 1;

    db.prepare('UPDATE users SET password_hash = ?, token_version = ? WHERE id = ?').run(
      newHash,
      nextVersion,
      row.id
    );

    const token = signSessionToken(
      { id: row.id, email: row.email, role: row.role, token_version: nextVersion },
      getConfig().sessionSecret
    );
    setSessionCookie(res, token);

    recordAuditLog(db, {
      userId: row.id,
      action: 'AUTH_PASSWORD_CHANGED',
      detail: 'Password updated and previous sessions invalidated',
      ipAddress: req.ip
    });

    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

authRouter.delete('/account', requireAuth, (req, res) => {
  const db = getDb();
  const userId = req.user!.id;

  recordAuditLog(db, {
    userId: null,
    action: 'PRIVACY_ACCOUNT_DELETED',
    detail: `Account and personal data permanently erased for ${userId}`,
    ipAddress: req.ip
  });

  db.prepare('DELETE FROM users WHERE id = ?').run(userId);
  res.clearCookie(SESSION_COOKIE_NAME, { path: '/' });
  res.json({ ok: true, message: 'Account and all personal lifestyle data permanently deleted.' });
});
