import { Router } from 'express';
import { getDb } from '../db/connection';

export const healthRouter = Router();

healthRouter.get('/', (_req, res) => {
  const db = getDb();
  const row = db.prepare('SELECT COUNT(*) as users FROM users').get() as { users: number };
  res.json({
    status: 'ok',
    uptimeSeconds: Math.round(process.uptime()),
    database: 'connected',
    userCount: row.users,
    timestamp: new Date().toISOString()
  });
});
