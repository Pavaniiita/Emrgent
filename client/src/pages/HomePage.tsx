import { Link } from 'react-router-dom';
import { Users, Building2, Network, Sparkles, Wallet, CheckSquare, ShieldCheck, Lock } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function HomePage() {
  const { user } = useAuth();

  const modules = [
    {
      to: '/discover',
      icon: <Users size={18} />,
      title: 'Roommate Matching',
      desc: 'Find roommates who match your sleep, cleanliness, and budget preferences.'
    },
    {
      to: '/properties',
      icon: <Building2 size={18} />,
      title: 'Properties & Virtual Tours',
      desc: 'Explore PGs, hostels, and flats with commute times and room floor plans.'
    },
    {
      to: '/groups',
      icon: <Network size={18} />,
      title: 'Group Compatibility',
      desc: 'Check how well 3 or 4 roommates get along before renting together.'
    },
    {
      to: '/assistant',
      icon: <Sparkles size={18} />,
      title: 'AI Assistant',
      desc: 'Describe what you need in plain words to get matched rooms and roommates.'
    },
    {
      to: '/living/expenses',
      icon: <Wallet size={18} />,
      title: 'Shared Expenses',
      desc: 'Split rent, bills, and groceries and see who owes whom at a glance.'
    },
    {
      to: '/living/chores',
      icon: <CheckSquare size={18} />,
      title: 'Household Chores',
      desc: 'Share daily and weekly tasks fairly with automatic schedule rotation.'
    },
    {
      to: '/reviews',
      icon: <ShieldCheck size={18} />,
      title: 'Verified Reviews',
      desc: 'Read honest living reviews from past roommates with fair appeal support.'
    },
    {
      to: '/security',
      icon: <Lock size={18} />,
      title: 'Privacy & Account',
      desc: 'Control who sees your profile, download your data, or delete your account.'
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
              Find a home and roommates who match your daily routine—then manage rent, chores, and
              reviews together in one place.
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
          <div className="muted">Lifestyle Match</div>
          <div className="mono" style={{ fontSize: 22, fontWeight: 600, marginTop: 4 }}>
            7 Factors
          </div>
          <div className="muted" style={{ fontSize: 12 }}>
            Sleep, cleanliness, guests, noise, budget, privacy, food
          </div>
        </div>
        <div className="card">
          <div className="muted">Group Check</div>
          <div className="mono" style={{ fontSize: 22, fontWeight: 600, marginTop: 4 }}>
            Every Pair
          </div>
          <div className="muted" style={{ fontSize: 12 }}>
            Spots clashes early in 3–4+ person homes
          </div>
        </div>
        <div className="card">
          <div className="muted">Safe Chat</div>
          <div className="mono" style={{ fontSize: 22, fontWeight: 600, marginTop: 4 }}>
            Mutual Only
          </div>
          <div className="muted" style={{ fontSize: 12 }}>
            Private chat opens only when both accept
          </div>
        </div>
        <div className="card">
          <div className="muted">Account Safety</div>
          <div className="mono" style={{ fontSize: 22, fontWeight: 600, marginTop: 4 }}>
            Protected
          </div>
          <div className="muted" style={{ fontSize: 12 }}>
            Encrypted passwords, verified profiles &amp; data control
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
