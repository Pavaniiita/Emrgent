import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, MessageSquare, Send, Ban } from 'lucide-react';
import { CompatibilityPanel } from '../components/CompatibilityPanel';
import { triggerNotificationRefresh } from '../components/Layout';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';
import type { RoommateCandidate } from '../types';

interface RequirementItem {
  id: string;
  full_name: string;
  occupation: string;
  city: string;
  locality: string;
  budget_per_person: number;
  roommates_needed: number;
  summary: string;
  preferred_move_date: string;
}

interface ChatMessage {
  id: string;
  sender_id: string;
  sender_name: string;
  body: string;
  created_at: string;
}

export function DiscoverPage() {
  const { user } = useAuth();
  const [city, setCity] = useState('');
  const [maxBudget, setMaxBudget] = useState('');
  const [chronotype, setChronotype] = useState('');
  const [roommates, setRoommates] = useState<RoommateCandidate[]>([]);
  const [requirements, setRequirements] = useState<RequirementItem[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [chatPeer, setChatPeer] = useState<RoommateCandidate | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draftMsg, setDraftMsg] = useState('');
  const [notice, setNotice] = useState('');

  // Requirement form
  const [reqCity, setReqCity] = useState('Bengaluru');
  const [reqLocality, setReqLocality] = useState('Whitefield');
  const [reqBudget, setReqBudget] = useState(12000);
  const [reqNeeded, setReqNeeded] = useState(2);
  const [reqSummary, setReqSummary] = useState('');

  const loadData = useCallback(async () => {
    const params = new URLSearchParams();
    if (city) params.set('city', city);
    if (maxBudget) params.set('maxBudget', maxBudget);
    if (chronotype) params.set('chronotype', chronotype);

    const [rmRes, reqRes] = await Promise.all([
      apiRequest<{ roommates: RoommateCandidate[] }>(`/api/roommates/discover?${params.toString()}`),
      apiRequest<{ requirements: RequirementItem[] }>('/api/roommates/requirements')
    ]);
    setRoommates(rmRes.roommates);
    setRequirements(reqRes.requirements);
  }, [city, maxBudget, chronotype, user]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (!chatPeer || !user) return;
    const pollMessages = async () => {
      try {
        const res = await apiRequest<{ messages: ChatMessage[] }>(
          `/api/roommates/messages/${chatPeer.id}?markRead=1`
        );
        setMessages(res.messages);
        triggerNotificationRefresh();
      } catch {
        // Ignore transient poll errors
      }
    };
    const timer = window.setInterval(() => void pollMessages(), 3000);
    return () => window.clearInterval(timer);
  }, [chatPeer, user]);

  const sendMatchRequest = async (toUserId: string) => {
    setNotice('');
    try {
      await apiRequest('/api/roommates/matches', {
        method: 'POST',
        body: JSON.stringify({
          toUserId,
          introNote: 'Interested in sharing accommodation based on our lifestyle compatibility.'
        })
      });
      setNotice(
        'Match interest sent and recipient notified! Private messaging unlocks once both sides accept.'
      );
      triggerNotificationRefresh();
      await loadData();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Unable to send match request');
    }
  };

  const respondMatch = async (matchId: string, status: 'accepted' | 'declined') => {
    setNotice('');
    try {
      await apiRequest(`/api/roommates/matches/${matchId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status })
      });
      triggerNotificationRefresh();
      await loadData();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Failed to update match');
    }
  };

  const openChat = async (candidate: RoommateCandidate) => {
    setChatPeer(candidate);
    try {
      const res = await apiRequest<{ messages: ChatMessage[] }>(
        `/api/roommates/messages/${candidate.id}?markRead=1`
      );
      setMessages(res.messages);
      triggerNotificationRefresh();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Chat unavailable');
    }
  };

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatPeer || !draftMsg.trim()) return;
    await apiRequest('/api/roommates/messages', {
      method: 'POST',
      body: JSON.stringify({ receiverId: chatPeer.id, body: draftMsg })
    });
    triggerNotificationRefresh();
    setDraftMsg('');
    await openChat(chatPeer);
  };

  const blockCandidate = async (blockedUserId: string) => {
    await apiRequest('/api/roommates/block', {
      method: 'POST',
      body: JSON.stringify({ blockedUserId, reason: 'User initiated safety block' })
    });
    setNotice('User blocked and hidden from discovery.');
    setChatPeer(null);
    await loadData();
  };

  const postRequirement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reqSummary.trim()) return;
    try {
      await apiRequest('/api/roommates/requirements', {
        method: 'POST',
        body: JSON.stringify({
          city: reqCity,
          locality: reqLocality,
          budgetPerPerson: Number(reqBudget),
          roommatesNeeded: Number(reqNeeded),
          summary: reqSummary,
          preferredMoveDate: '2026-02-01'
        })
      });
      setReqSummary('');
      setNotice('Requirement posted to the roommate board.');
      await loadData();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Sign in to post a requirement');
    }
  };

  return (
    <div className="stack" style={{ gap: 20 }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Roommate Discovery &amp; Mutual Matching</h1>
          <p className="page-desc">
            Compare lifestyle compatibility with transparent factor weights. Private messaging is
            enabled only after mutual acceptance.
          </p>
        </div>
      </div>

      {notice && <div className="card-subtle">{notice}</div>}

      <div className="card grid-3">
        <div className="field">
          <label htmlFor="filter-city">City</label>
          <select id="filter-city" value={city} onChange={(e) => setCity(e.target.value)}>
            <option value="">All cities</option>
            <option value="Bengaluru">Bengaluru</option>
            <option value="Hyderabad">Hyderabad</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="filter-budget">Max Monthly Budget (₹)</label>
          <input
            id="filter-budget"
            type="number"
            placeholder="e.g. 13000"
            value={maxBudget}
            onChange={(e) => setMaxBudget(e.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="filter-chrono">Sleep Schedule</label>
          <select
            id="filter-chrono"
            value={chronotype}
            onChange={(e) => setChronotype(e.target.value)}
          >
            <option value="">Any schedule</option>
            <option value="early_bird">Morning person</option>
            <option value="night_owl">Night owl</option>
          </select>
        </div>
      </div>

      {roommates.length === 0 && !user && (
        <div className="card stack">
          <strong>Verified Resident Profiles Are Protected</strong>
          <p className="muted" style={{ margin: 0 }}>
            Most residents restrict their lifestyle profiles to verified members. Please sign in to
            discover compatible roommates and calculate your personal compatibility scores.
          </p>
          <div>
            <Link to="/auth" className="btn btn-primary btn-sm">
              Sign in / Register
            </Link>
          </div>
        </div>
      )}

      <div className="grid-2">
        {roommates.map((rm) => {
          const expanded = selectedId === rm.id;
          return (
            <div key={rm.id} className="card stack">
              <div className="row-between">
                <div>
                  <div className="row">
                    <strong style={{ fontSize: 16 }}>{rm.fullName}</strong>
                    {rm.verifiedIdentity && (
                      <span className="badge badge-ok">
                        <ShieldCheck size={12} /> {rm.verificationBadge}
                      </span>
                    )}
                  </div>
                  <div className="muted">
                    {rm.occupation} · {rm.preferredLocality}, {rm.city}
                  </div>
                </div>
                {rm.compatibility && (
                  <div style={{ textAlign: 'right' }}>
                    <div className="mono" style={{ fontSize: 20, fontWeight: 600 }}>
                      {rm.compatibility.overallCompatibility}%
                    </div>
                    <div className="muted" style={{ fontSize: 11.5 }}>
                      compatibility
                    </div>
                  </div>
                )}
              </div>

              <p style={{ margin: 0, fontSize: 13.5 }}>{rm.bio}</p>

              <div className="row" style={{ fontSize: 12.5 }}>
                <span className="badge mono">₹{rm.monthlyBudget.toLocaleString('en-IN')}/mo</span>
                <span className="badge">Move: {rm.expectedMoveDate}</span>
                {rm.lifestyle && (
                  <span className="badge">{rm.lifestyle.chronotype.replace('_', ' ')}</span>
                )}
                {rm.reviewSummary.avgRating !== null && (
                  <span className="badge badge-ok">
                    ★ {rm.reviewSummary.avgRating}/5 ({rm.reviewSummary.count} verified)
                  </span>
                )}
              </div>

              <div className="row-between">
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => setSelectedId(expanded ? null : rm.id)}
                >
                  {expanded ? 'Hide breakdown' : 'Explain compatibility'}
                </button>

                <div className="row">
                  {user ? (
                    <>
                      {!rm.matchStatus && (
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => void sendMatchRequest(rm.id)}
                        >
                          Express Interest
                        </button>
                      )}
                      {rm.matchStatus?.status === 'pending' && rm.matchStatus.direction === 'sent' && (
                        <span className="badge badge-warn">Request Pending</span>
                      )}
                      {rm.matchStatus?.status === 'pending' &&
                        rm.matchStatus.direction === 'received' && (
                          <>
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              onClick={() => void respondMatch(rm.matchStatus!.id, 'accepted')}
                            >
                              Accept Match
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm"
                              onClick={() => void respondMatch(rm.matchStatus!.id, 'declined')}
                            >
                              Decline
                            </button>
                          </>
                        )}
                      {rm.matchStatus?.status === 'accepted' && (
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => void openChat(rm)}
                        >
                          <MessageSquare size={14} /> Message
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn btn-sm"
                        title="Block user"
                        onClick={() => void blockCandidate(rm.id)}
                      >
                        <Ban size={13} />
                      </button>
                    </>
                  ) : (
                    <span className="muted" style={{ fontSize: 12 }}>
                      Sign in to request mutual match
                    </span>
                  )}
                </div>
              </div>

              {expanded && rm.compatibility && (
                <>
                  <hr className="divider" />
                  <CompatibilityPanel report={rm.compatibility} />
                </>
              )}
            </div>
          );
        })}
      </div>

      {chatPeer && (
        <div className="card stack">
          <div className="row-between">
            <strong>Private Mutual-Match Chat with {chatPeer.fullName}</strong>
            <button type="button" className="btn btn-sm" onClick={() => setChatPeer(null)}>
              Close chat
            </button>
          </div>
          <div className="card-subtle stack" style={{ maxHeight: 240, overflowY: 'auto' }}>
            {messages.length === 0 ? (
              <p className="muted">No messages yet. Say hello and coordinate a property tour.</p>
            ) : (
              messages.map((m) => (
                <div key={m.id} style={{ fontSize: 13.5 }}>
                  <strong>{m.sender_name}:</strong> {m.body}
                </div>
              ))
            )}
          </div>
          <form onSubmit={sendMessage} className="row">
            <input
              value={draftMsg}
              onChange={(e) => setDraftMsg(e.target.value)}
              placeholder="Write a message..."
              style={{ flex: 1 }}
            />
            <button type="submit" className="btn btn-primary">
              <Send size={14} /> Send
            </button>
          </form>
        </div>
      )}

      <section className="grid-2">
        <div className="card stack">
          <h2 style={{ fontSize: 16, margin: 0 }}>Active Roommate Requirements</h2>
          {requirements.map((req) => (
            <div key={req.id} className="card-subtle stack" style={{ gap: 6 }}>
              <div className="row-between">
                <strong>
                  {req.full_name} · {req.locality}, {req.city}
                </strong>
                <span className="badge mono">₹{req.budget_per_person.toLocaleString('en-IN')}/mo</span>
              </div>
              <p style={{ margin: 0, fontSize: 13 }}>{req.summary}</p>
              <div className="muted" style={{ fontSize: 12 }}>
                Needs {req.roommates_needed} roommate(s) · Target move: {req.preferred_move_date}
              </div>
            </div>
          ))}
        </div>

        <div className="card stack">
          <h2 style={{ fontSize: 16, margin: 0 }}>Post an Accommodation Requirement</h2>
          <form onSubmit={postRequirement} className="stack">
            <div className="grid-2">
              <div className="field">
                <label htmlFor="req-city">City</label>
                <input
                  id="req-city"
                  value={reqCity}
                  onChange={(e) => setReqCity(e.target.value)}
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="req-loc">Locality</label>
                <input
                  id="req-loc"
                  value={reqLocality}
                  onChange={(e) => setReqLocality(e.target.value)}
                  required
                />
              </div>
            </div>
            <div className="grid-2">
              <div className="field">
                <label htmlFor="req-budget">Budget / person (₹)</label>
                <input
                  id="req-budget"
                  type="number"
                  value={reqBudget}
                  onChange={(e) => setReqBudget(Number(e.target.value))}
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="req-needed">Roommates needed</label>
                <input
                  id="req-needed"
                  type="number"
                  min={1}
                  max={6}
                  value={reqNeeded}
                  onChange={(e) => setReqNeeded(Number(e.target.value))}
                  required
                />
              </div>
            </div>
            <div className="field">
              <label htmlFor="req-summary">Requirement Summary</label>
              <textarea
                id="req-summary"
                rows={3}
                value={reqSummary}
                onChange={(e) => setReqSummary(e.target.value)}
                placeholder="Looking for two roommates near my office in Bengaluru, ₹12,000 budget, quiet & clean..."
                required
              />
            </div>
            <button type="submit" className="btn btn-primary" disabled={!user}>
              {user ? 'Publish Requirement' : 'Sign in to Publish'}
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}
