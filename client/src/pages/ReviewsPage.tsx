import React, { useCallback, useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';

interface ReviewRecord {
  id: string;
  reviewer_id: string;
  reviewee_id: string;
  reviewer_name: string;
  reviewee_name: string;
  stay_property: string;
  stay_period: string;
  rent_punctuality: number;
  cleanliness_hygiene: number;
  privacy_respect: number;
  communication: number;
  noise_management: number;
  guest_compliance: number;
  chore_participation: number;
  property_respect: number;
  comment: string;
  response_text: string;
  appeal_status: string;
  appeal_reason: string;
  created_at: string;
}

interface UserOption {
  id: string;
  full_name: string;
  city: string;
}

export function ReviewsPage() {
  const { user } = useAuth();
  const [reviews, setReviews] = useState<ReviewRecord[]>([]);
  const [users, setUsers] = useState<UserOption[]>([]);
  const [reports, setReports] = useState<
    Array<{ id: string; category: string; moderation_status: string; subject_name: string }>
  >([]);
  const [message, setMessage] = useState('');

  // New review state
  const [revieweeId, setRevieweeId] = useState('u-ananya');
  const [stayProperty, setStayProperty] = useState('Cedar Grove 3BHK, Whitefield');
  const [stayPeriod, setStayPeriod] = useState('Jul 2025 – Dec 2025');
  const [scores, setScores] = useState({
    rentPunctuality: 5,
    cleanlinessHygiene: 5,
    privacyRespect: 5,
    communication: 5,
    noiseManagement: 5,
    guestCompliance: 5,
    choreParticipation: 5,
    propertyRespect: 5
  });
  const [comment, setComment] = useState('');

  // Private disturbance report state
  const [reportSubject, setReportSubject] = useState('u-kabir');
  const [reportCategory, setReportCategory] = useState('Recurring Noise Disturbance');
  const [reportDescription, setReportDescription] = useState('');

  const loadData = useCallback(async () => {
    const res = await apiRequest<{
      reviews: ReviewRecord[];
      users: UserOption[];
      myDisturbanceReports: Array<{
        id: string;
        category: string;
        moderation_status: string;
        subject_name: string;
      }>;
    }>('/api/reviews');
    setReviews(res.reviews);
    setUsers(res.users);
    setReports(res.myDisturbanceReports || []);
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const submitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage('');
    try {
      await apiRequest('/api/reviews', {
        method: 'POST',
        body: JSON.stringify({
          revieweeId,
          stayProperty,
          stayPeriod,
          ...scores,
          comment
        })
      });
      setComment('');
      setMessage('Verified shared-living review published.');
      await loadData();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Unable to submit review');
    }
  };

  const respondToReview = async (reviewId: string) => {
    const text = window.prompt('Enter your public response to this review:');
    if (!text) return;
    await apiRequest(`/api/reviews/${reviewId}/respond`, {
      method: 'POST',
      body: JSON.stringify({ responseText: text })
    });
    await loadData();
  };

  const appealReview = async (reviewId: string) => {
    const reason = window.prompt('Explain why this review is inaccurate or malicious (min 10 chars):');
    if (!reason) return;
    await apiRequest(`/api/reviews/${reviewId}/appeal`, {
      method: 'POST',
      body: JSON.stringify({ appealReason: reason })
    });
    setMessage('Appeal submitted to trust & safety moderation.');
    await loadData();
  };

  const submitDisturbance = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiRequest<{ message: string }>('/api/reviews/disturbance-report', {
        method: 'POST',
        body: JSON.stringify({
          subjectUserId: reportSubject,
          category: reportCategory,
          description: reportDescription
        })
      });
      setReportDescription('');
      setMessage(res.message);
      await loadData();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Sign in to submit a report');
    }
  };

  return (
    <div className="stack" style={{ gap: 20 }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Verified Roommate Ratings &amp; Moderation</h1>
          <p className="page-desc">
            Behaviour-focused shared-living reviews from verified stays, with right-of-reply,
            appeal workflows, and private moderated reporting.
          </p>
        </div>
      </div>

      {message && <div className="card-subtle">{message}</div>}

      <div className="stack">
        {reviews.map((r) => {
          const avg = (
            (r.rent_punctuality +
              r.cleanliness_hygiene +
              r.privacy_respect +
              r.communication +
              r.noise_management +
              r.guest_compliance +
              r.chore_participation +
              r.property_respect) /
            8
          ).toFixed(1);

          return (
            <article key={r.id} className="card stack">
              <div className="row-between">
                <div>
                  <div className="row">
                    <strong>{r.reviewee_name}</strong>
                    <span className="badge badge-ok">
                      <ShieldCheck size={12} /> Verified Former Roommate
                    </span>
                    {r.appeal_status !== 'none' && (
                      <span className="badge badge-warn">Appeal: {r.appeal_status}</span>
                    )}
                  </div>
                  <div className="muted" style={{ fontSize: 12.5 }}>
                    Reviewed by {r.reviewer_name} · {r.stay_property} ({r.stay_period})
                  </div>
                </div>
                <span className="badge mono">★ {avg} / 5.0</span>
              </div>

              <div className="grid-4" style={{ fontSize: 12.5 }}>
                <span>Rent punctuality: {r.rent_punctuality}/5</span>
                <span>Cleanliness: {r.cleanliness_hygiene}/5</span>
                <span>Privacy respect: {r.privacy_respect}/5</span>
                <span>Communication: {r.communication}/5</span>
                <span>Noise mgmt: {r.noise_management}/5</span>
                <span>Guest policy: {r.guest_compliance}/5</span>
                <span>Chores: {r.chore_participation}/5</span>
                <span>Property care: {r.property_respect}/5</span>
              </div>

              <p style={{ margin: 0, fontSize: 13.5 }}>{r.comment}</p>

              {r.response_text && (
                <div className="card-subtle" style={{ fontSize: 13 }}>
                  <strong>{r.reviewee_name} responded:</strong> {r.response_text}
                </div>
              )}

              {user?.id === r.reviewee_id && (
                <div className="row">
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => void respondToReview(r.id)}
                  >
                    Respond to Review
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => void appealReview(r.id)}
                  >
                    Appeal Review
                  </button>
                </div>
              )}
            </article>
          );
        })}
      </div>

      <div className="grid-2">
        <div className="card stack">
          <h2 style={{ fontSize: 16, margin: 0 }}>Submit Verified Roommate Review</h2>
          <form onSubmit={submitReview} className="stack">
            <div className="field">
              <label htmlFor="rev-target">Former Roommate</label>
              <select
                id="rev-target"
                value={revieweeId}
                onChange={(e) => setRevieweeId(e.target.value)}
              >
                {users
                  .filter((u) => u.id !== user?.id)
                  .map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.full_name} ({u.city})
                    </option>
                  ))}
              </select>
            </div>
            <div className="grid-2">
              <div className="field">
                <label htmlFor="rev-prop">Shared Property</label>
                <input
                  id="rev-prop"
                  required
                  value={stayProperty}
                  onChange={(e) => setStayProperty(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="rev-period">Stay Period</label>
                <input
                  id="rev-period"
                  required
                  value={stayPeriod}
                  onChange={(e) => setStayPeriod(e.target.value)}
                />
              </div>
            </div>

            <div className="grid-2">
              {(
                [
                  ['rentPunctuality', 'Rent Punctuality'],
                  ['cleanlinessHygiene', 'Cleanliness & Hygiene'],
                  ['privacyRespect', 'Respect for Privacy'],
                  ['communication', 'Communication'],
                  ['noiseManagement', 'Noise Management'],
                  ['guestCompliance', 'Guest Policy Compliance'],
                  ['choreParticipation', 'Chore Participation'],
                  ['propertyRespect', 'Respect for Property']
                ] as const
              ).map(([key, label]) => (
                <div key={key} className="field">
                  <label htmlFor={`score-${key}`}>{label} (1–5)</label>
                  <input
                    id={`score-${key}`}
                    type="number"
                    min={1}
                    max={5}
                    value={scores[key]}
                    onChange={(e) =>
                      setScores({ ...scores, [key]: Number(e.target.value) })
                    }
                  />
                </div>
              ))}
            </div>

            <div className="field">
              <label htmlFor="rev-comment">Behavioural Feedback</label>
              <textarea
                id="rev-comment"
                rows={3}
                required
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Share objective feedback on shared living habits..."
              />
            </div>

            <button type="submit" className="btn btn-primary" disabled={!user}>
              {user ? 'Submit Verified Review' : 'Sign in to Submit'}
            </button>
          </form>
        </div>

        <div className="card stack">
          <h2 style={{ fontSize: 16, margin: 0 }}>
            Private &amp; Moderated Disturbance Reporting
          </h2>
          <p className="muted" style={{ margin: 0 }}>
            Unverified complaints or neighbour reports are kept strictly private for human
            moderation and are never publicly displayed or used for automated penalties.
          </p>
          <form onSubmit={submitDisturbance} className="stack">
            <div className="field">
              <label htmlFor="dr-subj">Subject Resident</label>
              <select
                id="dr-subj"
                value={reportSubject}
                onChange={(e) => setReportSubject(e.target.value)}
              >
                {users
                  .filter((u) => u.id !== user?.id)
                  .map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.full_name}
                    </option>
                  ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="dr-cat">Category</label>
              <select
                id="dr-cat"
                value={reportCategory}
                onChange={(e) => setReportCategory(e.target.value)}
              >
                <option>Recurring Noise Disturbance</option>
                <option>Unannounced Guests</option>
                <option>Property Damage Concern</option>
                <option>Neighbour Complaint</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="dr-desc">Confidential Details</label>
              <textarea
                id="dr-desc"
                rows={3}
                required
                value={reportDescription}
                onChange={(e) => setReportDescription(e.target.value)}
                placeholder="Describe dates and context for the moderation team..."
              />
            </div>
            <button type="submit" className="btn" disabled={!user}>
              {user ? 'Submit Confidential Report' : 'Sign in to Report'}
            </button>
          </form>

          {reports.length > 0 && (
            <div className="card-subtle stack" style={{ gap: 6 }}>
              <strong style={{ fontSize: 12.5 }}>Your Submitted Moderation Cases</strong>
              {reports.map((rep) => (
                <div key={rep.id} className="row-between" style={{ fontSize: 12.5 }}>
                  <span>
                    {rep.subject_name} · {rep.category}
                  </span>
                  <span className="badge">{rep.moderation_status}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
