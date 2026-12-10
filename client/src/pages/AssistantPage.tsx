import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Sparkles, RotateCcw, Terminal, UserPlus, Check } from 'lucide-react';
import { triggerNotificationRefresh } from '../components/Layout';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';

interface AgentTraceStep {
  step: number;
  tool: string;
  input: Record<string, unknown>;
  observation: string;
  durationMs: number;
}

interface AssistantResult {
  sessionId: string;
  engine: 'gemini-function-calling' | 'deterministic-agent-loop';
  status: 'completed' | 'needs_clarification';
  assistantSummary: string;
  clarifyingQuestions: string[];
  parsedIntent: {
    city: string | null;
    locality: string | null;
    budgetPerPerson: number | null;
    roommatesNeeded: number | null;
    stayDurationMonths: number | null;
    chronotype: string | null;
    prefersQuiet: boolean;
    prefersClean: boolean;
  };
  targetCity: string;
  targetBudget: number;
  recommendedProperties: Array<{
    id: string;
    title: string;
    propertyType: string;
    locality: string;
    estimatedPerPersonRent: number;
    estimatedUtilities: number;
    estimatedGroceries: number;
    estimatedTotalMonthly: number;
    commuteMinutes: number;
    commuteHub: string;
    safetyScore: number;
    suitabilityScore: number;
    pros: string[];
    cons: string[];
  }>;
  recommendedRoommates: Array<{
    userId: string;
    fullName: string;
    occupation: string;
    preferredLocality: string;
    monthlyBudget: number;
    chronotype: string;
    compatibility: number;
    strengths: string[];
    differences: string[];
  }>;
  groupCompatibility: {
    groupSize: number;
    averageCompatibility: number;
    minPairwiseCompatibility: number;
    groupHealth: string;
    conflictSummary: string[];
  };
  costBreakdown: {
    rentShare: number;
    utilitiesAndWifi: number;
    groceriesEstimate: number;
    totalMonthlyEstimate: number;
    withinBudget: boolean;
  } | null;
  actionPlan: string[];
  trace: AgentTraceStep[];
}

interface ChatTurn {
  role: 'user' | 'assistant';
  text: string;
  engine?: string;
}

