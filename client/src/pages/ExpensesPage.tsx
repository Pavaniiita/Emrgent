import React, { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';

interface ExpenseItem {
  id: string;
  title: string;
  category: string;
  total_amount: number;
  paid_by: string;
  split_type: string;
  splits: Array<{ member: string; amount: number }>;
  isRecurring: boolean;
  dueDate: string;
  settled: number;
}

interface ExpensesResponse {
  expenses: ExpenseItem[];
  summary: {
    balances: Array<{ member: string; paid: number; share: number; netBalance: number }>;
    settlements: Array<{ from: string; to: string; amount: number }>;
    categoryTotals: Record<string, number>;
    totalSpent: number;
  };
}

const DEFAULT_MEMBERS = ['Aarav Mehta', 'Ananya Rao', 'Rohan Kapoor'];

export function ExpensesPage() {
  const { user } = useAuth();
  const [data, setData] = useState<ExpensesResponse | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Groceries');
  const [totalAmount, setTotalAmount] = useState(1200);
  const [paidBy, setPaidBy] = useState('Aarav Mehta');
  const [splitType, setSplitType] = useState<'equal' | 'custom'>('equal');
  const [customAmounts, setCustomAmounts] = useState<Record<string, number>>({
    'Aarav Mehta': 400,
    'Ananya Rao': 400,
    'Rohan Kapoor': 400
  });
  const [isRecurring, setIsRecurring] = useState(false);
  const [dueDate, setDueDate] = useState('2026-01-25');
  const [message, setMessage] = useState('');

  const loadExpenses = useCallback(async () => {
    const res = await apiRequest<ExpensesResponse>('/api/expenses');
    setData(res);
  }, []);

  useEffect(() => {
    void loadExpenses();
  }, [loadExpenses]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage('');
    try {
      await apiRequest('/api/expenses', {
        method: 'POST',
        body: JSON.stringify({
          title,
          category,
          totalAmount: Number(totalAmount),
          paidBy,
          splitType,
          members: DEFAULT_MEMBERS,
          customSplits:
            splitType === 'custom'
              ? DEFAULT_MEMBERS.map((m) => ({ member: m, amount: Number(customAmounts[m] || 0) }))
              : undefined,
          isRecurring,
          dueDate
        })
      });
      setTitle('');
      setMessage('Shared expense recorded.');
      await loadExpenses();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Sign in to add expenses.');
    }
  };

  const toggleSettle = async (id: string) => {
    try {
      await apiRequest(`/api/expenses/${id}/settle`, { method: 'PATCH' });
      await loadExpenses();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Sign in to update settlement status.');
    }
  };

  return (
    <div className="stack" style={{ gap: 20 }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Shared Expense Management</h1>
          <p className="page-desc">
            Record rent, utilities, Wi-Fi, and groceries with equal or custom splits, automated
            balance calculations, and simplified settlements.
          </p>
        </div>
      </div>

      {message && <div className="card-subtle">{message}</div>}

      {data && (
        <div className="grid-3">
          <div className="card">
            <div className="muted">Total Monthly Shared Spend</div>
            <div className="mono" style={{ fontSize: 22, fontWeight: 600, marginTop: 4 }}>
              ₹{data.summary.totalSpent.toLocaleString('en-IN')}
            </div>
            <div className="muted" style={{ fontSize: 12 }}>
              Across {data.expenses.length} recorded bills
            </div>
          </div>

          <div className="card stack" style={{ gap: 6 }}>
            <strong style={{ fontSize: 13.5 }}>Individual Net Balances</strong>
            {data.summary.balances.map((b) => (
              <div key={b.member} className="row-between" style={{ fontSize: 13 }}>
                <span>{b.member}</span>
                <span
                  className={`mono badge ${
                    b.netBalance > 0 ? 'badge-ok' : b.netBalance < 0 ? 'badge-warn' : ''
                  }`}
                >
                  {b.netBalance >= 0 ? '+' : ''}₹{b.netBalance.toLocaleString('en-IN')}
                </span>
              </div>
            ))}
          </div>

          <div className="card stack" style={{ gap: 6 }}>
            <strong style={{ fontSize: 13.5 }}>Recommended Settlements</strong>
            {data.summary.settlements.length === 0 ? (
              <div className="muted">All balances settled.</div>
            ) : (
              data.summary.settlements.map((s, idx) => (
                <div key={idx} style={{ fontSize: 13 }}>
                  <strong>{s.from.split(' ')[0]}</strong> pays{' '}
                  <strong>{s.to.split(' ')[0]}</strong>{' '}
                  <span className="mono">₹{s.amount.toLocaleString('en-IN')}</span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      <div className="grid-2">
        <div className="card stack">
          <h2 style={{ fontSize: 16, margin: 0 }}>Add Shared Expense</h2>
          <form onSubmit={handleAdd} className="stack">
            <div className="field">
              <label htmlFor="exp-title">Description</label>
              <input
                id="exp-title"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Cooking gas cylinder refill"
              />
            </div>
            <div className="grid-2">
              <div className="field">
                <label htmlFor="exp-cat">Category</label>
                <select id="exp-cat" value={category} onChange={(e) => setCategory(e.target.value)}>
                  <option>Rent</option>
                  <option>Electricity &amp; Water</option>
                  <option>Wi-Fi</option>
                  <option>Groceries</option>
                  <option>Cooking Gas</option>
                  <option>Household Supplies</option>
                  <option>Maintenance</option>
                  <option>Security Deposit</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor="exp-amt">Total Amount (₹)</label>
                <input
                  id="exp-amt"
                  type="number"
                  min={1}
                  required
                  value={totalAmount}
                  onChange={(e) => setTotalAmount(Number(e.target.value))}
                />
              </div>
            </div>

            <div className="grid-2">
              <div className="field">
                <label htmlFor="exp-paid">Paid By</label>
                <select id="exp-paid" value={paidBy} onChange={(e) => setPaidBy(e.target.value)}>
                  {DEFAULT_MEMBERS.map((m) => (
                    <option key={m}>{m}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="exp-split">Split Mode</label>
                <select
                  id="exp-split"
                  value={splitType}
                  onChange={(e) => setSplitType(e.target.value as 'equal' | 'custom')}
                >
                  <option value="equal">Equal Split</option>
                  <option value="custom">Custom Amounts</option>
                </select>
              </div>
            </div>

            {splitType === 'custom' && (
              <div className="card-subtle stack" style={{ gap: 8 }}>
                <div style={{ fontSize: 12.5, fontWeight: 600 }}>Custom Shares (₹)</div>
                {DEFAULT_MEMBERS.map((m) => (
                  <div key={m} className="row-between">
                    <span style={{ fontSize: 13 }}>{m}</span>
                    <input
                      type="number"
                      style={{ width: 120 }}
                      value={customAmounts[m] || 0}
                      onChange={(e) =>
                        setCustomAmounts({ ...customAmounts, [m]: Number(e.target.value) })
                      }
                    />
                  </div>
                ))}
              </div>
            )}

            <div className="grid-2">
              <div className="field">
                <label htmlFor="exp-due">Due / Billing Date</label>
                <input
                  id="exp-due"
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                />
              </div>
              <label className="row" style={{ fontSize: 13, marginTop: 18 }}>
                <input
                  type="checkbox"
                  style={{ width: 'auto' }}
                  checked={isRecurring}
                  onChange={(e) => setIsRecurring(e.target.checked)}
                />
                Recurring monthly bill reminder
              </label>
            </div>

            <button type="submit" className="btn btn-primary" disabled={!user}>
              {user ? 'Record Expense' : 'Sign in to Record Expenses'}
            </button>
          </form>
        </div>

        <div className="card stack">
          <h2 style={{ fontSize: 16, margin: 0 }}>Monthly Category Breakdown</h2>
          {data &&
            Object.entries(data.summary.categoryTotals).map(([cat, amt]) => {
              const pct = Math.round((amt / Math.max(data.summary.totalSpent, 1)) * 100);
              return (
                <div key={cat}>
                  <div className="row-between" style={{ fontSize: 13, marginBottom: 4 }}>
                    <span>{cat}</span>
                    <span className="mono">
                      ₹{amt.toLocaleString('en-IN')} ({pct}%)
                    </span>
                  </div>
                  <div className="meter-track">
                    <div className="meter-fill" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
        </div>
      </div>

      {data && (
        <div className="card table-wrap">
          <h2 style={{ fontSize: 16, marginBottom: 10 }}>Expense Ledger &amp; History</h2>
          <table>
            <thead>
              <tr>
                <th>Item</th>
                <th>Category</th>
                <th>Paid By</th>
                <th>Total</th>
                <th>Due</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {data.expenses.map((exp) => (
                <tr key={exp.id}>
                  <td>
                    <strong>{exp.title}</strong>
                    {exp.isRecurring && (
                      <span className="badge" style={{ marginLeft: 6 }}>
                        Recurring
                      </span>
                    )}
                  </td>
                  <td>{exp.category}</td>
                  <td>{exp.paid_by}</td>
                  <td className="mono">₹{exp.total_amount.toLocaleString('en-IN')}</td>
                  <td className="mono">{exp.dueDate}</td>
                  <td>
                    <span className={`badge ${exp.settled ? 'badge-ok' : 'badge-warn'}`}>
                      {exp.settled ? 'Settled' : 'Open'}
                    </span>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="btn btn-sm"
                      disabled={!user}
                      onClick={() => void toggleSettle(exp.id)}
                    >
                      {exp.settled ? 'Reopen' : 'Mark Settled'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
