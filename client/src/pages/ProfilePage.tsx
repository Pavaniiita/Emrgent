import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';

export function ProfilePage() {
  const { user, refreshUser } = useAuth();
  const [form, setForm] = useState<Record<string, unknown> | null>(null);
  const [statusMsg, setStatusMsg] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!user) return;
    void apiRequest<{ user: Record<string, unknown>; lifestyle: Record<string, unknown> }>(
      '/api/profile'
    ).then((res) => {
      setForm({ ...res.user, ...res.lifestyle });
    });
  }, [user]);

  if (!user) {
    return (
      <div className="card stack">
        <h1 className="page-title">Lifestyle Profile &amp; Privacy Controls</h1>
        <p className="muted">Please sign in to edit your 5-category lifestyle profile and privacy weights.</p>
        <div>
          <Link to="/auth" className="btn btn-primary">
            Sign in
          </Link>
        </div>
      </div>
    );
  }

  if (!form) {
    return <div className="card">Loading your lifestyle profile...</div>;
  }

  const updateField = (key: string, value: string | number) => {
    setForm((prev) => (prev ? { ...prev, [key]: value } : prev));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatusMsg('');
    try {
      await apiRequest('/api/profile', {
        method: 'PUT',
        body: JSON.stringify({
          full_name: form.full_name,
          city: form.city,
          preferred_locality: form.preferred_locality,
          occupation: form.occupation,
          institution_or_company: form.institution_or_company,
          expected_move_date: form.expected_move_date,
          bio: form.bio,
          chronotype: form.chronotype,
          sleep_hour: Number(form.sleep_hour),
          wake_hour: Number(form.wake_hour),
          work_mode: form.work_mode,
          cleanliness_level: Number(form.cleanliness_level),
          cleaning_frequency: form.cleaning_frequency,
          kitchen_hygiene: Number(form.kitchen_hygiene),
          chore_participation: Number(form.chore_participation),
          social_level: Number(form.social_level),
          guest_frequency: form.guest_frequency,
          party_preference: form.party_preference,
          overnight_guests: form.overnight_guests,
          smoking: form.smoking,
          drinking: form.drinking,
          diet: form.diet,
          noise_tolerance: Number(form.noise_tolerance),
          privacy_need: Number(form.privacy_need),
          pets: form.pets,
          ac_temp_c: Number(form.ac_temp_c),
          monthly_budget: Number(form.monthly_budget),
          deposit_max: Number(form.deposit_max),
          stay_duration_months: Number(form.stay_duration_months),
          weight_sleep: Number(form.weight_sleep),
          weight_cleanliness: Number(form.weight_cleanliness),
          weight_guests: Number(form.weight_guests),
          weight_noise: Number(form.weight_noise),
          weight_financial: Number(form.weight_financial),
          weight_privacy: Number(form.weight_privacy),
          weight_food: Number(form.weight_food),
          consent_given: Number(form.consent_given),
          profile_visibility: form.profile_visibility,
          share_living_habits: Number(form.share_living_habits),
          allow_ai_matching: Number(form.allow_ai_matching)
        })
      });
      await refreshUser();
      setStatusMsg('Lifestyle profile, factor weights, and privacy settings saved.');
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="stack" style={{ gap: 18 }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Lifestyle Profiling &amp; Privacy Controls</h1>
          <p className="page-desc">
            Configure your routine, cleanliness, social habits, financial range, factor weights, and
            visibility consent.
          </p>
        </div>
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving ? 'Saving...' : 'Save All Changes'}
        </button>
      </div>

      {statusMsg && <div className="card-subtle">{statusMsg}</div>}

      <div className="card stack">
        <h2 style={{ fontSize: 16, margin: 0 }}>Basic &amp; Relocation Info</h2>
        <div className="grid-3">
          <div className="field">
            <label>Full Name</label>
            <input
              value={String(form.full_name || '')}
              onChange={(e) => updateField('full_name', e.target.value)}
            />
          </div>
          <div className="field">
            <label>City</label>
            <input
              value={String(form.city || '')}
              onChange={(e) => updateField('city', e.target.value)}
            />
          </div>
          <div className="field">
            <label>Preferred Locality</label>
            <input
              value={String(form.preferred_locality || '')}
              onChange={(e) => updateField('preferred_locality', e.target.value)}
            />
          </div>
        </div>
        <div className="field">
          <label>Short Bio</label>
          <textarea
            rows={2}
            value={String(form.bio || '')}
            onChange={(e) => updateField('bio', e.target.value)}
          />
        </div>
      </div>

      <div className="grid-2">
        <div className="card stack">
          <h2 style={{ fontSize: 16, margin: 0 }}>1. Daily Routine</h2>
          <div className="grid-2">
            <div className="field">
              <label>Chronotype</label>
              <select
                value={String(form.chronotype)}
                onChange={(e) => updateField('chronotype', e.target.value)}
              >
                <option value="early_bird">Morning person</option>
                <option value="flexible">Flexible</option>
                <option value="night_owl">Night owl</option>
              </select>
            </div>
            <div className="field">
              <label>Work Mode</label>
              <select
                value={String(form.work_mode)}
                onChange={(e) => updateField('work_mode', e.target.value)}
              >
                <option value="office">Office / Campus</option>
                <option value="hybrid">Hybrid</option>
                <option value="wfh">Work from home</option>
                <option value="student">Full-time student</option>
              </select>
            </div>
            <div className="field">
              <label>Sleep Hour (0–23)</label>
              <input
                type="number"
                min={0}
                max={23}
                value={Number(form.sleep_hour)}
                onChange={(e) => updateField('sleep_hour', Number(e.target.value))}
              />
            </div>
            <div className="field">
              <label>Wake Hour (0–23)</label>
              <input
                type="number"
                min={0}
                max={23}
                value={Number(form.wake_hour)}
                onChange={(e) => updateField('wake_hour', Number(e.target.value))}
              />
            </div>
          </div>
        </div>

        <div className="card stack">
          <h2 style={{ fontSize: 16, margin: 0 }}>2. Cleanliness &amp; Habits</h2>
          <div className="grid-2">
            <div className="field">
              <label>Room Cleanliness (1–5)</label>
              <input
                type="number"
                min={1}
                max={5}
                value={Number(form.cleanliness_level)}
                onChange={(e) => updateField('cleanliness_level', Number(e.target.value))}
              />
            </div>
            <div className="field">
              <label>Cleaning Frequency</label>
              <select
                value={String(form.cleaning_frequency)}
                onChange={(e) => updateField('cleaning_frequency', e.target.value)}
              >
                <option value="daily">Daily</option>
                <option value="twice_weekly">Twice weekly</option>
                <option value="weekly">Weekly</option>
                <option value="biweekly">Biweekly</option>
              </select>
            </div>
            <div className="field">
              <label>Kitchen Hygiene (1–5)</label>
              <input
                type="number"
                min={1}
                max={5}
                value={Number(form.kitchen_hygiene)}
                onChange={(e) => updateField('kitchen_hygiene', Number(e.target.value))}
              />
            </div>
            <div className="field">
              <label>Chore Participation (1–5)</label>
              <input
                type="number"
                min={1}
                max={5}
                value={Number(form.chore_participation)}
                onChange={(e) => updateField('chore_participation', Number(e.target.value))}
              />
            </div>
          </div>
        </div>

        <div className="card stack">
          <h2 style={{ fontSize: 16, margin: 0 }}>3. Social &amp; Personal Preferences</h2>
          <div className="grid-2">
            <div className="field">
              <label>Guest Frequency</label>
              <select
                value={String(form.guest_frequency)}
                onChange={(e) => updateField('guest_frequency', e.target.value)}
              >
                <option value="rarely">Rarely</option>
                <option value="occasional">Occasional</option>
                <option value="frequent">Frequent</option>
              </select>
            </div>
            <div className="field">
              <label>Smoking</label>
              <select
                value={String(form.smoking)}
                onChange={(e) => updateField('smoking', e.target.value)}
              >
                <option value="non_smoker">Non-smoker</option>
                <option value="occasional">Occasional</option>
                <option value="regular">Regular</option>
              </select>
            </div>
            <div className="field">
              <label>Food Habit</label>
              <select
                value={String(form.diet)}
                onChange={(e) => updateField('diet', e.target.value)}
              >
                <option value="strict_veg">Strict Vegetarian</option>
                <option value="vegetarian">Vegetarian</option>
                <option value="eggetarian">Eggetarian</option>
                <option value="non_vegetarian">Non-Vegetarian</option>
              </select>
            </div>
            <div className="field">
              <label>Noise Tolerance (1–5)</label>
              <input
                type="number"
                min={1}
                max={5}
                value={Number(form.noise_tolerance)}
                onChange={(e) => updateField('noise_tolerance', Number(e.target.value))}
              />
            </div>
          </div>
        </div>

        <div className="card stack">
          <h2 style={{ fontSize: 16, margin: 0 }}>4. Financial &amp; Factor Weights</h2>
          <div className="grid-2">
            <div className="field">
              <label>Monthly Budget (₹)</label>
              <input
                type="number"
                value={Number(form.monthly_budget)}
                onChange={(e) => updateField('monthly_budget', Number(e.target.value))}
              />
            </div>
            <div className="field">
              <label>Stay Duration (Months)</label>
              <input
                type="number"
                value={Number(form.stay_duration_months)}
                onChange={(e) => updateField('stay_duration_months', Number(e.target.value))}
              />
            </div>
            <div className="field">
              <label>Sleep Importance Weight (1–5)</label>
              <input
                type="number"
                min={1}
                max={5}
                value={Number(form.weight_sleep)}
                onChange={(e) => updateField('weight_sleep', Number(e.target.value))}
              />
            </div>
            <div className="field">
              <label>Cleanliness Weight (1–5)</label>
              <input
                type="number"
                min={1}
                max={5}
                value={Number(form.weight_cleanliness)}
                onChange={(e) => updateField('weight_cleanliness', Number(e.target.value))}
              />
            </div>
          </div>
        </div>
      </div>

      <div className="card stack">
        <h2 style={{ fontSize: 16, margin: 0 }}>5. Privacy, Consent &amp; Visibility Controls</h2>
        <div className="grid-3">
          <div className="field">
            <label>Profile Visibility</label>
            <select
              value={String(form.profile_visibility)}
              onChange={(e) => updateField('profile_visibility', e.target.value)}
            >
              <option value="public">Public Discovery</option>
              <option value="verified_only">Verified Users Only</option>
              <option value="matches_only">Mutual Matches Only</option>
            </select>
          </div>
          <label className="row" style={{ fontSize: 13, marginTop: 18 }}>
            <input
              type="checkbox"
              style={{ width: 'auto' }}
              checked={Boolean(form.share_living_habits)}
              onChange={(e) => updateField('share_living_habits', e.target.checked ? 1 : 0)}
            />
            Show detailed living habits on cards
          </label>
          <label className="row" style={{ fontSize: 13, marginTop: 18 }}>
            <input
              type="checkbox"
              style={{ width: 'auto' }}
              checked={Boolean(form.allow_ai_matching)}
              onChange={(e) => updateField('allow_ai_matching', e.target.checked ? 1 : 0)}
            />
            Participate in AI compatibility matching
          </label>
        </div>
      </div>
    </form>
  );
}
