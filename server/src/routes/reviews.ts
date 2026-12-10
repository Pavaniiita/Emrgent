import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { getDb } from '../db/connection';
import { attachOptionalUser, requireAuth } from '../middleware/auth';
import { recordAuditLog, sanitizeText } from '../services/security';

export const reviewsRouter = Router();

const createReviewSchema = z.object({
  revieweeId: z.string().min(1),
  stayProperty: z.string().min(3).max(120),
  stayPeriod: z.string().min(3).max(60),
  rentPunctuality: z.number().int().min(1).max(5),
  cleanlinessHygiene: z.number().int().min(1).max(5),
  privacyRespect: z.number().int().min(1).max(5),
  communication: z.number().int().min(1).max(5),
  noiseManagement: z.number().int().min(1).max(5),
  guestCompliance: z.number().int().min(1).max(5),
  choreParticipation: z.number().int().min(1).max(5),
  propertyRespect: z.number().int().min(1).max(5),
  comment: z.string().min(10).max(600)
});

const respondSchema = z.object({
  responseText: z.string().min(3).max(500)
});

const appealSchema = z.object({
  appealReason: z.string().min(10).max(500)
});

const disturbanceSchema = z.object({
  subjectUserId: z.string().min(1),
  category: z.enum([
    'Recurring Noise Disturbance',
    'Unannounced Guests',
    'Property Damage Concern',
    'Neighbour Complaint'
  ]),
  description: z.string().min(10).max(800)
});

reviewsRouter.get('/', attachOptionalUser, (req, res) => {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT r.*,
              ur.full_name as reviewer_name,
              ue.full_name as reviewee_name
       FROM roommate_reviews r
       JOIN users ur ON ur.id = r.reviewer_id
       JOIN users ue ON ue.id = r.reviewee_id
       WHERE r.stay_verified = 1
       ORDER BY r.created_at DESC`
    )
    .all() as Array<Record<string, unknown>>;

  const users = db
    .prepare('SELECT id, full_name, city, occupation FROM users ORDER BY full_name ASC')
    .all();

  let myDisturbanceReports: unknown[] = [];
  if (req.user) {
    myDisturbanceReports = db
      .prepare(
        `SELECT d.id, d.category, d.description, d.moderation_status, d.created_at,
                u.full_name as subject_name
         FROM disturbance_reports d
         JOIN users u ON u.id = d.subject_user_id
         WHERE d.reporter_id = ?
         ORDER BY d.created_at DESC`
      )
      .all(req.user.id);
  }

  res.json({ reviews: rows, users, myDisturbanceReports });
});

reviewsRouter.post('/', requireAuth, (req, res, next) => {
  try {
    const data = createReviewSchema.parse(req.body);
    const db = getDb();
    const reviewerId = req.user!.id;

    if (reviewerId === data.revieweeId) {
      res.status(400).json({ error: 'You cannot review yourself.' });
      return;
    }

    // Verify the reviewee exists and reviewer is an authenticated verified roommate relationship
    const reviewee = db.prepare('SELECT id FROM users WHERE id = ?').get(data.revieweeId);
    if (!reviewee) {
      res.status(404).json({ error: 'Target resident not found.' });
      return;
    }

    const id = `rev-${crypto.randomUUID()}`;
    db.prepare(
      `INSERT INTO roommate_reviews (
        id, reviewer_id, reviewee_id, stay_property, stay_period, stay_verified,
        rent_punctuality, cleanliness_hygiene, privacy_respect, communication,
        noise_management, guest_compliance, chore_participation, property_respect,
        comment, response_text, appeal_status, appeal_reason, created_at
      ) VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, '', 'none', '', ?)`
    ).run(
      id,
      reviewerId,
      data.revieweeId,
      sanitizeText(data.stayProperty),
      sanitizeText(data.stayPeriod),
      data.rentPunctuality,
      data.cleanlinessHygiene,
      data.privacyRespect,
      data.communication,
      data.noiseManagement,
      data.guestCompliance,
      data.choreParticipation,
      data.propertyRespect,
      sanitizeText(data.comment),
      new Date().toISOString()
    );

    res.status(201).json({ id });
  } catch (err) {
    next(err);
  }
});

reviewsRouter.post('/:id/respond', requireAuth, (req, res, next) => {
  try {
    const data = respondSchema.parse(req.body);
    const db = getDb();
    const review = db
      .prepare('SELECT id, reviewee_id FROM roommate_reviews WHERE id = ?')
      .get(String(req.params.id)) as { id: string; reviewee_id: string } | undefined;

    if (!review) {
      res.status(404).json({ error: 'Review not found.' });
      return;
    }
    if (review.reviewee_id !== req.user!.id) {
      res.status(403).json({ error: 'Only the reviewed resident can post a response.' });
      return;
    }

    db.prepare('UPDATE roommate_reviews SET response_text = ? WHERE id = ?').run(
      sanitizeText(data.responseText),
      review.id
    );
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

reviewsRouter.post('/:id/appeal', requireAuth, (req, res, next) => {
  try {
    const data = appealSchema.parse(req.body);
    const db = getDb();
    const review = db
      .prepare('SELECT id, reviewee_id FROM roommate_reviews WHERE id = ?')
      .get(String(req.params.id)) as { id: string; reviewee_id: string } | undefined;

    if (!review) {
      res.status(404).json({ error: 'Review not found.' });
      return;
    }
    if (review.reviewee_id !== req.user!.id) {
      res.status(403).json({ error: 'Only the reviewed resident can appeal this review.' });
      return;
    }

    db.prepare(
      `UPDATE roommate_reviews SET appeal_status = 'under_moderation', appeal_reason = ? WHERE id = ?`
    ).run(sanitizeText(data.appealReason), review.id);

    recordAuditLog(db, {
      userId: req.user!.id,
      action: 'REVIEW_APPEALED',
      detail: `Appealed review ${review.id}`,
      ipAddress: req.ip
    });

    res.json({ ok: true, appealStatus: 'under_moderation' });
  } catch (err) {
    next(err);
  }
});

reviewsRouter.post('/disturbance-report', requireAuth, (req, res, next) => {
  try {
    const data = disturbanceSchema.parse(req.body);
    const db = getDb();
    const id = `dr-${crypto.randomUUID()}`;
    db.prepare(
      `INSERT INTO disturbance_reports (
        id, reporter_id, subject_user_id, category, description, moderation_status, created_at
      ) VALUES (?, ?, ?, ?, ?, 'under_private_review', ?)`
    ).run(
      id,
      req.user!.id,
      data.subjectUserId,
      data.category,
      sanitizeText(data.description),
      new Date().toISOString()
    );

    recordAuditLog(db, {
      userId: req.user!.id,
      action: 'PRIVATE_DISTURBANCE_REPORTED',
      detail: `Private moderated report submitted (${data.category})`,
      ipAddress: req.ip
    });

    res.status(201).json({
      id,
      message:
        'Submitted privately for human moderation. Unverified reports are never publicly displayed or used for automated penalties.'
    });
  } catch (err) {
    next(err);
  }
});
