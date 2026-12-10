import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { getDb } from '../db/connection';
import { attachOptionalUser, requireAuth } from '../middleware/auth';
import type { LifestyleProfileRecord } from '../services/compatibility';
import {
  analyzeGroupGraph,
  recommendGroupCandidates,
  type ProfileWithUser
} from '../services/groupGraph';
import { sanitizeText } from '../services/security';

export const groupsRouter = Router();

const createGroupSchema = z.object({
  name: z.string().min(3).max(80),
  city: z.string().min(2).max(60),
  targetLocality: z.string().max(80).default(''),
  targetBudget: z.number().int().min(3000).max(150000),
  memberIds: z.array(z.string().min(1)).min(2).max(8)
});

const analyzeSchema = z.object({
  memberIds: z.array(z.string().min(1)).min(2).max(8)
});

function loadProfilesForUsers(
  db: ReturnType<typeof getDb>,
  userIds?: string[]
): ProfileWithUser[] {
  const rows = db
    .prepare(
      `SELECT u.id, u.full_name, u.occupation, u.city, lp.*
       FROM users u
       JOIN lifestyle_profiles lp ON lp.user_id = u.id`
    )
    .all() as Array<Record<string, unknown>>;

  const idSet = userIds ? new Set(userIds) : null;
  return rows
    .filter((r) => !idSet || idSet.has(String(r.id)))
    .map((r) => ({
      user: {
        id: String(r.id),
        full_name: String(r.full_name),
        occupation: String(r.occupation),
        city: String(r.city)
      },
      profile: r as unknown as LifestyleProfileRecord
    }));
}

groupsRouter.get('/', attachOptionalUser, (_req, res) => {
  const db = getDb();
  const groups = db
    .prepare('SELECT * FROM roommate_groups ORDER BY created_at DESC')
    .all() as Array<Record<string, unknown>>;

  const allUsers = loadProfilesForUsers(db);
  const byId = new Map(allUsers.map((u) => [u.user.id, u]));

  const enriched = groups.map((g) => {
    const memberRows = db
      .prepare('SELECT user_id, role FROM group_members WHERE group_id = ?')
      .all(String(g.id)) as Array<{ user_id: string; role: string }>;
    const memberProfiles = memberRows
      .map((mr) => byId.get(mr.user_id))
      .filter((x): x is ProfileWithUser => Boolean(x));

    const analysis = analyzeGroupGraph(memberProfiles);
    const candidateRecommendations = recommendGroupCandidates(memberProfiles, allUsers).slice(0, 4);

    return {
      id: String(g.id),
      name: String(g.name),
      city: String(g.city),
      targetLocality: String(g.target_locality),
      targetBudget: Number(g.target_budget),
      analysis,
      candidateRecommendations
    };
  });

  res.json({
    groups: enriched,
    availableUsers: allUsers.map((u) => ({
      id: u.user.id,
      fullName: u.user.full_name,
      occupation: u.user.occupation,
      city: u.user.city,
      monthlyBudget: u.profile.monthly_budget,
      chronotype: u.profile.chronotype
    }))
  });
});

groupsRouter.post('/analyze', (req, res, next) => {
  try {
    const data = analyzeSchema.parse(req.body);
    const db = getDb();
    const allUsers = loadProfilesForUsers(db);
    const selected = loadProfilesForUsers(db, data.memberIds);
    const analysis = analyzeGroupGraph(selected);
    const recommendations = recommendGroupCandidates(selected, allUsers).slice(0, 4);

    res.json({ analysis, recommendations });
  } catch (err) {
    next(err);
  }
});

groupsRouter.post('/', requireAuth, (req, res, next) => {
  try {
    const data = createGroupSchema.parse(req.body);
    const db = getDb();
    const id = `grp-${crypto.randomUUID()}`;
    const now = new Date().toISOString();

    const uniqueMembers = Array.from(new Set([req.user!.id, ...data.memberIds]));
    db.prepare(
      `INSERT INTO roommate_groups (id, name, city, target_locality, target_budget, created_by, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      sanitizeText(data.name),
      sanitizeText(data.city),
      sanitizeText(data.targetLocality),
      data.targetBudget,
      req.user!.id,
      now
    );

    const insertMember = db.prepare(
      'INSERT INTO group_members (group_id, user_id, role, joined_at) VALUES (?, ?, ?, ?)'
    );
    for (const uid of uniqueMembers) {
      insertMember.run(id, uid, uid === req.user!.id ? 'organizer' : 'member', now);
    }

    res.status(201).json({ id });
  } catch (err) {
    next(err);
  }
});
