import fs from 'node:fs';
import path from 'node:path';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { getConfig } from './config/env';
import { csrfProtection } from './middleware/csrf';
import { errorHandler } from './middleware/errorHandler';
import { createApiRateLimiter, createAuthRateLimiter } from './middleware/rateLimit';
import { assistantRouter } from './routes/assistant';
import { authRouter } from './routes/auth';
import { choresRouter } from './routes/chores';
import { expensesRouter } from './routes/expenses';
import { groupsRouter } from './routes/groups';
import { healthRouter } from './routes/health';
import { notificationsRouter } from './routes/notifications';
import { profileRouter } from './routes/profile';
import { propertiesRouter } from './routes/properties';
import { reviewsRouter } from './routes/reviews';
import { roommatesRouter } from './routes/roommates';

export function createApp() {
  const config = getConfig();
  const app = express();

  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:'],
          connectSrc: ["'self'"],
          objectSrc: ["'none'"],
          frameAncestors: ["'none'"]
        }
      },
      frameguard: { action: 'deny' },
      referrerPolicy: { policy: 'strict-origin-when-cross-origin' }
    })
  );

  app.use(
    cors((req, callback) => {
      const origin = req.headers.origin;
      if (!origin) {
        callback(null, { origin: true, credentials: true });
        return;
      }
      const host = req.headers['x-forwarded-host'] || req.headers.host;
      const sameHostOrigins = host
        ? [`http://${host}`, `https://${host}`]
        : [];
      if (config.corsOrigins.includes(origin) || sameHostOrigins.includes(origin)) {
        callback(null, { origin: true, credentials: true });
        return;
      }
      callback(new Error('Origin not allowed by CORS'));
    })
  );

  app.use(express.json({ limit: '128kb' }));
  app.use(cookieParser());

  // Rate limiting & CSRF protection on API routes
  app.use('/api', createApiRateLimiter());
  app.use('/api', csrfProtection);

  app.use('/api/health', healthRouter);
  app.use('/api/notifications', notificationsRouter);
  app.use('/api/auth', createAuthRateLimiter(), authRouter);
  app.use('/api/profile', profileRouter);
  app.use('/api/roommates', roommatesRouter);
  app.use('/api/properties', propertiesRouter);
  app.use('/api/groups', groupsRouter);
  app.use('/api/assistant', assistantRouter);
  app.use('/api/expenses', expensesRouter);
  app.use('/api/chores', choresRouter);
  app.use('/api/reviews', reviewsRouter);

  app.use('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Serve built client static bundle in production
  const clientDist = path.resolve(__dirname, '..', '..', 'client', 'dist');
  if (fs.existsSync(clientDist)) {
    app.use(express.static(clientDist));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(clientDist, 'index.html'));
    });
  }

  app.use(errorHandler);
  return app;
}