export function AssistantPage() {
  const { user } = useAuth();
  const [sessionId, setSessionId] = useState<string | undefined>(undefined);
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [query, setQuery] = useState(
    'I am moving to Bengaluru for a six-month internship. My office is in Whitefield, my budget is ₹12,000 per month, I am a morning person, I prefer clean and quiet surroundings, and I want to share an apartment with two compatible roommates.'
  );
  const [result, setResult] = useState<AssistantResult | null>(null);
  const [sentIds, setSentIds] = useState<Record<string, boolean>>({});
  const [actionNotice, setActionNotice] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const presets = [
    {
      label: 'Full Bengaluru Brief',
      text: 'Moving to Bengaluru for a 6-month internship in Whitefield, ₹12,000 budget, morning person, clean and quiet, 2 roommates.'
    },
    {
      label: 'Hyderabad Student Brief',
      text: 'Student relocating to Hyderabad near Hitech City, budget ₹10,000/month, early sleeper, quiet study environment, 2 roommates.'
    },
    {
      label: 'Test Clarification Loop (Vague)',
      text: 'I need a quiet place with two clean roommates next month.'
    }
  ];

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    const submitted = query.trim();
    setLoading(true);
    setError('');
    setActionNotice('');
    try {
      const res = await apiRequest<AssistantResult>('/api/assistant/query', {
        method: 'POST',
        body: JSON.stringify({ query: submitted, sessionId })
      });
      setSessionId(res.sessionId);
      setResult(res);
      setTurns((prev) => [
        ...prev,
        { role: 'user', text: submitted },
        { role: 'assistant', text: res.assistantSummary, engine: res.engine }
      ]);
      setQuery('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Assistant query failed');
    } finally {
      setLoading(false);
    }
  };

  const resetSession = () => {
    setSessionId(undefined);
    setTurns([]);
    setResult(null);
    setSentIds({});
    setActionNotice('');
    setQuery(presets[0].text);
  };

  const sendMatchFromAssistant = async (toUserId: string, fullName: string) => {
    setActionNotice('');
    try {
      await apiRequest('/api/roommates/matches', {
        method: 'POST',
        body: JSON.stringify({
          toUserId,
          introNote: `Hi ${fullName.split(' ')[0]}, our Hearth & Co assistant matched our schedules and budgets!`
        })
      });
      setSentIds((prev) => ({ ...prev, [toUserId]: true }));
      triggerNotificationRefresh();
      setActionNotice(`Match request sent to ${fullName} with notification.`);
    } catch (err) {
      setActionNotice(err instanceof Error ? err.message : 'Sign in to send match requests');
    }
  };

  return (
    <div className="stack" style={{ gap: 20 }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Agentic AI Accommodation Assistant</h1>
          <p className="page-desc">
            Multi-turn tool-calling agent with persistent session memory, clarification prompts when
            details are missing, explainable tool trace, and human-in-the-loop match actions.
          </p>
        </div>
        {sessionId && (
          <button type="button" className="btn btn-sm" onClick={resetSession}>
            <RotateCcw size={14} /> New Agent Session
          </button>
        )}
      </div>

      <div className="card stack">
        <div className="row">
          <span className="muted" style={{ fontSize: 12.5 }}>
            Test prompts:
          </span>
          {presets.map((p) => (
            <button
              key={p.label}
              type="button"
              className="btn btn-sm"
              onClick={() => setQuery(p.text)}
            >
              {p.label}
            </button>
          ))}
        </div>

        {turns.length > 0 && (
          <div className="card-subtle stack" style={{ gap: 8, maxHeight: 220, overflowY: 'auto' }}>
            {turns.map((t, idx) => (
              <div key={idx} style={{ fontSize: 13.5 }}>
                <strong>{t.role === 'user' ? 'You' : 'Hearth Agent'}:</strong> {t.text}
                {t.engine && (
                  <span className="badge mono" style={{ marginLeft: 8, fontSize: 11 }}>
                    {t.engine}
                  </span>
                )}
              </div>
            ))}
          </div>
        )}

        <form onSubmit={handleAnalyze} className="stack">
          <textarea
            rows={3}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              result?.status === 'needs_clarification'
                ? 'Reply with your city and budget (e.g., Bengaluru Whitefield around ₹12,000)...'
                : 'Describe your budget, workplace/college, sleep schedule, and roommate count...'
            }
            required
          />
          {error && <div className="badge badge-alert">{error}</div>}
          <div className="row-between">
            <button type="submit" className="btn btn-primary" disabled={loading}>
              <Sparkles size={15} />{' '}
              {loading
                ? 'Running agent tools...'
                : result?.status === 'needs_clarification'
                  ? 'Send Clarification'
                  : 'Run Agentic Search'}
            </button>
            {sessionId && (
              <span className="muted mono" style={{ fontSize: 11.5 }}>
                Session: {sessionId.slice(0, 14)}…
              </span>
            )}
          </div>
        </form>
      </div>

      {actionNotice && <div className="card-subtle">{actionNotice}</div>}

      {result && (
        <div className="stack" style={{ gap: 18 }}>
          {/* Clarifying Questions Card */}
          {result.status === 'needs_clarification' && (
            <div className="card stack" style={{ borderColor: 'var(--status-warn)' }}>
              <strong>Agent Clarification Needed</strong>
              <p className="muted" style={{ margin: 0 }}>
                {result.assistantSummary}
              </p>
              <ul style={{ margin: '0 0 0 18px', padding: 0, fontSize: 13 }}>
                {result.clarifyingQuestions.map((q) => (
                  <li key={q}>{q}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Extracted Constraints */}
          <div className="card stack">
            <div className="row-between">
              <strong>Extracted Session Constraints</strong>
              <span className="badge mono">{result.engine}</span>
            </div>
            <div className="row">
              <span className="badge">City: {result.targetCity}</span>
              {result.parsedIntent.locality && (
                <span className="badge">Locality: {result.parsedIntent.locality}</span>
              )}
              {result.targetBudget > 0 && (
                <span className="badge mono">
                  Budget: ₹{result.targetBudget.toLocaleString('en-IN')}/mo
                </span>
              )}
              <span className="badge">
                Roommates requested: {result.parsedIntent.roommatesNeeded ?? 2}
              </span>
              {result.parsedIntent.chronotype && (
                <span className="badge">
                  Schedule: {result.parsedIntent.chronotype.replace('_', ' ')}
                </span>
              )}
              {result.parsedIntent.prefersQuiet && <span className="badge">Quiet preference</span>}
              {result.parsedIntent.prefersClean && <span className="badge">High cleanliness</span>}
            </div>
          </div>

          {result.status === 'completed' && (
            <div className="grid-2">
              <div className="card stack">
                <div className="row-between">
                  <h2 style={{ fontSize: 16, margin: 0 }}>Recommended Properties &amp; Cost</h2>
                  <Link to="/properties" className="btn btn-sm">
                    Explore Virtual Tours
                  </Link>
                </div>
                {result.recommendedProperties.map((p) => (
                  <div key={p.id} className="card-subtle stack" style={{ gap: 6 }}>
                    <div className="row-between">
                      <strong>{p.title}</strong>
                      <span className="badge mono">Fit: {p.suitabilityScore}%</span>
                    </div>
                    <div className="muted" style={{ fontSize: 12.5 }}>
                      {p.locality} · {p.commuteMinutes} min to {p.commuteHub} · Safety{' '}
                      {p.safetyScore}/5
                    </div>
                    <div className="mono" style={{ fontSize: 13 }}>
                      Rent ₹{p.estimatedPerPersonRent.toLocaleString('en-IN')} + Utilities ₹
                      {p.estimatedUtilities.toLocaleString('en-IN')} + Groceries ₹
                      {p.estimatedGroceries.toLocaleString('en-IN')} ={' '}
                      <strong>₹{p.estimatedTotalMonthly.toLocaleString('en-IN')}/mo total</strong>
                    </div>
                    <ul style={{ margin: '2px 0 0 18px', padding: 0, fontSize: 12.5 }}>
                      {p.pros.map((pro) => (
                        <li key={pro}>{pro}</li>
                      ))}
                      {p.cons.map((con) => (
                        <li key={con} style={{ color: 'var(--status-warn)' }}>
                          Trade-off: {con}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>

              <div className="card stack">
                <div className="row-between">
                  <h2 style={{ fontSize: 16, margin: 0 }}>Matched Roommates &amp; Group Fit</h2>
                  <span className="badge badge-ok">
                    Group {result.groupCompatibility.groupHealth} (Min{' '}
                    {result.groupCompatibility.minPairwiseCompatibility}%)
                  </span>
                </div>

                {result.recommendedRoommates.map((r) => (
                  <div key={r.userId} className="card-subtle stack" style={{ gap: 6 }}>
                    <div className="row-between">
                      <strong>{r.fullName}</strong>
                      <span className="badge mono">{r.compatibility}% match</span>
                    </div>
                    <div className="muted" style={{ fontSize: 12.5 }}>
                      {r.occupation} · {r.preferredLocality} · ₹
                      {r.monthlyBudget.toLocaleString('en-IN')}/mo
                    </div>
                    {r.strengths[0] && (
                      <div style={{ fontSize: 12.5, color: 'var(--status-ok)' }}>
                        {r.strengths[0]}
                      </div>
                    )}
                    <div className="row">
                      <button
                        type="button"
                        className="btn btn-sm"
                        disabled={!user || sentIds[r.userId]}
                        onClick={() => void sendMatchFromAssistant(r.userId, r.fullName)}
                      >
                        {sentIds[r.userId] ? (
                          <>
                            <Check size={13} /> Request Sent
                          </>
                        ) : (
                          <>
                            <UserPlus size={13} />{' '}
                            {user ? 'Approve & Send Match Request' : 'Sign in to Request Match'}
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                ))}

                <hr className="divider" />
                <div>
                  <strong style={{ fontSize: 13.5 }}>Coordinated Next Steps</strong>
                  <ol style={{ margin: '6px 0 0 18px', padding: 0, fontSize: 13 }}>
                    {result.actionPlan.map((step) => (
                      <li key={step} style={{ marginBottom: 4 }}>
                        {step}
                      </li>
                    ))}
                  </ol>
                </div>
              </div>
            </div>
          )}

          {/* Agent Execution Trace Inspector */}
          <div className="card stack">
            <div className="row-between">
              <strong>
                <Terminal size={14} style={{ verticalAlign: 'middle' }} /> Agent Execution Trace (
                {result.trace.length} tool steps)
              </strong>
              <span className="muted" style={{ fontSize: 12 }}>
                Grounded tool calls &amp; observations
              </span>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Step</th>
                    <th>Tool Invoked</th>
                    <th>Arguments</th>
                    <th>Observation</th>
                    <th>Time</th>
                  </tr>
                </thead>
                <tbody>
                  {result.trace.map((t) => (
                    <tr key={t.step}>
                      <td className="mono">{t.step}</td>
                      <td>
                        <span className="badge mono">{t.tool}</span>
                      </td>
                      <td className="mono" style={{ fontSize: 11.5, maxWidth: 260 }}>
                        {JSON.stringify(t.input)}
                      </td>
                      <td style={{ fontSize: 12.5 }}>{t.observation}</td>
                      <td className="mono" style={{ fontSize: 12 }}>
                        {t.durationMs}ms
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
