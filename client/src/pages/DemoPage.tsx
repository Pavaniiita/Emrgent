import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, ArrowRight, RotateCcw, CheckCircle2, Send, UserCheck, MessageSquare } from 'lucide-react';
import { triggerNotificationRefresh } from '../components/Layout';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';

interface JourneyStage {
  id: number;
  title: string;
  short: string;
  userAction: string;
  systemBehavior: string;
  route: string;
  routeLabel: string;
}

const JOURNEY_STAGES: JourneyStage[] = [
  {
    id: 1,
    title: '1. Lifestyle Profile & Privacy Consent',
    short: 'Profile & Consent',
    userAction:
      'You set your sleep schedule, cleanliness expectations, guest boundaries, diet, budget, and factor importance weights—and choose who can see your profile.',
    systemBehavior:
      'Stores preferences only with explicit consent; enforces visibility rules (Public, Verified Only, or Matches Only) and logs privacy changes.',
    route: '/profile',
    routeLabel: 'Open Lifestyle Profiler'
  },
  {
    id: 2,
    title: '2. AI Assistant & Roommate Discovery',
    short: 'Discover Matches',
    userAction:
      'You type your relocation needs in plain language (e.g., Whitefield Bengaluru, ₹12,000, morning person, 2 roommates) or filter profiles directly.',
    systemBehavior:
      'Computes weighted 7-factor compatibility scores with explainable strengths, differences, and dealbreaker alerts.',
    route: '/assistant',
    routeLabel: 'Try AI Assistant'
  },
  {
    id: 3,
    title: '3. Mutual Match & Live Notification',
    short: 'Match Notification',
    userAction:
      'You click "Express Interest" on a compatible roommate. The recipient gets an instant notification in their Bell inbox and chooses Accept or Decline.',
    systemBehavior:
      'Creates a persistent notification for the recipient; private chat remains locked (403) until both sides accept.',
    route: '/discover',
    routeLabel: 'Open Roommate Matching'
  },
  {
    id: 4,
    title: '4. Group Graph & Property Virtual Tour',
    short: 'Group & Property',
    userAction:
      'You assemble a 3–4 person group, inspect pairwise compatibility edges, explore locality commute maps, and pan through 360° room views & floor plans.',
    systemBehavior:
      'Flags the weakest pair in the group graph (so conflicts are not hidden by averages) and recommends best-fit vacant-spot candidates.',
    route: '/groups',
    routeLabel: 'Open Group Graph'
  },
  {
    id: 5,
    title: '5. Shared Expenses & Chore Rotation',
    short: 'Shared Living',
    userAction:
      'After moving in, roommates log rent, electricity, Wi-Fi, and groceries, check simplified settlements, and rotate weekly cleaning responsibilities.',
    systemBehavior:
      'Computes minimum-transfer debt settlements across roommates and rotates tasks fairly on click.',
    route: '/living/expenses',
    routeLabel: 'Open Shared Expenses'
  },
  {
    id: 6,
    title: '6. Verified Reviews & Security Controls',
    short: 'Trust & Security',
    userAction:
      'At the end of a stay, verified former roommates submit 8-category behavioural ratings, respond or appeal if needed, and manage or delete their data anytime.',
    systemBehavior:
      'Restricts reviews to verified roommates, keeps unverified disturbance reports private for moderation, and supports full account erasure.',
    route: '/reviews',
    routeLabel: 'Open Verified Reviews'
  }
];

interface MatchRecord {
  id: string;
  from_user_id: string;
  to_user_id: string;
  status: string;
  from_name: string;
  to_name: string;
}

interface NotifRecord {
  id: string;
  type: string;
  title: string;
  body: string;
  related_id: string;
  is_read: number;
  match_status: string | null;
}

interface ChatMessage {
  id: string;
  sender_id: string;
  sender_name: string;
  body: string;
  created_at: string;
}

