import { Router } from 'express';
import { getDb } from '../db/connection';
import { requireAuth } from '../middleware/auth';

export const notificationsRouter = Router();

notificationsRouter.get('/', requireAuth, (req, res) => {
  const db = getDb();
  const userId = req.user!.id;
  const includeRead = req.query.all === '1';

  const notifications = db
    .prepare(
      `SELECT n.*, u.full_name as actor_name, mr.status as match_status
       FROM notifications n
       LEFT JOIN users u ON u.id = n.actor_id
       LEFT JOIN match_requests mr ON mr.id = n.related_id AND n.type = 'match_request'
       WHERE n.user_id = ? ${includeRead ? '' : 'AND n.is_read = 0'}
       ORDER BY n.created_at DESC
       LIMIT 30`
    )
    .all(userId);

  const unreadRow = db
    .prepare('SELECT COUNT(*) as cnt FROM notifications WHERE user_id = ? AND is_read = 0')
    .get(userId) as { cnt: number };

  res.json({
    notifications,
    unreadCount: unreadRow.cnt
  });
});

notificationsRouter.patch('/:id/read', requireAuth, (req, res) => {
  const db = getDb();
  const id = String(req.params.id);
  const existing = db
    .prepare('SELECT id, user_id FROM notifications WHERE id = ?')
    .get(id) as { id: string; user_id: string } | undefined;

  if (!existing) {
    res.status(404).json({ error: 'Notification not found.' });
    return;
  }
  if (existing.user_id !== req.user!.id) {
    res.status(403).json({ error: 'You cannot modify another user’s notification.' });
    return;
  }

  db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ?').run(id);
  res.json({ ok: true });
});

notificationsRouter.post('/read-all', requireAuth, (req, res) => {
  const db = getDb();
  db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').run(req.user!.id);
  res.json({ ok: true });
});
