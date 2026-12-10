import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';

export type NotificationType =
  | 'match_request'
  | 'match_accepted'
  | 'match_declined'
  | 'new_message'
  | 'system';

export function createNotification(
  db: DatabaseSync,
  params: {
    userId: string;
    actorId?: string | null;
    type: NotificationType;
    title: string;
    body: string;
    relatedId?: string;
    actionUrl?: string;
  }
): string {
  const id = `notif-${crypto.randomUUID()}`;
  db.prepare(
    `INSERT INTO notifications (
      id, user_id, actor_id, type, title, body, related_id, action_url, is_read, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`
  ).run(
    id,
    params.userId,
    params.actorId ?? null,
    params.type,
    params.title.slice(0, 140),
    params.body.slice(0, 400),
    params.relatedId || '',
    params.actionUrl || '/discover',
    new Date().toISOString()
  );
  return id;
}
