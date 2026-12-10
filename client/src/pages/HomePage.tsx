import { Link } from 'react-router-dom';
import { Users, Building2, Network, Sparkles, Wallet, CheckSquare, ShieldCheck, Lock } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function HomePage() {
  const { user } = useAuth();

  const modules = [
    {
      to: '/discover',
      icon: <Users size={18} />,
      title: 'Roommate Discovery & Mutual Matching',
      desc: 'Explore lifestyle-aligned roommates with explainable compatibility breakdowns and mutual-consent messaging.'
    },
    {
      to: '/properties',
      icon: <Building2 size={18} />,
      title: 'Location Intelligence & Virtual Tours',
      desc: 'Compare PGs, hostels, shared apartments, and co-living spaces with commute metrics and 360° floor plans.'
    },
    {
      to: '/groups',
      icon: <Network size={18} />,
      title: 'Multi-Person Group Compatibility',
      desc: 'Graph-based pairwise scoring for 3–4+ person homes that detects weak edges and recommends replacements.'
    },
    {
      to: '/assistant',
      icon: <Sparkles size={18} />,
      title: 'AI Accommodation Assistant',
      desc: 'Describe your city, commute, budget, and habits in plain language to receive ranked home + roommate plans.'
    },
    {
      to: '/living/expenses',
      icon: <Wallet size={18} />,
      title: 'Shared Expense Management',
      desc: 'Split rent, utilities, and groceries equally or custom, track balances, and simplify settlements.'
    },
    {
      to: '/living/chores',
      icon: <CheckSquare size={18} />,
      title: 'Household Responsibilities',
      desc: 'Fair daily and weekly task schedules with one-click rotation and roommate swap support.'
    },
    {
      to: '/reviews',
      icon: <ShieldCheck size={18} />,
      title: 'Verified Roommate Reviews',
      desc: 'Structured 8-category stay reviews with rebuttal responses, appeals, and private moderated reporting.'
    },
    {
      to: '/security',
      icon: <Lock size={18} />,
      title: 'Privacy, Consent & Security',
      desc: 'Manage data visibility, review security audit logs, export your lifestyle data, or erase your account.'
    }
  ];

  return (
    <div className="stack" style={{ gap: 22 }}>
      <section className="card">
        <div className="row-between">
          <div style={{ maxWidth: 680 }}>
            <span className="badge" style={{ marginBottom: 10 }}>
              People-Centric Co-Living Platform
            </span>
            <h1 className="page-title" style={{ fontSize: 26, marginBottom: 8 }}>
              Find the right place. Find the right people. Live better together.
            </h1>
            <p className="page-desc">
              Hearth &amp; Co pairs intelligent roommate lifestyle matching and graph-based group
              compatibility with location-aware accommodation discovery and post-move-in shared
              living management.
            </p>
          </div>
          <div className="row">
            <Link to="/demo" className="btn btn-primary">
              Launch Interactive Demo
            </Link>
            <Link to="/assistant" className="btn">
              Try AI Assistant
            </Link>
            {!user && (
              <Link to="/auth" className="btn">
                Sign in / Demo Account
              </Link>
            )}
          </div>
        </div>
      </section>

      <section className="grid-4">
        <div className="card">
          <div className="muted">Compatibility Factors</div>
          <div className="mono" style={{ fontSize: 22, fontWeight: 600, marginTop: 4 }}>
            7 Weighted
          </div>
          <div className="muted" style={{ fontSize: 12 }}>
            Sleep, cleanliness, guests, noise, budget, privacy, food
          </div>
        </div>
        <div className="card">
          <div className="muted">Group Matching</div>
          <div className="mono" style={{ fontSize: 22, fontWeight: 600, marginTop: 4 }}>
            Graph Min-Edge
          </div>
          <div className="muted" style={{ fontSize: 12 }}>
            Prevents hidden pairwise conflicts in 3–4+ groups
          </div>
        </div>
        <div className="card">
          <div className="muted">Trust &amp; Moderation</div>
          <div className="mono" style={{ fontSize: 22, fontWeight: 600, marginTop: 4 }}>
            Mutual Consent
          </div>
          <div className="muted" style={{ fontSize: 12 }}>
            Private chat locked until mutual acceptance
          </div>
        </div>
        <div className="card">
          <div className="muted">Security Architecture</div>
          <div className="mono" style={{ fontSize: 22, fontWeight: 600, marginTop: 4 }}>
            Hardened API
          </div>
          <div className="muted" style={{ fontSize: 12 }}>
            HttpOnly sessions, scrypt, CSRF, Zod, rate limiting
          </div>
        </div>
      </section>

      <section>
        <h2 style={{ fontSize: 16, fontWeight: 600, marginBottom: 12 }}>Platform Modules</h2>
        <div className="grid-2">
          {modules.map((m) => (
            <Link key={m.to} to={m.to} className="card" style={{ display: 'block', color: 'inherit' }}>
              <div className="row" style={{ marginBottom: 6 }}>
                <span style={{ color: 'var(--accent)' }}>{m.icon}</span>
                <strong style={{ fontSize: 14.5 }}>{m.title}</strong>
              </div>
              <p className="muted" style={{ margin: 0 }}>
                {m.desc}
              </p>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
