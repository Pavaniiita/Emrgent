import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Download, Trash2, Lock } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';

interface AuditLog {
  id: string;
  action: string;
  detail: string;
  ip_address: string;
  created_at: string;
}

export function SecurityPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!user) return;
    void apiRequest<{ logs: AuditLog[] }>('/api/profile/audit-logs').then((res) => {
      setLogs(res.logs);
    });
  }, [user]);

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage('');
    try {
      await apiRequest('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword })
      });
      setCurrentPassword('');
      setNewPassword('');
      setMessage('Password changed. All previous session tokens have been invalidated.');
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Unable to change password');
    }
  };

  const handleExport = async () => {
    const data = await apiRequest<Record<string, unknown>>('/api/profile/export');
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'coliving-personal-data-export.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDeleteAccount = async () => {
    const confirmed = window.confirm(
      'Permanently delete your account, lifestyle profile, and all personal data? This cannot be undone.'
    );
    if (!confirmed) return;
    await apiRequest('/api/auth/account', { method: 'DELETE' });
    await logout().catch(() => undefined);
    navigate('/');
  };

  return (
    <div className="stack" style={{ gap: 20 }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Security &amp; Privacy</h1>
          <p className="page-desc">
            Update your password, view recent account activity, download your data, or delete your
            account.
          </p>
        </div>
      </div>

      <div className="card stack">
        <strong style={{ fontSize: 14 }}>How Your Account Stays Safe</strong>
        <div className="grid-3" style={{ fontSize: 13 }}>
          <div className="card-subtle">
            <strong>Protected Sign-In</strong>
            <p className="muted" style={{ margin: '4px 0 0' }}>
              Passwords are encrypted, and duplicate names or email tricks are blocked.
            </p>
          </div>
          <div className="card-subtle">
            <strong>Attack Protection</strong>
            <p className="muted" style={{ margin: '4px 0 0' }}>
              Repeated wrong passwords lock automatically, and personal bills stay private.
            </p>
          </div>
          <div className="card-subtle">
            <strong>Mutual Consent Only</strong>
            <p className="muted" style={{ margin: '4px 0 0' }}>
              Nobody can message you until both people accept the match.
            </p>
          </div>
        </div>
      </div>

      {!user ? (
        <div className="card stack">
          <p className="muted" style={{ margin: 0 }}>
            Sign in to change your password, see account activity, download your data, or delete
            your account.
          </p>
          <div>
            <Link to="/auth" className="btn btn-primary">
              Sign in
            </Link>
          </div>
        </div>
      ) : (
        <>
          {message && <div className="card-subtle">{message}</div>}

          <div className="grid-2">
            <div className="card stack">
              <h2 style={{ fontSize: 16, margin: 0 }}>
                <Lock size={15} style={{ verticalAlign: 'middle' }} /> Change Password
              </h2>
              <form onSubmit={handleChangePassword} className="stack">
                <div className="field">
                  <label htmlFor="cur-pw">Current Password</label>
                  <input
                    id="cur-pw"
                    type="password"
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="new-pw">
                    New Password (min 8 chars, upper, lower, number &amp; special char)
                  </label>
                  <input
                    id="new-pw"
                    type="password"
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                  />
                </div>
                <button type="submit" className="btn btn-primary">
                  Update Password
                </button>
              </form>
            </div>

            <div className="card stack">
              <h2 style={{ fontSize: 16, margin: 0 }}>Your Data</h2>
              <p className="muted" style={{ margin: 0 }}>
                Download a copy of your profile and preferences, or permanently delete your account.
              </p>
              <div className="row">
                <button type="button" className="btn" onClick={() => void handleExport()}>
                  <Download size={14} /> Download My Data
                </button>
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={() => void handleDeleteAccount()}
                >
                  <Trash2 size={14} /> Delete Account
                </button>
              </div>
            </div>
          </div>

          <div className="card table-wrap">
            <h2 style={{ fontSize: 16, marginBottom: 10 }}>Recent Account Activity</h2>
            <table>
              <thead>
                <tr>
                  <th>Timestamp</th>
                  <th>Event</th>
                  <th>Detail</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((l) => (
                  <tr key={l.id}>
                    <td className="mono" style={{ fontSize: 12 }}>
                      {l.created_at}
                    </td>
                    <td>
                      <span className="badge">{l.action}</span>
                    </td>
                    <td style={{ fontSize: 13 }}>{l.detail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
