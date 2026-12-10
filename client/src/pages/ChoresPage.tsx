import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { RefreshCw } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';

interface ChoreItem {
  id: string;
  title: string;
  dayOfWeek: string;
  frequency: string;
  assignedTo: string;
  completed: boolean;
  rotationOrder: string[];
}

const MEMBERS = ['Aarav Mehta', 'Ananya Rao', 'Rohan Kapoor'];

export function ChoresPage() {
  const { user } = useAuth();
  const [chores, setChores] = useState<ChoreItem[]>([]);
  const [title, setTitle] = useState('');
  const [dayOfWeek, setDayOfWeek] = useState('Friday');
  const [frequency, setFrequency] = useState<'daily' | 'weekly' | 'monthly'>('weekly');
  const [assignedTo, setAssignedTo] = useState('Aarav Mehta');
  const [message, setMessage] = useState('');

  const loadChores = useCallback(async () => {
    if (!user) return;
    const res = await apiRequest<{ chores: ChoreItem[] }>('/api/chores');
    setChores(res.chores);
  }, [user]);

  useEffect(() => {
    void loadChores();
  }, [loadChores]);

  if (!user) {
    return (
      <div className="card stack">
        <h1 className="page-title">Household Responsibility Management</h1>
        <p className="muted" style={{ margin: 0 }}>
          Household chore schedules are private to signed-in residents. Please sign in to view or
          rotate tasks.
        </p>
        <div>
          <Link to="/auth" className="btn btn-primary">
            Sign in
          </Link>
        </div>
      </div>
    );
  }

  const toggleComplete = async (id: string) => {
    try {
      await apiRequest(`/api/chores/${id}/toggle`, { method: 'PATCH' });
      await loadChores();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Sign in to update chores.');
    }
  };

  const rotateAll = async () => {
    try {
      await apiRequest('/api/chores/rotate-all', { method: 'POST' });
      setMessage('All responsibilities rotated fairly to the next roommate in sequence.');
      await loadChores();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Sign in to rotate schedule.');
    }
  };

  const swapAssignee = async (id: string, swapWith: string) => {
    try {
      await apiRequest(`/api/chores/${id}/swap`, {
        method: 'PATCH',
        body: JSON.stringify({ swapWith })
      });
      await loadChores();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Sign in to swap chores.');
    }
  };

  const createChore = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/chores', {
        method: 'POST',
        body: JSON.stringify({
          title,
          dayOfWeek,
          frequency,
          assignedTo,
          rotationOrder: MEMBERS
        })
      });
      setTitle('');
      setMessage('Responsibility added to shared calendar.');
      await loadChores();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Sign in to add chores.');
    }
  };

  return (
    <div className="stack" style={{ gap: 20 }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Household Responsibility Management</h1>
          <p className="page-desc">
            Share cleaning, cooking, garbage disposal, and supply runs fairly with automatic
            schedule rotation and roommate swap support.
          </p>
        </div>
        <button type="button" className="btn btn-primary" disabled={!user} onClick={() => void rotateAll()}>
          <RefreshCw size={14} /> Rotate Weekly Schedule
        </button>
      </div>

      {message && <div className="card-subtle">{message}</div>}

      <div className="card table-wrap">
        <table>
          <thead>
            <tr>
              <th>Day</th>
              <th>Responsibility</th>
              <th>Frequency</th>
              <th>Assigned Roommate</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {chores.map((ch) => (
              <tr key={ch.id}>
                <td>{ch.dayOfWeek}</td>
                <td>
                  <strong>{ch.title}</strong>
                </td>
                <td>{ch.frequency}</td>
                <td>{ch.assignedTo}</td>
                <td>
                  <span className={`badge ${ch.completed ? 'badge-ok' : 'badge-warn'}`}>
                    {ch.completed ? 'Completed' : 'Pending'}
                  </span>
                </td>
                <td>
                  <div className="row">
                    <button
                      type="button"
                      className="btn btn-sm"
                      disabled={!user}
                      onClick={() => void toggleComplete(ch.id)}
                    >
                      {ch.completed ? 'Undo' : 'Mark Done'}
                    </button>
                    <select
                      aria-label={`Swap ${ch.title}`}
                      disabled={!user}
                      value={ch.assignedTo}
                      onChange={(e) => void swapAssignee(ch.id, e.target.value)}
                      style={{ width: 150, padding: '4px 8px', fontSize: 12.5 }}
                    >
                      {MEMBERS.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="card stack">
        <h2 style={{ fontSize: 16, margin: 0 }}>Add Household Task</h2>
        <form onSubmit={createChore} className="grid-4" style={{ alignItems: 'end' }}>
          <div className="field">
            <label htmlFor="chore-title">Responsibility</label>
            <input
              id="chore-title"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Living room sweeping"
            />
          </div>
          <div className="field">
            <label htmlFor="chore-day">Day</label>
            <select id="chore-day" value={dayOfWeek} onChange={(e) => setDayOfWeek(e.target.value)}>
              {['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map(
                (d) => (
                  <option key={d}>{d}</option>
                )
              )}
            </select>
          </div>
          <div className="field">
            <label htmlFor="chore-freq">Frequency</label>
            <select
              id="chore-freq"
              value={frequency}
              onChange={(e) => setFrequency(e.target.value as 'daily' | 'weekly' | 'monthly')}
            >
              <option value="daily">Daily</option>
              <option value="weekly">Weekly</option>
              <option value="monthly">Monthly</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="chore-assignee">Initial Assignee</label>
            <select
              id="chore-assignee"
              value={assignedTo}
              onChange={(e) => setAssignedTo(e.target.value)}
            >
              {MEMBERS.map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
          </div>
          <button type="submit" className="btn btn-primary" disabled={!user}>
            {user ? 'Add Task' : 'Sign in to Add'}
          </button>
        </form>
      </div>
    </div>
  );
}
