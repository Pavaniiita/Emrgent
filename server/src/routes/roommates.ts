import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { getDb } from '../db/connection';
import { attachOptionalUser, requireAuth } from '../middleware/auth';
import { calculateCompatibility, type LifestyleProfileRecord } from '../services/compatibility';
import { createNotification } from '../services/notifications';
import { recordAuditLog, sanitizeText } from '../services/security';

export const roommatesRouter = Router();

const requirementSchema = z.object({
  city: z.string().min(2).max(60),
  locality: z.string().min(2).max(80),
  budgetPerPerson: z.number().int().min(2000).max(150000),
  roommatesNeeded: z.number().int().min(1).max(6),
  summary: z.string().min(10).max(500),
  preferredMoveDate: z.string().min(4).max(20)
});

const matchRequestSchema = z.object({
  toUserId: z.string().min(1),
  introNote: z.string().max(300).default('')
});

const matchResponseSchema = z.object({
  status: z.enum(['accepted', 'declined'])
});

const messageSchema = z.object({
  receiverId: z.string().min(1),
  body: z.string().min(1).max(1000)
});

const blockSchema = z.object({
  blockedUserId: z.string().min(1),
  reason: z.string().max(250).default('')
});

roommatesRouter.get('/discover', attachOptionalUser, (req, res) => {
  const db = getDb();
  const cityFilter = typeof req.query.city === 'string' ? req.query.city.trim() : '';
  const maxBudget = Number(req.query.maxBudget || 0);
  const chronotype = typeof req.query.chronotype === 'string' ? req.query.chronotype.trim() : '';
  const currentUserId = req.user?.id || 'u-aarav';

  // Fetch viewer's lifestyle profile for compatibility calculation
  const viewerProfile = db
    .prepare('SELECT * FROM lifestyle_profiles WHERE user_id = ?')
    .get(currentUserId) as unknown as LifestyleProfileRecord | undefined;

  // Exclude blocked users in either direction if authenticated
  const blockedIds = new Set<string>();
  if (req.user) {
    const blocks = db
      .prepare('SELECT blocker_id, blocked_id FROM user_blocks WHERE blocker_id = ? OR blocked_id = ?')
      .all(req.user.id, req.user.id) as Array<{ blocker_id: string; blocked_id: string }>;
    for (const b of blocks) {
      blockedIds.add(b.blocker_id === req.user.id ? b.blocked_id : b.blocker_id);
    }
  }

  const rows = db
    .prepare(
      `SELECT u.id, u.full_name, u.city, u.preferred_locality, u.occupation,
              u.institution_or_company, u.verified_identity, u.verification_badge,
              u.expected_move_date, u.bio,
              lp.*
       FROM users u
       JOIN lifestyle_profiles lp ON lp.user_id = u.id
       WHERE u.id != ?
         AND lp.consent_given = 1
         AND lp.allow_ai_matching = 1`
    )
    .all(currentUserId) as Array<Record<string, unknown>>;

  // Fetch match statuses for authenticated user
  const matchMap = new Map<string, { id: string; status: string; direction: 'sent' | 'received' }>();
  if (req.user) {
    const matches = db
      .prepare(
        'SELECT id, from_user_id, to_user_id, status FROM match_requests WHERE from_user_id = ? OR to_user_id = ?'
      )
      .all(req.user.id, req.user.id) as Array<{
      id: string;
      from_user_id: string;
      to_user_id: string;
      status: string;
    }>;
    for (const m of matches) {
      const otherId = m.from_user_id === req.user.id ? m.to_user_id : m.from_user_id;
      matchMap.set(otherId, {
        id: m.id,
        status: m.status,
        direction: m.from_user_id === req.user.id ? 'sent' : 'received'
      });
    }
  }

  // Fetch verified review averages
  const reviewAgg = db
    .prepare(
      `SELECT reviewee_id,
              COUNT(*) as review_count,
              ROUND(AVG((rent_punctuality + cleanliness_hygiene + privacy_respect + communication + noise_management + guest_compliance + chore_participation + property_respect) / 8.0), 1) as avg_rating
       FROM roommate_reviews
       WHERE appeal_status != 'upheld_removed'
       GROUP BY reviewee_id`
    )
    .all() as Array<{ reviewee_id: string; review_count: number; avg_rating: number }>;

  const reviewMap = new Map(reviewAgg.map((r) => [r.reviewee_id, r]));

  const candidates = rows
    .filter((r) => !blockedIds.has(String(r.id)))
    .filter((r) => {
      if (r.profile_visibility === 'verified_only' && !req.user) {
        return false;
      }
      if (r.profile_visibility === 'matches_only') {
        const m = matchMap.get(String(r.id));
        if (!m || m.status !== 'accepted') return false;
      }
      if (cityFilter && String(r.city).toLowerCase() !== cityFilter.toLowerCase()) return false;
      if (maxBudget > 0 && Number(r.monthly_budget) > maxBudget) return false;
      if (chronotype && String(r.chronotype) !== chronotype) return false;
      return true;
    })
    .map((r) => {
      const profile = r as unknown as LifestyleProfileRecord;
      const compatibility = viewerProfile
        ? calculateCompatibility(viewerProfile, profile, false)
        : null;
      const rev = reviewMap.get(String(r.id));
      const match = matchMap.get(String(r.id)) || null;

      return {
        id: String(r.id),
        fullName: String(r.full_name),
        city: String(r.city),
        preferredLocality: String(r.preferred_locality),
        occupation: String(r.occupation),
        institutionOrCompany: String(r.institution_or_company),
        verifiedIdentity: Boolean(r.verified_identity),
        verificationBadge: String(r.verification_badge),
        expectedMoveDate: String(r.expected_move_date),
        bio: String(r.bio),
        monthlyBudget: Number(r.monthly_budget),
        lifestyle: r.share_living_habits
          ? {
              chronotype: String(r.chronotype),
              sleepHour: Number(r.sleep_hour),
              wakeHour: Number(r.wake_hour),
              workMode: String(r.work_mode),
              cleanlinessLevel: Number(r.cleanliness_level),
              guestFrequency: String(r.guest_frequency),
              smoking: String(r.smoking),
              diet: String(r.diet),
              noiseTolerance: Number(r.noise_tolerance),
              stayDurationMonths: Number(r.stay_duration_months)
            }
          : null,
        compatibility,
        reviewSummary: rev
          ? { count: rev.review_count, avgRating: rev.avg_rating }
          : { count: 0, avgRating: null },
        matchStatus: match
      };
    })
    .sort(
      (a, b) =>
        (b.compatibility?.overallCompatibility ?? 0) -
        (a.compatibility?.overallCompatibility ?? 0)
    );

  res.json({ roommates: candidates });
});

