import { Router } from 'express';
import { z } from 'zod';
import { getDb } from '../db/connection';
import { requireAuth } from '../middleware/auth';
import { normalizeName, recordAuditLog, sanitizeText } from '../services/security';

export const profileRouter = Router();

const profileUpdateSchema = z.object({
  full_name: z.string().min(2).max(80).optional(),
  city: z.string().min(2).max(60).optional(),
  preferred_locality: z.string().max(80).optional(),
  occupation: z.string().max(80).optional(),
  institution_or_company: z.string().max(120).optional(),
  expected_move_date: z.string().max(20).optional(),
  bio: z.string().max(500).optional(),
  chronotype: z.enum(['early_bird', 'flexible', 'night_owl']).optional(),
  sleep_hour: z.number().int().min(0).max(23).optional(),
  wake_hour: z.number().int().min(0).max(23).optional(),
  work_mode: z.enum(['office', 'hybrid', 'wfh', 'student']).optional(),
  weekend_routine: z.string().max(60).optional(),
  cleanliness_level: z.number().int().min(1).max(5).optional(),
  cleaning_frequency: z.enum(['daily', 'twice_weekly', 'weekly', 'biweekly']).optional(),
  kitchen_hygiene: z.number().int().min(1).max(5).optional(),
  chore_participation: z.number().int().min(1).max(5).optional(),
  social_level: z.number().int().min(1).max(5).optional(),
  guest_frequency: z.enum(['rarely', 'occasional', 'frequent']).optional(),
  weekend_visitors: z.number().int().min(0).max(15).optional(),
  party_preference: z.enum(['quiet_gatherings', 'casual_dinners', 'social_hosting']).optional(),
  overnight_guests: z.enum(['rarely', 'with_notice', 'frequent']).optional(),
  smoking: z.enum(['non_smoker', 'occasional', 'regular']).optional(),
  drinking: z.enum(['never', 'occasional', 'regular']).optional(),
  diet: z.enum(['strict_veg', 'vegetarian', 'eggetarian', 'non_vegetarian']).optional(),
  cooking_frequency: z.enum(['daily', 'few_times_week', 'rarely']).optional(),
  noise_tolerance: z.number().int().min(1).max(5).optional(),
  privacy_need: z.number().int().min(1).max(5).optional(),
  pets: z.enum(['no_pets', 'pet_friendly', 'allergic']).optional(),
  ac_temp_c: z.number().int().min(16).max(30).optional(),
  monthly_budget: z.number().int().min(2000).max(200000).optional(),
  deposit_max: z.number().int().min(0).max(1000000).optional(),
  share_expenses: z.number().int().min(0).max(1).optional(),
  stay_duration_months: z.number().int().min(1).max(60).optional(),
  payment_mode: z.enum(['upi_split', 'bank_transfer', 'cash_split']).optional(),
  weight_sleep: z.number().int().min(1).max(5).optional(),
  weight_cleanliness: z.number().int().min(1).max(5).optional(),
  weight_guests: z.number().int().min(1).max(5).optional(),
  weight_noise: z.number().int().min(1).max(5).optional(),
  weight_financial: z.number().int().min(1).max(5).optional(),
  weight_privacy: z.number().int().min(1).max(5).optional(),
  weight_food: z.number().int().min(1).max(5).optional(),
  consent_given: z.number().int().min(0).max(1).optional(),
  profile_visibility: z.enum(['public', 'verified_only', 'matches_only']).optional(),
  share_living_habits: z.number().int().min(0).max(1).optional(),
  allow_ai_matching: z.number().int().min(0).max(1).optional()
});

profileRouter.get('/', requireAuth, (req, res) => {
  const db = getDb();
  const user = db
    .prepare(
      `SELECT id, email, full_name, city, preferred_locality, occupation,
              institution_or_company, verified_identity, verification_badge, expected_move_date, bio
       FROM users WHERE id = ?`
    )
    .get(req.user!.id);

  const lifestyle = db
    .prepare('SELECT * FROM lifestyle_profiles WHERE user_id = ?')
    .get(req.user!.id);

  res.json({ user, lifestyle });
});

