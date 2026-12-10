import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, CheckCircle2, RotateCcw, CalendarClock, X } from 'lucide-react';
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
  const [activeTab, setActiveTab] = useState<'open' | 'settled' | 'analytics' | 'recurring'>('open');
  const [showAddModal, setShowAddModal] = useState(false);

  // Add form state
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
    if (!user) return;
    const res = await apiRequest<ExpensesResponse>('/api/expenses');
    setData(res);
  }, [user]);

  useEffect(() => {
    void loadExpenses();
  }, [loadExpenses]);

  if (!user) {
    return (
      <div className="card stack">
        <h1 className="page-title">Shared Expense Management</h1>
        <p className="muted" style={{ margin: 0 }}>
          Household financial records and balances are protected. Please sign in to view or manage
          shared expenses.
        </p>
        <div>
          <Link to="/auth" className="btn btn-primary">
            Sign in
          </Link>
        </div>
      </div>
    );
  }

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
      setShowAddModal(false);
      setActiveTab('open');
      setMessage('Shared expense added and balances updated.');
      await loadExpenses();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Sign in to add expenses.');
    }
  };

  const toggleSettle = async (exp: ExpenseItem) => {
    try {
      await apiRequest(`/api/expenses/${exp.id}/settle`, { method: 'PATCH' });
      setMessage(
        exp.settled
          ? `"${exp.title}" moved back to Open Bills.`
          : `"${exp.title}" marked as settled and moved to Settled History.`
      );
      await loadExpenses();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Sign in to update settlement status.');
    }
  };

  const settleAllOpen = async () => {
    if (!window.confirm('Mark all open household bills as settled?')) return;
    try {
      await apiRequest('/api/expenses/settle-all', { method: 'POST' });
      setMessage('All open bills have been marked settled.');
      await loadExpenses();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Sign in to settle balances.');
    }
  };

  const openBills = data?.expenses.filter((e) => !e.settled) || [];
  const settledBills = data?.expenses.filter((e) => Boolean(e.settled)) || [];
  const recurringBills = data?.expenses.filter((e) => e.isRecurring) || [];

  const customSum = DEFAULT_MEMBERS.reduce((s, m) => s + Number(customAmounts[m] || 0), 0);
  const customDiff = Number(totalAmount) - customSum;

  return (
    <div className="stack" style={{ gap: 20 }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Shared Expense Management</h1>
          <p className="page-desc">
            Track shared rent, utilities, and groceries, see who owes whom at a glance, and move
            paid bills out of your active balance.
          </p>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          disabled={!user}
          onClick={() => setShowAddModal(true)}
        >
          <Plus size={15} /> {user ? 'Add Expense' : 'Sign in to Add Expense'}
        </button>
      </div>

      {message && <div className="card-subtle">{message}</div>}

      {/* Clean 2-Card Overview */}
      {data && (
        <div className="grid-2">
          <div className="card stack" style={{ gap: 12 }}>
            <div className="row-between">
              <div>
                <div className="muted">Total Household Spend</div>
                <div className="mono" style={{ fontSize: 24, fontWeight: 600 }}>
                  ₹{data.summary.totalSpent.toLocaleString('en-IN')}
                </div>
              </div>
              <div className="row">
                <span className="badge badge-warn">{openBills.length} open</span>
                <span className="badge badge-ok">{settledBills.length} settled</span>
              </div>
            </div>

            <hr className="divider" style={{ margin: '2px 0' }} />

            <div className="stack" style={{ gap: 6 }}>
              <strong style={{ fontSize: 13 }}>Roommate Net Positions</strong>
              {data.summary.balances.length === 0 ? (
                <div className="muted" style={{ fontSize: 13 }}>
                  All balances are currently settled.
                </div>
              ) : (
                data.summary.balances.map((b) => (
                  <div key={b.member} className="row-between" style={{ fontSize: 13.5 }}>
                    <span>{b.member}</span>
                    {b.netBalance > 0 ? (
                      <span className="badge badge-ok mono">
                        gets back ₹{b.netBalance.toLocaleString('en-IN')}
                      </span>
                    ) : b.netBalance < 0 ? (
                      <span className="badge badge-warn mono">
                        owes ₹{Math.abs(b.netBalance).toLocaleString('en-IN')}
                      </span>
                    ) : (
                      <span className="badge mono">even (₹0)</span>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="card stack" style={{ gap: 12 }}>
            <div className="row-between">
              <div>
                <strong style={{ fontSize: 15 }}>Who Pays Whom (Settle Up)</strong>
                <div className="muted" style={{ fontSize: 12.5 }}>
                  Simplified transfers across all open bills
                </div>
              </div>
              {openBills.length > 0 && (
                <button
                  type="button"
                  className="btn btn-sm"
                  disabled={!user}
                  onClick={() => void settleAllOpen()}
                >
                  <CheckCircle2 size={13} /> Settle All
                </button>
              )}
            </div>

            {data.summary.settlements.length === 0 ? (
              <div className="card-subtle" style={{ fontSize: 13 }}>
                All roommates are settled up. No transfers pending.
              </div>
            ) : (
              <div className="stack" style={{ gap: 8 }}>
                {data.summary.settlements.map((s, idx) => (
                  <div key={idx} className="card-subtle row-between" style={{ padding: '10px 12px' }}>
                    <span style={{ fontSize: 13.5 }}>
                      <strong>{s.from}</strong> → <strong>{s.to}</strong>
                    </span>
                    <span className="mono" style={{ fontWeight: 600 }}>
                      ₹{s.amount.toLocaleString('en-IN')}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Navigation Tabs to keep screen calm & focused */}
      <div className="row">
        <button
          type="button"
          className={`btn btn-sm ${activeTab === 'open' ? 'btn-primary' : ''}`}
          onClick={() => setActiveTab('open')}
        >
          Open Bills ({openBills.length})
        </button>
        <button
          type="button"
          className={`btn btn-sm ${activeTab === 'settled' ? 'btn-primary' : ''}`}
          onClick={() => setActiveTab('settled')}
        >
          Settled History ({settledBills.length})
        </button>
        <button
          type="button"
          className={`btn btn-sm ${activeTab === 'analytics' ? 'btn-primary' : ''}`}
          onClick={() => setActiveTab('analytics')}
        >
          Spending Breakdown
        </button>
        <button
          type="button"
          className={`btn btn-sm ${activeTab === 'recurring' ? 'btn-primary' : ''}`}
          onClick={() => setActiveTab('recurring')}
        >
          Recurring Reminders ({recurringBills.length})
        </button>
      </div>

      {/* Tab 1: Open Bills */}
      {activeTab === 'open' && (
        <div className="stack" style={{ gap: 10 }}>
          {openBills.length === 0 ? (
            <div className="card muted">No open bills right now. Everything is settled up!</div>
          ) : (
            openBills.map((exp) => (
              <div key={exp.id} className="card row-between">
                <div className="stack" style={{ gap: 4 }}>
                  <div className="row">
                    <strong style={{ fontSize: 15 }}>{exp.title}</strong>
                    <span className="badge">{exp.category}</span>
                    {exp.isRecurring && <span className="badge">Monthly</span>}
                  </div>
                  <div className="muted" style={{ fontSize: 13 }}>
                    Paid by <strong>{exp.paid_by}</strong> · Due {exp.dueDate} ·{' '}
                    {exp.splits.map((s) => `${s.member.split(' ')[0]}: ₹${s.amount}`).join(', ')}
                  </div>
                </div>

                <div className="row">
                  <div style={{ textAlign: 'right', marginRight: 6 }}>
                    <div className="mono" style={{ fontSize: 17, fontWeight: 600 }}>
                      ₹{exp.total_amount.toLocaleString('en-IN')}
                    </div>
                    <div className="muted" style={{ fontSize: 11.5 }}>
                      {exp.split_type === 'equal' ? 'Equal split' : 'Custom split'}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-sm"
                    title="Mark this bill as paid up and move it to Settled History"
                    disabled={!user}
                    onClick={() => void toggleSettle(exp)}
                  >
                    <CheckCircle2 size={14} /> Mark Paid
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Tab 2: Settled History */}
      {activeTab === 'settled' && (
        <div className="stack" style={{ gap: 10 }}>
          {settledBills.length === 0 ? (
            <div className="card muted">
              No settled bills yet. Once roommates pay a bill, mark it paid to archive it here.
            </div>
          ) : (
            settledBills.map((exp) => (
              <div key={exp.id} className="card row-between" style={{ opacity: 0.9 }}>
                <div className="stack" style={{ gap: 3 }}>
                  <div className="row">
                    <strong>{exp.title}</strong>
                    <span className="badge badge-ok">Settled</span>
                    <span className="badge">{exp.category}</span>
                  </div>
                  <div className="muted" style={{ fontSize: 12.5 }}>
                    Paid by {exp.paid_by} · ₹{exp.total_amount.toLocaleString('en-IN')} · Due{' '}
                    {exp.dueDate}
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-sm"
                  disabled={!user}
                  onClick={() => void toggleSettle(exp)}
                >
                  <RotateCcw size={13} /> Reopen
                </button>
              </div>
            ))
          )}
        </div>
      )}

      {/* Tab 3: Spending Breakdown */}
      {activeTab === 'analytics' && data && (
        <div className="grid-2">
          <div className="card stack">
            <h2 style={{ fontSize: 16, margin: 0 }}>Monthly Spend by Category</h2>
            {Object.entries(data.summary.categoryTotals).map(([cat, amt]) => {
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

          <div className="card stack">
            <h2 style={{ fontSize: 16, margin: 0 }}>Open Paid vs. Share Summary</h2>
            {data.summary.balances.length === 0 ? (
              <p className="muted">No open balances to break down.</p>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Roommate</th>
                      <th>Paid</th>
                      <th>Share</th>
                      <th>Net</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.summary.balances.map((b) => (
                      <tr key={b.member}>
                        <td>{b.member}</td>
                        <td className="mono">₹{b.paid.toLocaleString('en-IN')}</td>
                        <td className="mono">₹{b.share.toLocaleString('en-IN')}</td>
                        <td className="mono">
                          {b.netBalance >= 0 ? '+' : ''}₹{b.netBalance.toLocaleString('en-IN')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 4: Recurring Reminders */}
      {activeTab === 'recurring' && (
        <div className="card stack">
          <h2 style={{ fontSize: 16, margin: 0 }}>
            <CalendarClock size={15} style={{ verticalAlign: 'middle' }} /> Recurring Monthly Bills
          </h2>
          {recurringBills.length === 0 ? (
            <p className="muted">No recurring bills configured.</p>
          ) : (
            recurringBills.map((exp) => (
              <div key={exp.id} className="card-subtle row-between">
                <div>
                  <strong>{exp.title}</strong>
                  <div className="muted" style={{ fontSize: 12.5 }}>
                    {exp.category} · Due on {exp.dueDate} · Paid by {exp.paid_by}
                  </div>
                </div>
                <span className="mono" style={{ fontWeight: 600 }}>
                  ₹{exp.total_amount.toLocaleString('en-IN')}/mo
                </span>
              </div>
            ))
          )}
        </div>
      )}

      {/* Clean Modal for Adding Expense */}
      {showAddModal && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Add shared expense">
          <div className="modal-panel stack" style={{ maxWidth: 540 }}>
            <div className="row-between">
              <h2 style={{ fontSize: 17, margin: 0 }}>Add Shared Expense</h2>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setShowAddModal(false)}
              >
                <X size={14} /> Close
              </button>
            </div>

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
                  <select
                    id="exp-cat"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                  >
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
                  <select
                    id="exp-paid"
                    value={paidBy}
                    onChange={(e) => setPaidBy(e.target.value)}
                  >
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
                    <option value="equal">
                      Equal (₹{Math.round(Number(totalAmount || 0) / DEFAULT_MEMBERS.length)}/person)
                    </option>
                    <option value="custom">Custom Amounts</option>
                  </select>
                </div>
              </div>

              {splitType === 'custom' && (
                <div className="card-subtle stack" style={{ gap: 8 }}>
                  <div className="row-between" style={{ fontSize: 12.5, fontWeight: 600 }}>
                    <span>Custom Shares (₹)</span>
                    <span className={`mono ${customDiff === 0 ? '' : 'badge badge-warn'}`}>
                      {customDiff === 0 ? 'Balanced' : `Remaining: ₹${customDiff}`}
                    </span>
                  </div>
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
                  Recurring monthly reminder
                </label>
              </div>

              <div className="row" style={{ justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  className="btn"
                  onClick={() => setShowAddModal(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Save Expense
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
