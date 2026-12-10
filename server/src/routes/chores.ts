import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { getDb } from '../db/connection';
import { requireAuth } from '../middleware/auth';
import { sanitizeText } from '../services/security';

export const choresRouter = Router();

const createChoreSchema = z.object({
  title: z.string().min(2).max(120),
  dayOfWeek: z.enum([
    'Monday',
    'Tuesday',
    'Wednesday',
    'Thursday',
    'Friday',
    'Saturday',
    'Sunday'
  ]),
  frequency: z.enum(['daily', 'weekly', 'monthly']).default('weekly'),
  assignedTo: z.string().min(1).max(80),
  rotationOrder: z.array(z.string().min(1)).min(1).max(10)
});

const swapSchema = z.object({
  swapWith: z.string().min(1).max(80)
});

choresRouter.get('/', requireAuth, (_req, res) => {
  const db = getDb();
  const rows = db.prepare('SELECT * FROM household_chores ORDER BY id ASC').all() as Array<
    Record<string, unknown>
  >;

  const chores = rows.map((r) => ({
    id: String(r.id),
    title: String(r.title),
    dayOfWeek: String(r.day_of_week),
    frequency: String(r.frequency),
    assignedTo: String(r.assigned_to),
    completed: Boolean(r.completed),
    swapRequestedWith: String(r.swap_requested_with),
    rotationOrder: JSON.parse(String(r.rotation_order_json)) as string[],
    updatedAt: String(r.updated_at)
  }));

  res.json({ chores });
});

choresRouter.post('/', requireAuth, (req, res, next) => {
  try {
    const data = createChoreSchema.parse(req.body);
    const db = getDb();
    const id = `ch-${crypto.randomUUID()}`;
    const now = new Date().toISOString();

    db.prepare(
      `INSERT INTO household_chores (
        id, household_id, title, day_of_week, frequency, assigned_to,
        completed, swap_requested_with, rotation_order_json, updated_at
      ) VALUES (?, 'hh-default', ?, ?, ?, ?, 0, '', ?, ?)`
    ).run(
      id,
      sanitizeText(data.title),
      data.dayOfWeek,
      data.frequency,
      sanitizeText(data.assignedTo),
      JSON.stringify(data.rotationOrder.map((m) => sanitizeText(m))),
      now
    );

    res.status(201).json({ id });
  } catch (err) {
    next(err);
  }
});

choresRouter.patch('/:id/toggle', requireAuth, (req, res) => {
  const db = getDb();
  const id = String(req.params.id);
  const row = db
    .prepare('SELECT id, completed FROM household_chores WHERE id = ?')
    .get(id) as { id: string; completed: number } | undefined;

  if (!row) {
    res.status(404).json({ error: 'Chore not found.' });
    return;
  }

  const nextState = row.completed ? 0 : 1;
  db.prepare('UPDATE household_chores SET completed = ?, updated_at = ? WHERE id = ?').run(
    nextState,
    new Date().toISOString(),
    row.id
  );
  res.json({ id: row.id, completed: Boolean(nextState) });
});

choresRouter.post('/rotate-all', requireAuth, (_req, res) => {
  const db = getDb();
  const rows = db.prepare('SELECT * FROM household_chores').all() as Array<Record<string, unknown>>;
  const now = new Date().toISOString();

  const update = db.prepare(
    `UPDATE household_chores
     SET assigned_to = ?, completed = 0, swap_requested_with = '', updated_at = ?
     WHERE id = ?`
  );

  for (const r of rows) {
    const order = JSON.parse(String(r.rotation_order_json)) as string[];
    if (order.length === 0) continue;
    const currentIndex = order.indexOf(String(r.assigned_to));
    const nextAssignee = order[(currentIndex + 1) % order.length];
    update.run(nextAssignee, now, String(r.id));
  }

  res.json({ ok: true, rotatedCount: rows.length });
});

choresRouter.patch('/:id/swap', requireAuth, (req, res, next) => {
  try {
    const data = swapSchema.parse(req.body);
    const db = getDb();
    const id = String(req.params.id);
    const row = db
      .prepare('SELECT id FROM household_chores WHERE id = ?')
      .get(id);

    if (!row) {
      res.status(404).json({ error: 'Chore not found.' });
      return;
    }

    db.prepare(
      'UPDATE household_chores SET assigned_to = ?, swap_requested_with = ?, updated_at = ? WHERE id = ?'
    ).run(sanitizeText(data.swapWith), '', new Date().toISOString(), id);

    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});
