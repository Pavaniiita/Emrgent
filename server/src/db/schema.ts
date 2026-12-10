import type { DatabaseSync } from 'node:sqlite';
import { canonicalizeEmail, normalizeName } from '../services/security';

export function initializeSchema(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      canonical_email TEXT NOT NULL DEFAULT '',
      password_hash TEXT NOT NULL,
      full_name TEXT NOT NULL,
      normalized_name TEXT NOT NULL DEFAULT '',
      role TEXT NOT NULL DEFAULT 'resident',
      city TEXT NOT NULL DEFAULT 'Bengaluru',
      preferred_locality TEXT NOT NULL DEFAULT '',
      occupation TEXT NOT NULL DEFAULT 'Software Engineer',
      institution_or_company TEXT NOT NULL DEFAULT '',
      verified_identity INTEGER NOT NULL DEFAULT 0,
      verification_badge TEXT NOT NULL DEFAULT 'Email Verified',
      expected_move_date TEXT NOT NULL DEFAULT '2026-01-15',
      bio TEXT NOT NULL DEFAULT '',
      token_version INTEGER NOT NULL DEFAULT 1,
      failed_login_attempts INTEGER NOT NULL DEFAULT 0,
      locked_until TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS lifestyle_profiles (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      -- Daily Routine
      chronotype TEXT NOT NULL DEFAULT 'early_bird',
      sleep_hour INTEGER NOT NULL DEFAULT 23,
      wake_hour INTEGER NOT NULL DEFAULT 7,
      work_mode TEXT NOT NULL DEFAULT 'hybrid',
      weekend_routine TEXT NOT NULL DEFAULT 'quiet_recharge',
      -- Cleanliness & Habits
      cleanliness_level INTEGER NOT NULL DEFAULT 4,
      cleaning_frequency TEXT NOT NULL DEFAULT 'twice_weekly',
      kitchen_hygiene INTEGER NOT NULL DEFAULT 4,
      chore_participation INTEGER NOT NULL DEFAULT 5,
      -- Social Behaviour
      social_level INTEGER NOT NULL DEFAULT 3,
      guest_frequency TEXT NOT NULL DEFAULT 'occasional',
      weekend_visitors INTEGER NOT NULL DEFAULT 1,
      party_preference TEXT NOT NULL DEFAULT 'quiet_gatherings',
      overnight_guests TEXT NOT NULL DEFAULT 'with_notice',
      -- Personal Preferences
      smoking TEXT NOT NULL DEFAULT 'non_smoker',
      drinking TEXT NOT NULL DEFAULT 'occasional',
      diet TEXT NOT NULL DEFAULT 'vegetarian',
      cooking_frequency TEXT NOT NULL DEFAULT 'daily',
      noise_tolerance INTEGER NOT NULL DEFAULT 2,
      privacy_need INTEGER NOT NULL DEFAULT 4,
      pets TEXT NOT NULL DEFAULT 'no_pets',
      ac_temp_c INTEGER NOT NULL DEFAULT 24,
      -- Financial Preferences
      monthly_budget INTEGER NOT NULL DEFAULT 12000,
      deposit_max INTEGER NOT NULL DEFAULT 36000,
      share_expenses INTEGER NOT NULL DEFAULT 1,
      stay_duration_months INTEGER NOT NULL DEFAULT 11,
      payment_mode TEXT NOT NULL DEFAULT 'upi_split',
      -- Factor Weights (1-5 importance)
      weight_sleep INTEGER NOT NULL DEFAULT 4,
      weight_cleanliness INTEGER NOT NULL DEFAULT 5,
      weight_guests INTEGER NOT NULL DEFAULT 3,
      weight_noise INTEGER NOT NULL DEFAULT 4,
      weight_financial INTEGER NOT NULL DEFAULT 4,
      weight_privacy INTEGER NOT NULL DEFAULT 4,
      weight_food INTEGER NOT NULL DEFAULT 3,
      -- Privacy & Consent Controls
      consent_given INTEGER NOT NULL DEFAULT 1,
      profile_visibility TEXT NOT NULL DEFAULT 'verified_only',
      share_living_habits INTEGER NOT NULL DEFAULT 1,
      allow_ai_matching INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS properties (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      property_type TEXT NOT NULL,
      city TEXT NOT NULL,
      locality TEXT NOT NULL,
      address TEXT NOT NULL,
      monthly_rent INTEGER NOT NULL,
      security_deposit INTEGER NOT NULL,
      electricity_water TEXT NOT NULL,
      wifi_speed_mbps INTEGER NOT NULL,
      food_facility TEXT NOT NULL,
      room_occupancy TEXT NOT NULL,
      available_beds INTEGER NOT NULL,
      furnishing TEXT NOT NULL,
      parking TEXT NOT NULL,
      guest_policy TEXT NOT NULL,
      entry_exit_timing TEXT NOT NULL,
      safety_score REAL NOT NULL,
      commute_hub TEXT NOT NULL,
      commute_minutes INTEGER NOT NULL,
      location_intel_json TEXT NOT NULL,
      virtual_tour_json TEXT NOT NULL,
      resident_preferences_json TEXT NOT NULL,
      owner_name TEXT NOT NULL,
      verified_listing INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS property_reviews (
      id TEXT PRIMARY KEY,
      property_id TEXT NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
      author_name TEXT NOT NULL,
      rating REAL NOT NULL,
      comment TEXT NOT NULL,
      verified_stay INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS roommate_requirements (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      city TEXT NOT NULL,
      locality TEXT NOT NULL,
      budget_per_person INTEGER NOT NULL,
      roommates_needed INTEGER NOT NULL,
      summary TEXT NOT NULL,
      preferred_move_date TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS match_requests (
      id TEXT PRIMARY KEY,
      from_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      to_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      status TEXT NOT NULL DEFAULT 'pending',
      intro_note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE(from_user_id, to_user_id)
    );

    CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY,
      sender_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      receiver_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      body TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS user_blocks (
      blocker_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      blocked_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      reason TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      PRIMARY KEY (blocker_id, blocked_id)
    );

    CREATE TABLE IF NOT EXISTS roommate_groups (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      city TEXT NOT NULL,
      target_locality TEXT NOT NULL,
      target_budget INTEGER NOT NULL,
      created_by TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS group_members (
      group_id TEXT NOT NULL REFERENCES roommate_groups(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      role TEXT NOT NULL DEFAULT 'member',
      joined_at TEXT NOT NULL,
      PRIMARY KEY (group_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS shared_expenses (
      id TEXT PRIMARY KEY,
      household_id TEXT NOT NULL,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      total_amount INTEGER NOT NULL,
      paid_by TEXT NOT NULL,
      split_type TEXT NOT NULL DEFAULT 'equal',
      splits_json TEXT NOT NULL,
      is_recurring INTEGER NOT NULL DEFAULT 0,
      due_date TEXT NOT NULL,
      settled INTEGER NOT NULL DEFAULT 0,
      created_by TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS household_chores (
      id TEXT PRIMARY KEY,
      household_id TEXT NOT NULL,
      title TEXT NOT NULL,
      day_of_week TEXT NOT NULL,
      frequency TEXT NOT NULL DEFAULT 'weekly',
      assigned_to TEXT NOT NULL,
      completed INTEGER NOT NULL DEFAULT 0,
      swap_requested_with TEXT NOT NULL DEFAULT '',
      rotation_order_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS roommate_reviews (
      id TEXT PRIMARY KEY,
      reviewer_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      reviewee_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      stay_property TEXT NOT NULL,
      stay_period TEXT NOT NULL,
      stay_verified INTEGER NOT NULL DEFAULT 1,
      rent_punctuality INTEGER NOT NULL,
      cleanliness_hygiene INTEGER NOT NULL,
      privacy_respect INTEGER NOT NULL,
      communication INTEGER NOT NULL,
      noise_management INTEGER NOT NULL,
      guest_compliance INTEGER NOT NULL,
      chore_participation INTEGER NOT NULL,
      property_respect INTEGER NOT NULL,
      comment TEXT NOT NULL,
      response_text TEXT NOT NULL DEFAULT '',
      appeal_status TEXT NOT NULL DEFAULT 'none',
      appeal_reason TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS disturbance_reports (
      id TEXT PRIMARY KEY,
      reporter_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      subject_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      category TEXT NOT NULL,
      description TEXT NOT NULL,
      moderation_status TEXT NOT NULL DEFAULT 'under_private_review',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS security_audit_logs (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      action TEXT NOT NULL,
      detail TEXT NOT NULL,
      ip_address TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      actor_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      type TEXT NOT NULL,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      related_id TEXT NOT NULL DEFAULT '',
      action_url TEXT NOT NULL DEFAULT '/discover',
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_notifications_user_read
      ON notifications (user_id, is_read, created_at DESC);

    CREATE TABLE IF NOT EXISTS agent_sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      constraints_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS agent_messages (
      id TEXT PRIMARY KEY,
      session_id TEXT NOT NULL REFERENCES agent_sessions(id) ON DELETE CASCADE,
      role TEXT NOT NULL,
      content TEXT NOT NULL,
      trace_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL
    );
  `);

  // Safe schema migration for existing SQLite databases
  const cols = db.prepare('PRAGMA table_info(users)').all() as Array<{ name: string }>;
  const colNames = new Set(cols.map((c) => c.name));
  if (!colNames.has('canonical_email')) {
    db.exec(`ALTER TABLE users ADD COLUMN canonical_email TEXT NOT NULL DEFAULT '';`);
  }
  if (!colNames.has('normalized_name')) {
    db.exec(`ALTER TABLE users ADD COLUMN normalized_name TEXT NOT NULL DEFAULT '';`);
  }
  if (!colNames.has('failed_login_attempts')) {
    db.exec(`ALTER TABLE users ADD COLUMN failed_login_attempts INTEGER NOT NULL DEFAULT 0;`);
  }
  if (!colNames.has('locked_until')) {
    db.exec(`ALTER TABLE users ADD COLUMN locked_until TEXT NOT NULL DEFAULT '';`);
  }

  // Backfill canonical_email and normalized_name for existing rows
  const rowsToBackfill = db
    .prepare(
      "SELECT id, email, full_name FROM users WHERE canonical_email = '' OR normalized_name = ''"
    )
    .all() as Array<{ id: string; email: string; full_name: string }>;
  if (rowsToBackfill.length > 0) {
    const upd = db.prepare(
      'UPDATE users SET canonical_email = ?, normalized_name = ? WHERE id = ?'
    );
    for (const r of rowsToBackfill) {
      upd.run(canonicalizeEmail(r.email), normalizeName(r.full_name), r.id);
    }
  }

  db.exec(`
    CREATE UNIQUE INDEX IF NOT EXISTS idx_users_canonical_email
      ON users (canonical_email) WHERE canonical_email != '';
    CREATE UNIQUE INDEX IF NOT EXISTS idx_users_normalized_name
      ON users (normalized_name) WHERE normalized_name != '';
  `);
}
