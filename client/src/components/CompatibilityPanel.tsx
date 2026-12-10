import type { CompatibilityReport } from '../types';

export function CompatibilityPanel({ report }: { report: CompatibilityReport }) {
  return (
    <div className="stack" style={{ gap: 10 }}>
      <div className="row-between">
        <span style={{ fontWeight: 600, fontSize: 13.5 }}>Lifestyle Compatibility Breakdown</span>
        <span className="badge mono">{report.overallCompatibility}% overall</span>
      </div>

      <div className="stack" style={{ gap: 8 }}>
        {report.factors.map((f) => {
          const fillClass = f.score < 55 ? 'alert' : f.score < 75 ? 'warn' : '';
          return (
            <div key={f.key}>
              <div className="row-between" style={{ fontSize: 12.5, marginBottom: 3 }}>
                <span>
                  {f.label}{' '}
                  <span className="muted" style={{ fontSize: 11.5 }}>
                    (weight {f.weight}/5)
                  </span>
                </span>
                <span className="mono">{f.score}%</span>
              </div>
              <div className="meter-track">
                <div className={`meter-fill ${fillClass}`} style={{ width: `${f.score}%` }} />
              </div>
            </div>
          );
        })}
      </div>

      {report.dealbreakers.length > 0 && (
        <div className="card-subtle" style={{ borderColor: '#d9c5c3', background: 'var(--status-alert-bg)' }}>
          <div style={{ fontWeight: 600, fontSize: 12.5, color: 'var(--status-alert)' }}>
            Potential Dealbreaker Alert
          </div>
          <ul style={{ margin: '4px 0 0 18px', padding: 0, fontSize: 12.5 }}>
            {report.dealbreakers.map((d) => (
              <li key={d}>{d}</li>
            ))}
          </ul>
        </div>
      )}

      {report.strengths.length > 0 && (
        <div style={{ fontSize: 12.5 }}>
          <div style={{ fontWeight: 600, color: 'var(--status-ok)', marginBottom: 3 }}>
            Common Preferences
          </div>
          <ul style={{ margin: '0 0 0 18px', padding: 0, color: 'var(--text-secondary)' }}>
            {report.strengths.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </div>
      )}

      {report.differences.length > 0 && (
        <div style={{ fontSize: 12.5 }}>
          <div style={{ fontWeight: 600, color: 'var(--status-warn)', marginBottom: 3 }}>
            Areas to Align On
          </div>
          <ul style={{ margin: '0 0 0 18px', padding: 0, color: 'var(--text-secondary)' }}>
            {report.differences.map((d) => (
              <li key={d}>{d}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