roommatesRouter.get('/requirements', (_req, res) => {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT r.*, u.full_name, u.verified_identity, u.occupation
       FROM roommate_requirements r
       JOIN users u ON u.id = r.user_id
       ORDER BY r.created_at DESC`
    )
    .all();
  res.json({ requirements: rows });
});

roommatesRouter.post('/requirements', requireAuth, (req, res, next) => {
  try {
    const data = requirementSchema.parse(req.body);
    const db = getDb();
    const id = `req-${crypto.randomUUID()}`;
    const now = new Date().toISOString();

    db.prepare(
      `INSERT INTO roommate_requirements (
        id, user_id, city, locality, budget_per_person, roommates_needed, summary, preferred_move_date, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      req.user!.id,
      sanitizeText(data.city),
      sanitizeText(data.locality),
      data.budgetPerPerson,
      data.roommatesNeeded,
      sanitizeText(data.summary),
      sanitizeText(data.preferredMoveDate),
      now
    );

    res.status(201).json({ id });
  } catch (err) {
    next(err);
  }
});

roommatesRouter.post('/matches', requireAuth, (req, res, next) => {
  try {
    const data = matchRequestSchema.parse(req.body);
    const db = getDb();
    const fromId = req.user!.id;
    const toId = data.toUserId;

    if (fromId === toId) {
      res.status(400).json({ error: 'Cannot send match request to yourself.' });
      return;
    }

    // Check if blocked
    const blocked = db
      .prepare(
        'SELECT 1 FROM user_blocks WHERE (blocker_id = ? AND blocked_id = ?) OR (blocker_id = ? AND blocked_id = ?)'
      )
      .get(fromId, toId, toId, fromId);
    if (blocked) {
      res.status(403).json({ error: 'Match request cannot be sent to this user.' });
      return;
    }

    const existing = db
      .prepare(
        'SELECT id, status FROM match_requests WHERE (from_user_id = ? AND to_user_id = ?) OR (from_user_id = ? AND to_user_id = ?)'
      )
      .get(fromId, toId, toId, fromId) as { id: string; status: string } | undefined;

    if (existing) {
      res.status(200).json({ id: existing.id, status: existing.status, existing: true });
      return;
    }

    const id = `mr-${crypto.randomUUID()}`;
    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO match_requests (id, from_user_id, to_user_id, status, intro_note, created_at, updated_at)
       VALUES (?, ?, ?, 'pending', ?, ?, ?)`
    ).run(id, fromId, toId, sanitizeText(data.introNote), now, now);

    createNotification(db, {
      userId: toId,
      actorId: fromId,
      type: 'match_request',
      title: `${req.user!.fullName} expressed roommate interest`,
      body: data.introNote
        ? sanitizeText(data.introNote)
        : 'Would like to connect based on lifestyle compatibility.',
      relatedId: id,
      actionUrl: '/discover'
    });

    res.status(201).json({ id, status: 'pending' });
  } catch (err) {
    next(err);
  }
});

roommatesRouter.patch('/matches/:id', requireAuth, (req, res, next) => {
  try {
    const data = matchResponseSchema.parse(req.body);
    const db = getDb();
    const match = db
      .prepare('SELECT * FROM match_requests WHERE id = ?')
      .get(String(req.params.id)) as
      | { id: string; from_user_id: string; to_user_id: string; status: string }
      | undefined;

    if (!match) {
      res.status(404).json({ error: 'Match request not found.' });
      return;
    }

    if (match.to_user_id !== req.user!.id) {
      res.status(403).json({ error: 'Only the recipient can accept or decline a match request.' });
      return;
    }

    db.prepare('UPDATE match_requests SET status = ?, updated_at = ? WHERE id = ?').run(
      data.status,
      new Date().toISOString(),
      match.id
    );

    // Mark the incoming match_request notification as read
    db.prepare(
      `UPDATE notifications SET is_read = 1 WHERE user_id = ? AND related_id = ? AND type = 'match_request'`
    ).run(req.user!.id, match.id);

    createNotification(db, {
      userId: match.from_user_id,
      actorId: req.user!.id,
      type: data.status === 'accepted' ? 'match_accepted' : 'match_declined',
      title:
        data.status === 'accepted'
          ? `${req.user!.fullName} accepted your roommate match!`
          : `${req.user!.fullName} declined your match request`,
      body:
        data.status === 'accepted'
          ? 'Mutual match confirmed. Private messaging is now unlocked.'
          : 'You can continue exploring other compatible roommates.',
      relatedId: match.id,
      actionUrl: '/discover'
    });

    res.json({ id: match.id, status: data.status });
  } catch (err) {
    next(err);
  }
});

roommatesRouter.delete('/matches/:id', requireAuth, (req, res) => {
  const db = getDb();
  const id = String(req.params.id);
  const match = db
    .prepare('SELECT id, from_user_id, to_user_id FROM match_requests WHERE id = ?')
    .get(id) as { id: string; from_user_id: string; to_user_id: string } | undefined;

  if (!match) {
    res.status(404).json({ error: 'Match request not found.' });
    return;
  }
  if (match.from_user_id !== req.user!.id && match.to_user_id !== req.user!.id) {
    res.status(403).json({ error: 'Not authorized to withdraw this match.' });
    return;
  }

  db.prepare('DELETE FROM match_requests WHERE id = ?').run(id);
  db.prepare('DELETE FROM notifications WHERE related_id = ?').run(id);
  res.json({ ok: true });
});

roommatesRouter.get('/matches/list', requireAuth, (req, res) => {
  const db = getDb();
  const userId = req.user!.id;
  const rows = db
    .prepare(
      `SELECT m.*,
              uf.full_name as from_name, uf.occupation as from_occupation,
              ut.full_name as to_name, ut.occupation as to_occupation
       FROM match_requests m
       JOIN users uf ON uf.id = m.from_user_id
       JOIN users ut ON ut.id = m.to_user_id
       WHERE m.from_user_id = ? OR m.to_user_id = ?
       ORDER BY m.updated_at DESC`
    )
    .all(userId, userId);
  res.json({ matches: rows });
});

roommatesRouter.get('/messages/:peerId', requireAuth, (req, res) => {
  const db = getDb();
  const userId = req.user!.id;
  const peerId = String(req.params.peerId);

  // Enforce mutual match before allowing private messaging
  const acceptedMatch = db
    .prepare(
      `SELECT id FROM match_requests
       WHERE status = 'accepted'
         AND ((from_user_id = ? AND to_user_id = ?) OR (from_user_id = ? AND to_user_id = ?))`
    )
    .get(userId, peerId, peerId, userId);

  if (!acceptedMatch) {
    res.status(403).json({ error: 'Private chat is only enabled after a mutual match acceptance.' });
    return;
  }

  const messages = db
    .prepare(
      `SELECT m.*, u.full_name as sender_name
       FROM messages m
       JOIN users u ON u.id = m.sender_id
       WHERE (m.sender_id = ? AND m.receiver_id = ?)
          OR (m.sender_id = ? AND m.receiver_id = ?)
       ORDER BY m.created_at ASC`
    )
    .all(userId, peerId, peerId, userId);

  if (req.query.markRead === '1') {
    db.prepare(
      `UPDATE notifications
       SET is_read = 1
       WHERE user_id = ? AND actor_id = ? AND type IN ('new_message', 'match_accepted') AND is_read = 0`
    ).run(userId, peerId);
  }

  res.json({ messages });
});

roommatesRouter.post('/messages', requireAuth, (req, res, next) => {
  try {
    const data = messageSchema.parse(req.body);
    const db = getDb();
    const userId = req.user!.id;

    const acceptedMatch = db
      .prepare(
        `SELECT id FROM match_requests
         WHERE status = 'accepted'
           AND ((from_user_id = ? AND to_user_id = ?) OR (from_user_id = ? AND to_user_id = ?))`
      )
      .get(userId, data.receiverId, data.receiverId, userId);

    if (!acceptedMatch) {
      res.status(403).json({
        error: 'Mutual acceptance is required before sending private messages.'
      });
      return;
    }

    const id = `msg-${crypto.randomUUID()}`;
    const now = new Date().toISOString();
    db.prepare(
      'INSERT INTO messages (id, sender_id, receiver_id, body, created_at) VALUES (?, ?, ?, ?, ?)'
    ).run(id, userId, data.receiverId, sanitizeText(data.body), now);

    // Replying means the sender has read previous messages/acceptance from this peer
    db.prepare(
      `UPDATE notifications
       SET is_read = 1
       WHERE user_id = ? AND actor_id = ? AND type IN ('new_message', 'match_accepted') AND is_read = 0`
    ).run(userId, data.receiverId);

    createNotification(db, {
      userId: data.receiverId,
      actorId: userId,
      type: 'new_message',
      title: `New message from ${req.user!.fullName}`,
      body: sanitizeText(data.body).slice(0, 120),
      relatedId: id,
      actionUrl: '/discover'
    });

    res.status(201).json({ id, created_at: now });
  } catch (err) {
    next(err);
  }
});

roommatesRouter.post('/block', requireAuth, (req, res, next) => {
  try {
    const data = blockSchema.parse(req.body);
    const db = getDb();
    if (data.blockedUserId === req.user!.id) {
      res.status(400).json({ error: 'Cannot block yourself.' });
      return;
    }
    db.prepare(
      `INSERT OR REPLACE INTO user_blocks (blocker_id, blocked_id, reason, created_at)
       VALUES (?, ?, ?, ?)`
    ).run(req.user!.id, data.blockedUserId, sanitizeText(data.reason), new Date().toISOString());

    recordAuditLog(db, {
      userId: req.user!.id,
      action: 'SAFETY_USER_BLOCKED',
      detail: `Blocked user ${data.blockedUserId}`,
      ipAddress: req.ip
    });

    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});
