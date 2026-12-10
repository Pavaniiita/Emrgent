import crypto from 'node:crypto';
import path from 'node:path';

export interface AppConfig {
  nodeEnv: 'development' | 'production' | 'test';
  port: number;
  sessionSecret: string;
  corsOrigins: string[];
  dbPath: string;
  geminiApiKey: string;
  cookieSecure: boolean;
}

let cachedConfig: AppConfig | null = null;
const ephemeralDevSecret = crypto.randomBytes(32).toString('hex');

export function getConfig(): AppConfig {
  if (cachedConfig) return cachedConfig;

  const rawEnv = process.env.NODE_ENV || 'development';
  const nodeEnv: AppConfig['nodeEnv'] =
    rawEnv === 'production' || rawEnv === 'test' ? rawEnv : 'development';

  const port = Number(process.env.PORT || 4000);
  if (!Number.isFinite(port) || port <= 0) {
    throw new Error('Invalid PORT configuration.');
  }

  let sessionSecret = (process.env.SESSION_SECRET || '').trim();
  const isPlaceholder =
    sessionSecret === '' ||
    sessionSecret.startsWith('replace-with-') ||
    sessionSecret.length < 32;

  if (nodeEnv === 'production' && isPlaceholder) {
    throw new Error(
      'SESSION_SECRET must be set to a strong random value (at least 32 characters) in production.'
    );
  }

  if (isPlaceholder) {
    sessionSecret = ephemeralDevSecret;
  }

  const rawCors = process.env.CORS_ORIGIN || 'http://localhost:5173,http://localhost:4000';
  const corsOrigins = rawCors
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  const dbPath = process.env.DB_PATH
    ? path.resolve(process.env.DB_PATH)
    : path.resolve(process.cwd(), 'data', 'coliving.db');

  const geminiApiKey = (process.env.GEMINI_API_KEY || '').trim();

  cachedConfig = {
    nodeEnv,
    port,
    sessionSecret,
    corsOrigins,
    dbPath,
    geminiApiKey,
    cookieSecure: nodeEnv === 'production'
  };

  return cachedConfig;
}

export function resetConfigForTest(): void {
  cachedConfig = null;
}