profileRouter.put('/', requireAuth, (req, res, next) => {
  try {
    const data = profileUpdateSchema.parse(req.body);
    const db = getDb();
    const userId = req.user!.id;

    // Update user fields
    const userFields: Array<[string, unknown]> = [];
    if (data.full_name !== undefined) {
      const cleanName = sanitizeText(data.full_name).replace(/\s+/g, ' ');
      const normName = normalizeName(cleanName);
      const conflict = db
        .prepare('SELECT id FROM users WHERE normalized_name = ? AND id != ?')
        .get(normName, userId);
      if (conflict) {
        res.status(409).json({ error: 'Another account already uses this name.' });
        return;
      }
      userFields.push(['full_name', cleanName]);
      userFields.push(['normalized_name', normName]);
    }
    if (data.city !== undefined) userFields.push(['city', sanitizeText(data.city)]);
    if (data.preferred_locality !== undefined)
      userFields.push(['preferred_locality', sanitizeText(data.preferred_locality)]);
    if (data.occupation !== undefined) userFields.push(['occupation', sanitizeText(data.occupation)]);
    if (data.institution_or_company !== undefined)
      userFields.push(['institution_or_company', sanitizeText(data.institution_or_company)]);
    if (data.expected_move_date !== undefined)
      userFields.push(['expected_move_date', sanitizeText(data.expected_move_date)]);
    if (data.bio !== undefined) userFields.push(['bio', sanitizeText(data.bio)]);

    if (userFields.length > 0) {
      const setClause = userFields.map(([col]) => `${col} = ?`).join(', ');
      db.prepare(`UPDATE users SET ${setClause} WHERE id = ?`).run(
        ...userFields.map(([, v]) => v as string),
        userId
      );
    }

    // Update lifestyle fields safely using an explicit allowlist
    const lifestyleCols = [
      'chronotype',
      'sleep_hour',
      'wake_hour',
      'work_mode',
      'weekend_routine',
      'cleanliness_level',
      'cleaning_frequency',
      'kitchen_hygiene',
      'chore_participation',
      'social_level',
      'guest_frequency',
      'weekend_visitors',
      'party_preference',
      'overnight_guests',
      'smoking',
      'drinking',
      'diet',
      'cooking_frequency',
      'noise_tolerance',
      'privacy_need',
      'pets',
      'ac_temp_c',
      'monthly_budget',
      'deposit_max',
      'share_expenses',
      'stay_duration_months',
      'payment_mode',
      'weight_sleep',
      'weight_cleanliness',
      'weight_guests',
      'weight_noise',
      'weight_financial',
      'weight_privacy',
      'weight_food',
      'consent_given',
      'profile_visibility',
      'share_living_habits',
      'allow_ai_matching'
    ] as const;

    const lifestyleUpdates: Array<[string, string | number]> = [];
    for (const col of lifestyleCols) {
      const val = data[col];
      if (val !== undefined) {
        lifestyleUpdates.push([col, typeof val === 'string' ? sanitizeText(val) : val]);
      }
    }

    if (lifestyleUpdates.length > 0) {
      lifestyleUpdates.push(['updated_at', new Date().toISOString()]);
      const setClause = lifestyleUpdates.map(([c]) => `${c} = ?`).join(', ');
      db.prepare(`UPDATE lifestyle_profiles SET ${setClause} WHERE user_id = ?`).run(
        ...lifestyleUpdates.map(([, v]) => v),
        userId
      );
    }

    recordAuditLog(db, {
      userId,
      action: 'PROFILE_UPDATED',
      detail: `Updated lifestyle & privacy settings (${lifestyleUpdates.length} fields)`,
      ipAddress: req.ip
    });

    const user = db
      .prepare(
        `SELECT id, email, full_name, city, preferred_locality, occupation,
                institution_or_company, verified_identity, verification_badge, expected_move_date, bio
         FROM users WHERE id = ?`
      )
      .get(userId);
    const lifestyle = db.prepare('SELECT * FROM lifestyle_profiles WHERE user_id = ?').get(userId);
    res.json({ user, lifestyle });
  } catch (err) {
    next(err);
  }
});

profileRouter.get('/audit-logs', requireAuth, (req, res) => {
  const db = getDb();
  const logs = db
    .prepare(
      `SELECT id, action, detail, ip_address, created_at
       FROM security_audit_logs
       WHERE user_id = ?
       ORDER BY created_at DESC
       LIMIT 30`
    )
    .all(req.user!.id);
  res.json({ logs });
});

profileRouter.get('/export', requireAuth, (req, res) => {
  const db = getDb();
  const userId = req.user!.id;
  const user = db
    .prepare(
      `SELECT id, email, full_name, city, preferred_locality, occupation, institution_or_company, expected_move_date, bio, created_at
       FROM users WHERE id = ?`
    )
    .get(userId);
  const lifestyle = db.prepare('SELECT * FROM lifestyle_profiles WHERE user_id = ?').get(userId);
  const requirements = db
    .prepare('SELECT * FROM roommate_requirements WHERE user_id = ?')
    .all(userId);

  recordAuditLog(db, {
    userId,
    action: 'PRIVACY_DATA_EXPORTED',
    detail: 'User exported personal lifestyle data',
    ipAddress: req.ip
  });

  res.json({ exportedAt: new Date().toISOString(), user, lifestyle, requirements });
});
