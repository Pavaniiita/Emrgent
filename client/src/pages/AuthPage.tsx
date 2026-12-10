import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export function AuthPage() {
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('aarav.mehta@example.com');
  const [password, setPassword] = useState('CoLiving@2026!');
  const [fullName, setFullName] = useState('');
  const [city, setCity] = useState('Bengaluru');
  const [preferredLocality, setPreferredLocality] = useState('Whitefield');
  const [occupation, setOccupation] = useState('Software Intern');
  const [consentGiven, setConsentGiven] = useState(true);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login(email, password);
      } else {
        if (!consentGiven) {
          throw new Error('Explicit consent is required before storing lifestyle preferences.');
        }
        await register({
          email,
          password,
          fullName,
          city,
          preferredLocality,
          occupation,
          consentGiven: true
        });
      }
      navigate('/discover');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ maxWidth: 480, margin: '12px auto' }} className="stack">
      <div className="card stack">
        <div className="row-between">
          <h1 className="page-title" style={{ margin: 0 }}>
            {mode === 'login' ? 'Sign in to Hearth & Co' : 'Create a Verified Account'}
          </h1>
        </div>

        <div className="row" style={{ gap: 8 }}>
          <button
            type="button"
            className={`btn btn-sm ${mode === 'login' ? 'btn-primary' : ''}`}
            onClick={() => {
              setMode('login');
              setError('');
            }}
          >
            Sign In
          </button>
          <button
            type="button"
            className={`btn btn-sm ${mode === 'register' ? 'btn-primary' : ''}`}
            onClick={() => {
              setMode('register');
              setEmail('');
              setPassword('');
              setError('');
            }}
          >
            Register New Account
          </button>
        </div>

        <p className="muted" style={{ margin: 0 }}>
          {mode === 'login'
            ? 'Sign in to view matches, chat with roommates, and manage your shared home.'
            : 'Create an account to save your preferences and find compatible roommates.'}
        </p>

        {error && <div className="badge badge-alert" style={{ padding: '8px 10px' }}>{error}</div>}

        <form onSubmit={handleSubmit} className="stack">
          {mode === 'register' && (
            <>
              <div className="field">
                <label htmlFor="fullName">Full Name</label>
                <input
                  id="fullName"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Priya Sharma"
                />
              </div>
              <div className="grid-2">
                <div className="field">
                  <label htmlFor="city">City</label>
                  <input
                    id="city"
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="locality">Preferred Locality</label>
                  <input
                    id="locality"
                    value={preferredLocality}
                    onChange={(e) => setPreferredLocality(e.target.value)}
                  />
                </div>
              </div>
              <div className="field">
                <label htmlFor="occupation">Occupation / University</label>
                <input
                  id="occupation"
                  required
                  value={occupation}
                  onChange={(e) => setOccupation(e.target.value)}
                />
              </div>
            </>
          )}

          <div className="field">
            <label htmlFor="email">Email Address</label>
            <input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className="field">
            <label htmlFor="password">
              Password{' '}
              {mode === 'register' && '(min 8 chars, upper, lower, number & special char)'}
            </label>
            <input
              id="password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          {mode === 'register' && (
            <label className="row" style={{ alignItems: 'flex-start', fontSize: 12.5 }}>
              <input
                type="checkbox"
                style={{ width: 'auto', marginTop: 3 }}
                checked={consentGiven}
                onChange={(e) => setConsentGiven(e.target.checked)}
              />
              <span>
                I consent to the collection and use of my lifestyle preferences strictly for
                compatibility matching. I can export or permanently delete my data at any time.
              </span>
            </label>
          )}

          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting
              ? 'Please wait...'
              : mode === 'login'
                ? 'Sign in'
                : 'Create account'}
          </button>
        </form>
      </div>

      {mode === 'login' && (
        <div className="card-subtle stack" style={{ gap: 8 }}>
          <div style={{ fontWeight: 600, fontSize: 13 }}>Seeded Demo Accounts</div>
          <div className="muted" style={{ fontSize: 12.5 }}>
            Password for all demo residents: <code className="mono">CoLiving@2026!</code>
          </div>
          <div className="row">
            {[
              { label: 'Aarav (Bengaluru)', email: 'aarav.mehta@example.com' },
              { label: 'Ananya (Bengaluru)', email: 'ananya.rao@example.com' },
              { label: 'Diya (Hyderabad)', email: 'diya.nair@example.com' }
            ].map((demo) => (
              <button
                key={demo.email}
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  setEmail(demo.email);
                  setPassword('CoLiving@2026!');
                }}
              >
                {demo.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