export function DemoPage() {
  const { user, login } = useAuth();
  const [activeStage, setActiveStage] = useState<number>(3);
  const [matches, setMatches] = useState<MatchRecord[]>([]);
  const [notifs, setNotifs] = useState<NotifRecord[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [log, setLog] = useState<string[]>([]);
  const [chatInput, setChatInput] = useState('Hi! Would you like to tour Cedar Grove 3BHK this Saturday?');
  const [busy, setBusy] = useState(false);

  const stage = JOURNEY_STAGES.find((s) => s.id === activeStage) || JOURNEY_STAGES[0];

  const appendLog = (msg: string) => {
    setLog((prev) => [`${new Date().toLocaleTimeString()}: ${msg}`, ...prev].slice(0, 8));
  };

  const aaravRohanMatch = matches.find(
    (m) =>
      (m.from_user_id === 'u-aarav' && m.to_user_id === 'u-rohan') ||
      (m.from_user_id === 'u-rohan' && m.to_user_id === 'u-aarav')
  );

  const refreshLiveState = useCallback(async () => {
    if (!user) {
      setMatches([]);
      setNotifs([]);
      setChatMessages([]);
      return;
    }
    try {
      const [mRes, nRes] = await Promise.all([
        apiRequest<{ matches: MatchRecord[] }>('/api/roommates/matches/list'),
        apiRequest<{ notifications: NotifRecord[] }>('/api/notifications')
      ]);
      setMatches(mRes.matches);
      setNotifs(nRes.notifications);

      const activeMatch = mRes.matches.find(
        (m) =>
          m.status === 'accepted' &&
          ((m.from_user_id === 'u-aarav' && m.to_user_id === 'u-rohan') ||
            (m.from_user_id === 'u-rohan' && m.to_user_id === 'u-aarav'))
      );

      if (activeMatch && (user.id === 'u-aarav' || user.id === 'u-rohan')) {
        const peerId = user.id === 'u-aarav' ? 'u-rohan' : 'u-aarav';
        const cRes = await apiRequest<{ messages: ChatMessage[] }>(
          `/api/roommates/messages/${peerId}`
        );
        setChatMessages(cRes.messages);
      } else {
        setChatMessages([]);
      }
    } catch {
      // Ignore while switching accounts
    }
  }, [user]);

  useEffect(() => {
    void refreshLiveState();
    if (!user) return;
    const timer = window.setInterval(() => void refreshLiveState(), 3000);
    return () => window.clearInterval(timer);
  }, [user, refreshLiveState]);

  const switchPersona = async (email: string, label: string) => {
    setBusy(true);
    try {
      await login(email, 'CoLiving@2026!');
      triggerNotificationRefresh();
      appendLog(`Signed in as ${label}`);
      if (email.startsWith('rohan')) {
        setChatInput('Sure Aarav! Saturday 11 AM works well for me.');
      } else {
        setChatInput('Hi Rohan! Would you like to tour Cedar Grove 3BHK this Saturday?');
      }
    } finally {
      setBusy(false);
    }
  };

  const sendRequestToRohan = async () => {
    setBusy(true);
    try {
      await apiRequest('/api/roommates/matches', {
        method: 'POST',
        body: JSON.stringify({
          toUserId: 'u-rohan',
          introNote: 'Hi Rohan! Our early-bird & cleanliness scores match closely.'
        })
      });
      appendLog('Aarav sent a match request to Rohan -> Notification created for Rohan!');
      triggerNotificationRefresh();
      await refreshLiveState();
    } catch (err) {
      appendLog(err instanceof Error ? err.message : 'Failed to send request');
    } finally {
      setBusy(false);
    }
  };

  const respondAsRohan = async (status: 'accepted' | 'declined') => {
    if (!aaravRohanMatch) return;
    setBusy(true);
    try {
      await apiRequest(`/api/roommates/matches/${aaravRohanMatch.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status })
      });
      appendLog(`Rohan ${status} the match -> Notification sent back to Aarav!`);
      triggerNotificationRefresh();
      await refreshLiveState();
    } finally {
      setBusy(false);
    }
  };

  const sendLiveMessage = async () => {
    if (!chatInput.trim() || !user) return;
    const peerId = user.id === 'u-aarav' ? 'u-rohan' : 'u-aarav';
    const senderLabel = user.id === 'u-aarav' ? 'Aarav' : 'Rohan';
    const receiverLabel = user.id === 'u-aarav' ? 'Rohan' : 'Aarav';
    setBusy(true);
    try {
      await apiRequest('/api/roommates/messages', {
        method: 'POST',
        body: JSON.stringify({ receiverId: peerId, body: chatInput })
      });
      appendLog(`${senderLabel} sent a message -> Notification sent to ${receiverLabel}!`);
      setChatInput('');
      triggerNotificationRefresh();
      await refreshLiveState();
    } catch (err) {
      appendLog(err instanceof Error ? err.message : 'Unable to send message');
    } finally {
      setBusy(false);
    }
  };

  const resetDemoMatch = async () => {
    if (!aaravRohanMatch) return;
    setBusy(true);
    try {
      await apiRequest(`/api/roommates/matches/${aaravRohanMatch.id}`, {
        method: 'DELETE'
      });
      appendLog('Reset Aarav ↔ Rohan match & notifications so you can replay the demo.');
      triggerNotificationRefresh();
      await refreshLiveState();
    } finally {
      setBusy(false);
    }
  };

  const markChatRead = async () => {
    if (!user || (user.id !== 'u-aarav' && user.id !== 'u-rohan')) return;
    const peerId = user.id === 'u-aarav' ? 'u-rohan' : 'u-aarav';
    await apiRequest(`/api/roommates/messages/${peerId}?markRead=1`);
    triggerNotificationRefresh();
    await refreshLiveState();
  };

  const markSingleNotificationRead = async (id: string) => {
    await apiRequest(`/api/notifications/${id}/read`, { method: 'PATCH' });
    triggerNotificationRefresh();
    await refreshLiveState();
  };

  const markAllNotificationsRead = async () => {
    await apiRequest('/api/notifications/read-all', { method: 'POST' });
    triggerNotificationRefresh();
    await refreshLiveState();
  };

  return (
    <div className="stack" style={{ gap: 22 }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Interactive User Flow &amp; Live Notification Demo</h1>
          <p className="page-desc">
            Visualizes what you do step-by-step on the platform and lets you demonstrate two-user
            matching, live notifications, and mutual-match chat.
          </p>
        </div>
      </div>

      {/* Part 1: Interactive End-to-End User Journey Map */}
      <section className="card stack">
        <div className="row-between">
          <strong>1. End-to-End User Journey Visualization (Click any stage)</strong>
          <span className="badge">6-Step Lifecycle</span>
        </div>

        <svg
          viewBox="0 0 880 110"
          style={{
            width: '100%',
            background: 'var(--bg-subtle)',
            border: '1px solid var(--border)',
            borderRadius: 'var(--radius)'
          }}
          role="img"
          aria-label="Co-living user workflow diagram"
        >
          {JOURNEY_STAGES.map((st, idx) => {
            const x = 18 + idx * 144;
            const y = 24;
            const w = 122;
            const h = 62;
            const selected = st.id === activeStage;
            return (
              <g
                key={st.id}
                style={{ cursor: 'pointer' }}
                onClick={() => setActiveStage(st.id)}
              >
                {idx < JOURNEY_STAGES.length - 1 && (
                  <line
                    x1={x + w}
                    y1={y + h / 2}
                    x2={x + w + 22}
                    y2={y + h / 2}
                    stroke="#8d928e"
                    strokeWidth={1.5}
                    strokeDasharray="3 2"
                  />
                )}
                <rect
                  x={x}
                  y={y}
                  width={w}
                  height={h}
                  rx={6}
                  fill={selected ? '#495f55' : '#ffffff'}
                  stroke={selected ? '#3a4c44' : '#c9c4b8'}
                  strokeWidth={1.5}
                />
                <text
                  x={x + w / 2}
                  y={y + 24}
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight="600"
                  fill={selected ? '#ffffff' : '#5a605b'}
                >
                  Step {st.id}
                </text>
                <text
                  x={x + w / 2}
                  y={y + 44}
                  textAnchor="middle"
                  fontSize="11.5"
                  fontWeight="600"
                  fill={selected ? '#ffffff' : '#1f2320'}
                >
                  {st.short}
                </text>
              </g>
            );
          })}
        </svg>

        <div className="card-subtle stack" style={{ gap: 10 }}>
          <div className="row-between">
            <strong style={{ fontSize: 15 }}>{stage.title}</strong>
            <Link to={stage.route} className="btn btn-primary btn-sm">
              {stage.routeLabel} <ArrowRight size={14} />
            </Link>
          </div>
          <div className="grid-2" style={{ fontSize: 13.5 }}>
            <div>
              <div style={{ fontWeight: 600, marginBottom: 4 }}>What you do as a user</div>
              <p className="muted" style={{ margin: 0 }}>
                {stage.userAction}
              </p>
            </div>
            <div>
              <div style={{ fontWeight: 600, marginBottom: 4 }}>What the system handles</div>
              <p className="muted" style={{ margin: 0 }}>
                {stage.systemBehavior}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Part 2: Live Roommate Matching, Notifications & Two-Way Chat */}
      <section className="card stack">
        <div className="row-between">
          <div>
            <h2 style={{ fontSize: 17, margin: 0 }}>
              2. Live Two-User Matching, Notification &amp; Chat Mechanism
            </h2>
            <p className="muted" style={{ margin: '2px 0 0' }}>
              Because sessions use secure <code className="mono">HttpOnly</code> cookies, normal
              tabs in the same browser share one login. Choose either demo method below:
            </p>
          </div>
          {aaravRohanMatch && (
            <button
              type="button"
              className="btn btn-sm"
              disabled={busy}
              onClick={() => void resetDemoMatch()}
            >
              <RotateCcw size={13} /> Reset Demo Match
            </button>
          )}
        </div>

        <div className="grid-2">
          <div className="card-subtle" style={{ fontSize: 13 }}>
            <strong>Option A: Two Windows Side-by-Side (Real Live Presentation)</strong>
            <ol style={{ margin: '6px 0 0 18px', padding: 0, color: 'var(--text-secondary)' }}>
              <li>
                Keep this <strong>Normal Window</strong> signed in as <strong>Aarav</strong> (
                <code className="mono">aarav.mehta@example.com</code>).
              </li>
              <li>
                Open an <strong>Incognito / Private Window</strong> (<code className="mono">Ctrl+Shift+N</code>)
                side-by-side and sign in as <strong>Rohan</strong> (
                <code className="mono">rohan.kapoor@example.com</code> / <code className="mono">CoLiving@2026!</code>).
              </li>
              <li>
                Notifications and chat auto-refresh every 3–5 seconds across both windows!
              </li>
            </ol>
          </div>
          <div className="card-subtle" style={{ fontSize: 13 }}>
            <strong>Option B: Single-Window Persona Switcher (1-Click Below)</strong>
            <p className="muted" style={{ margin: '6px 0 0' }}>
              Use the buttons below to switch between Aarav and Rohan in this same window—send a
              match request, accept it, and reply back and forth in the live chat panel.
            </p>
          </div>
        </div>

        <div className="card-subtle row-between">
          <div className="row">
            <span className="muted">Active session:</span>
            <span className="badge badge-ok">
              {user ? `${user.fullName || user.full_name || user.email} (${user.id})` : 'Not signed in'}
            </span>
          </div>
          <div className="row">
            <button
              type="button"
              className={`btn btn-sm ${user?.id === 'u-aarav' ? 'btn-primary' : ''}`}
              disabled={busy}
              onClick={() => void switchPersona('aarav.mehta@example.com', 'Aarav Mehta')}
            >
              Sign in as Aarav
            </button>
            <button
              type="button"
              className={`btn btn-sm ${user?.id === 'u-rohan' ? 'btn-primary' : ''}`}
              disabled={busy}
              onClick={() => void switchPersona('rohan.kapoor@example.com', 'Rohan Kapoor')}
            >
              Sign in as Rohan
            </button>
          </div>
        </div>

        <div className="grid-2">
          {/* Interactive Controls + Two-Way Chat */}
          <div className="card-subtle stack">
            <strong>Step-by-Step Controls</strong>

            <div className="stack" style={{ gap: 10 }}>
              <div className="row-between">
                <span style={{ fontSize: 13 }}>
                  <strong>Step A (as Aarav):</strong> Express interest in Rohan
                </span>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={busy || user?.id !== 'u-aarav' || Boolean(aaravRohanMatch)}
                  onClick={() => void sendRequestToRohan()}
                >
                  <UserCheck size={14} />{' '}
                  {aaravRohanMatch ? `Status: ${aaravRohanMatch.status}` : 'Send Match Request'}
                </button>
              </div>

              <div className="row-between">
                <span style={{ fontSize: 13 }}>
                  <strong>Step B (as Rohan):</strong> Respond to match notification
                </span>
                <div className="row">
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={
                      busy ||
                      user?.id !== 'u-rohan' ||
                      !aaravRohanMatch ||
                      aaravRohanMatch.status !== 'pending'
                    }
                    onClick={() => void respondAsRohan('accepted')}
                  >
                    <CheckCircle2 size={14} /> Accept
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    disabled={
                      busy ||
                      user?.id !== 'u-rohan' ||
                      !aaravRohanMatch ||
                      aaravRohanMatch.status !== 'pending'
                    }
                    onClick={() => void respondAsRohan('declined')}
                  >
                    Decline
                  </button>
                </div>
              </div>

              <hr className="divider" style={{ margin: '4px 0' }} />

              <div className="stack" style={{ gap: 8 }}>
                <div className="row-between">
                  <strong style={{ fontSize: 13 }}>
                    <MessageSquare size={14} style={{ verticalAlign: 'middle' }} /> Step C &amp; D:
                    Two-Way Mutual Chat (Aarav ↔ Rohan)
                  </strong>
                  <div className="row" style={{ gap: 6 }}>
                    {aaravRohanMatch?.status === 'accepted' && notifs.length > 0 && (
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => void markChatRead()}
                      >
                        Mark Chat Read
                      </button>
                    )}
                    <span className="badge">
                      {aaravRohanMatch?.status === 'accepted' ? 'Unlocked' : 'Locked until accepted'}
                    </span>
                  </div>
                </div>

                <div
                  className="card stack"
                  style={{ padding: 10, maxHeight: 160, overflowY: 'auto', gap: 6, cursor: 'pointer' }}
                  title="Click to mark messages as read"
                  onClick={() => void markChatRead()}
                >
                  {chatMessages.length === 0 ? (
                    <span className="muted" style={{ fontSize: 12.5 }}>
                      {aaravRohanMatch?.status === 'accepted'
                        ? 'No messages yet. Send a message as Aarav, then switch to Rohan (or use the Incognito window) to reply!'
                        : 'Chat unlocks automatically once Rohan accepts the match request.'}
                    </span>
                  ) : (
                    chatMessages.map((m) => (
                      <div key={m.id} style={{ fontSize: 13 }}>
                        <strong>{m.sender_name}:</strong> {m.body}
                      </div>
                    ))
                  )}
                </div>

                <div className="row">
                  <input
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    onFocus={() => void markChatRead()}
                    placeholder={
                      user?.id === 'u-rohan'
                        ? 'Reply as Rohan to Aarav...'
                        : 'Write a message as Aarav to Rohan...'
                    }
                    disabled={
                      aaravRohanMatch?.status !== 'accepted' ||
                      (user?.id !== 'u-aarav' && user?.id !== 'u-rohan')
                    }
                    style={{ flex: 1 }}
                  />
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={
                      busy ||
                      aaravRohanMatch?.status !== 'accepted' ||
                      (user?.id !== 'u-aarav' && user?.id !== 'u-rohan')
                    }
                    onClick={() => void sendLiveMessage()}
                  >
                    <Send size={13} /> {user?.id === 'u-rohan' ? 'Reply as Rohan' : 'Send as Aarav'}
                  </button>
                </div>
              </div>
            </div>

            {log.length > 0 && (
              <div className="stack" style={{ gap: 4, marginTop: 4 }}>
                <div style={{ fontSize: 12, fontWeight: 600 }}>Live Event Log</div>
                {log.map((entry, idx) => (
                  <div key={idx} className="muted mono" style={{ fontSize: 11.5 }}>
                    {entry}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Current User's Live Notifications Inbox */}
          <div className="card-subtle stack">
            <div className="row-between">
              <strong>
                <Bell size={14} style={{ verticalAlign: 'middle' }} /> Live Inbox for{' '}
                {user ? user.fullName || user.full_name || user.email : 'Guest'}
              </strong>
              <div className="row" style={{ gap: 6 }}>
                <span className="badge mono">{notifs.length} unread</span>
                {notifs.length > 0 && (
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => void markAllNotificationsRead()}
                  >
                    Mark All Read
                  </button>
                )}
              </div>
            </div>

            {!user ? (
              <p className="muted" style={{ fontSize: 13 }}>
                Click &ldquo;Sign in as Aarav&rdquo; above to begin the live notification walkthrough.
              </p>
            ) : notifs.length === 0 ? (
              <p className="muted" style={{ fontSize: 13 }}>
                All caught up — no unread notifications.
              </p>
            ) : (
              <div className="stack" style={{ gap: 8, maxHeight: 330, overflowY: 'auto' }}>
                {notifs.map((n) => (
                  <div
                    key={n.id}
                    className="card"
                    style={{
                      padding: '10px 12px',
                      background: 'var(--accent-soft)'
                    }}
                  >
                    <div className="row-between">
                      <strong style={{ fontSize: 13 }}>{n.title}</strong>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => void markSingleNotificationRead(n.id)}
                      >
                        Mark read
                      </button>
                    </div>
                    <div className="muted" style={{ fontSize: 12.5, marginTop: 3 }}>
                      {n.body}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
