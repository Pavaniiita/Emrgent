import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { getDb } from '../db/connection';
import { requireAuth } from '../middleware/auth';
import { computeEqualSplits, computeHouseholdBalances } from '../services/expenses';
import { sanitizeText } from '../services/security';

export const expensesRouter = Router();

const createExpenseSchema = z.object({
  title: z.string().min(2).max(120),
  category: z.enum([
    'Rent',
    'Electricity & Water',
    'Wi-Fi',
    'Groceries',
    'Cooking Gas',
    'Household Supplies',
    'Maintenance',
    'Security Deposit'
  ]),
  totalAmount: z.number().int().min(1).max(1000000),
  paidBy: z.string().min(1).max(80),
  splitType: z.enum(['equal', 'custom']).default('equal'),
  members: z.array(z.string().min(1).max(80)).min(1).max(12),
  customSplits: z
    .array(
      z.object({
        member: z.string().min(1),
        amount: z.number().int().min(0)
      })
    )
    .optional(),
  isRecurring: z.boolean().default(false),
  dueDate: z.string().min(4).max(20)
});

expensesRouter.get('/', requireAuth, (_req, res) => {
  const db = getDb();
  const rows = db
    .prepare('SELECT * FROM shared_expenses ORDER BY created_at DESC')
    .all() as Array<Record<string, unknown>>;

  const expenses = rows.map((r) => ({
    id: String(r.id),
    householdId: String(r.household_id),
    title: String(r.title),
    category: String(r.category),
    total_amount: Number(r.total_amount),
    paid_by: String(r.paid_by),
    split_type: String(r.split_type),
    splits: JSON.parse(String(r.splits_json)) as Array<{ member: string; amount: number }>,
    isRecurring: Boolean(r.is_recurring),
    dueDate: String(r.due_date),
    settled: Number(r.settled),
    createdAt: String(r.created_at)
  }));

  const summary = computeHouseholdBalances(expenses);
  res.json({ expenses, summary });
});

expensesRouter.post('/', requireAuth, (req, res, next) => {
  try {
    const data = createExpenseSchema.parse(req.body);
    const splits =
      data.splitType === 'custom' && data.customSplits && data.customSplits.length > 0
        ? data.customSplits.map((s) => ({ member: sanitizeText(s.member), amount: s.amount }))
        : computeEqualSplits(
            data.totalAmount,
            data.members.map((m) => sanitizeText(m))
          );

    const splitSum = splits.reduce((acc, s) => acc + s.amount, 0);
    if (Math.abs(splitSum - data.totalAmount) > 2) {
      res.status(400).json({
        error: `Custom split amounts (₹${splitSum}) must equal total amount (₹${data.totalAmount}).`
      });
      return;
    }

    const db = getDb();
    const id = `exp-${crypto.randomUUID()}`;
    const now = new Date().toISOString();

    db.prepare(
      `INSERT INTO shared_expenses (
        id, household_id, title, category, total_amount, paid_by, split_type,
        splits_json, is_recurring, due_date, settled, created_by, created_at
      ) VALUES (?, 'hh-default', ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`
    ).run(
      id,
      sanitizeText(data.title),
      data.category,
      data.totalAmount,
      sanitizeText(data.paidBy),
      data.splitType,
      JSON.stringify(splits),
      data.isRecurring ? 1 : 0,
      sanitizeText(data.dueDate),
      req.user!.id,
      now
    );

    res.status(201).json({ id });
  } catch (err) {
    next(err);
  }
});

expensesRouter.patch('/:id/settle', requireAuth, (req, res) => {
  const db = getDb();
  const row = db
    .prepare('SELECT id, settled FROM shared_expenses WHERE id = ?')
    .get(String(req.params.id)) as { id: string; settled: number } | undefined;

  if (!row) {
    res.status(404).json({ error: 'Expense record not found.' });
    return;
  }

  const nextSettled = row.settled ? 0 : 1;
  db.prepare('UPDATE shared_expenses SET settled = ? WHERE id = ?').run(nextSettled, row.id);
  res.json({ id: row.id, settled: Boolean(nextSettled) });
});

expensesRouter.post('/settle-all', requireAuth, (_req, res) => {
  const db = getDb();
  const result = db.prepare('UPDATE shared_expenses SET settled = 1 WHERE settled = 0').run();
  res.json({ ok: true, settledCount: Number(result.changes) });
});
