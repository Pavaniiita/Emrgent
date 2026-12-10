import rateLimit from 'express-rate-limit';
import { getConfig } from '../config/env';

export function createAuthRateLimiter() {
  const isTest = getConfig().nodeEnv === 'test';
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    max: isTest ? 500 : 25,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many authentication attempts. Please try again later.' }
  });
}

export function createApiRateLimiter() {
  const isTest = getConfig().nodeEnv === 'test';
  return rateLimit({
    windowMs: 60 * 1000,
    max: isTest ? 2000 : 180,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Rate limit exceeded. Please slow down requests.' }
  });
}
