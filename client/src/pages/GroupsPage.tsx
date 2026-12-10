import { useEffect, useState } from 'react';
import { GroupGraphSvg } from '../components/GroupGraphSvg';
import { apiRequest } from '../services/api';
import type { GroupAnalysis } from '../types';

interface AvailableUser {
  id: string;
  fullName: string;
  occupation: string;
  city: string;
  monthlyBudget: number;
  chronotype: string;
}

interface CandidateMatch {
  userId: string;
  fullName: string;
  occupation: string;
  monthlyBudget: number;
  minEdgeWithGroup: number;
  avgEdgeWithGroup: number;
  compositeScore: number;
  resultingGroupAverage: number;
  pairwiseDetails: Array<{
    memberId: string;
    memberName: string;
    score: number;
    differences: string[];
  }>;
}

export function GroupsPage() {
  const [availableUsers, setAvailableUsers] = useState<AvailableUser[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>(['u-aarav', 'u-ananya', 'u-rohan']);
  const [analysis, setAnalysis] = useState<GroupAnalysis | null>(null);
  const [recommendations, setRecommendations] = useState<CandidateMatch[]>([]);

  useEffect(() => {
    void apiRequest<{ availableUsers: AvailableUser[] }>('/api/groups').then((res) => {
      setAvailableUsers(res.availableUsers);
    });
  }, []);

  useEffect(() => {
    if (selectedIds.length < 2) return;
    void apiRequest<{ analysis: GroupAnalysis; recommendations: CandidateMatch[] }>(
      '/api/groups/analyze',
      {
        method: 'POST',
        body: JSON.stringify({ memberIds: selectedIds })
      }
    ).then((res) => {
      setAnalysis(res.analysis);
      setRecommendations(res.recommendations);
    });
  }, [selectedIds]);

  const toggleMember = (id: string) => {
    setSelectedIds((prev) => {
      if (prev.includes(id)) {
        return prev.length <= 2 ? prev : prev.filter((x) => x !== id);
      }
      return [...prev, id];
    });
  };

  const healthBadgeClass =
    analysis?.groupHealth === 'Harmonious'
      ? 'badge-ok'
      : analysis?.groupHealth === 'Needs Alignment'
        ? 'badge-warn'
        : 'badge-alert';

  return (
    <div className="stack" style={{ gap: 20 }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Multi-Person Group Compatibility (Graph Analysis)</h1>
          <p className="page-desc">
            Evaluates every roommate pair as a weighted graph edge so one low-compatibility pair is
            never hidden behind a high group average.
          </p>
        </div>
      </div>

      <div className="card stack">
        <div className="row-between">
          <strong>Select Group Members (2 to 6 roommates)</strong>
          <div className="row">
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setSelectedIds(['u-aarav', 'u-ananya', 'u-rohan'])}
            >
              Preset: Harmonious 3BHK
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setSelectedIds(['u-aarav', 'u-ananya', 'u-kabir'])}
            >
              Preset: Conflict Demo (with Kabir)
            </button>
          </div>
        </div>
        <div className="row">
          {availableUsers.map((u) => {
            const active = selectedIds.includes(u.id);
            return (
              <button
                key={u.id}
                type="button"
                className={`btn btn-sm ${active ? 'btn-primary' : ''}`}
                onClick={() => toggleMember(u.id)}
              >
                {u.fullName} ({u.city})
              </button>
            );
          })}
        </div>
      </div>

      {analysis && (
        <div className="grid-2">
          <div className="card stack" style={{ alignItems: 'center' }}>
            <div className="row-between" style={{ width: '100%' }}>
              <strong>Pairwise Compatibility Graph</strong>
              <span className={`badge ${healthBadgeClass}`}>{analysis.groupHealth}</span>
            </div>
            <GroupGraphSvg analysis={analysis} />
            <div className="row" style={{ width: '100%', justifyContent: 'space-around' }}>
              <div>
                <div className="muted">Group Average</div>
                <div className="mono" style={{ fontSize: 18, fontWeight: 600 }}>
                  {analysis.averageCompatibility}%
                </div>
              </div>
              <div>
                <div className="muted">Lowest Pairwise Edge</div>
                <div className="mono" style={{ fontSize: 18, fontWeight: 600 }}>
                  {analysis.minPairwiseCompatibility}%
                </div>
              </div>
            </div>
          </div>

          <div className="card stack">
            <strong>Edge Diagnostics &amp; Conflict Prevention</strong>
            {analysis.conflictSummary.length > 0 ? (
              <div
                className="card-subtle"
                style={{ background: 'var(--status-alert-bg)', borderColor: '#dfd0ce' }}
              >
                <div style={{ fontWeight: 600, fontSize: 13, color: 'var(--status-alert)' }}>
                  Pairwise Conflict Alerts Detected
                </div>
                <ul style={{ margin: '6px 0 0 18px', padding: 0, fontSize: 13 }}>
                  {analysis.conflictSummary.map((c) => (
                    <li key={c}>{c}</li>
                  ))}
                </ul>
              </div>
            ) : (
              <div className="badge badge-ok" style={{ padding: '8px 12px' }}>
                All pairs exceed the 65% harmony threshold with zero dealbreakers.
              </div>
            )}

            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Roommate Pair</th>
                    <th>Score</th>
                    <th>Key Notes</th>
                  </tr>
                </thead>
                <tbody>
                  {analysis.edges.map((e) => (
                    <tr key={`${e.fromUserId}-${e.toUserId}`}>
                      <td>
                        {e.fromName.split(' ')[0]} &amp; {e.toName.split(' ')[0]}
                      </td>
                      <td className="mono">{e.compatibility}%</td>
                      <td className="muted" style={{ fontSize: 12.5 }}>
                        {e.dealbreakers[0] || e.differences[0] || e.strengths[0] || 'Aligned'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      <div className="card stack">
        <div>
          <h2 style={{ fontSize: 16, margin: 0 }}>
            Vacant-Spot Replacement &amp; Addition Recommendations
          </h2>
          <p className="muted" style={{ margin: 0 }}>
            Candidates are scored against every existing member (60% minimum pairwise edge, 40%
            average edge).
          </p>
        </div>

        <div className="grid-2">
          {recommendations.map((rec) => (
            <div key={rec.userId} className="card-subtle stack" style={{ gap: 8 }}>
              <div className="row-between">
                <div>
                  <strong>{rec.fullName}</strong>
                  <div className="muted" style={{ fontSize: 12 }}>
                    {rec.occupation} · ₹{rec.monthlyBudget.toLocaleString('en-IN')}/mo
                  </div>
                </div>
                <span className="badge mono">Group Fit: {rec.compositeScore}%</span>
              </div>
              <div className="row" style={{ fontSize: 12.5 }}>
                <span className="badge">Min edge: {rec.minEdgeWithGroup}%</span>
                <span className="badge">New group avg: {rec.resultingGroupAverage}%</span>
              </div>
              <div className="row">
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => toggleMember(rec.userId)}
                >
                  Add {rec.fullName.split(' ')[0]} to Group Graph
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
