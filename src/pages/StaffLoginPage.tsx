import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, Lock } from 'lucide-react';
import { PatternBorder } from '../components/PatternBorder';
import { useApp } from '../context/AppContext';
import { staffGetMe, staffLogin } from '../services/dataClient';

export const StaffLoginPage: React.FC = () => {
  const navigate = useNavigate();
  const { mode, modeReady } = useApp();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!modeReady) return;
    staffGetMe(mode).then((session) => {
      if (session) navigate('/staff', { replace: true });
    });
  }, [mode, modeReady, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password) {
      setError('Enter both username and password.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await staffLogin(mode, username, password);
      navigate('/staff', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="staff-shell">
      <PatternBorder height={10} />
      <main
        className="container-narrow"
        style={{
          paddingTop: '36px',
          paddingBottom: '40px',
          minHeight: 'calc(100dvh - 10px)',
          display: 'flex',
          alignItems: 'center',
        }}
      >
        <section
          aria-labelledby="staff-login-heading"
          style={{
            width: '100%',
            background: 'var(--surface-card)',
            border: '1.5px solid var(--border-soft)',
            borderRadius: '18px',
            padding: '24px',
            boxShadow: 'var(--shadow-sm)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
            <Lock size={22} aria-hidden="true" color="#3B2417" />
            <h1
              id="staff-login-heading"
              style={{ margin: 0, fontFamily: 'Georgia, serif', fontSize: '1.5rem' }}
            >
              Jimma Science Cafe · Staff Sign In
            </h1>
          </div>
          <p style={{ margin: '0 0 18px', color: 'var(--text-muted)' }}>
            Restricted dashboard for kitchen, waiters, and cafe managers.
          </p>

          {error && (
            <div className="alert-box alert-error" role="alert" style={{ marginBottom: '14px' }}>
              <AlertCircle size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px' }} />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit}>
            <div className="field-group">
              <label htmlFor="staff-username" className="field-label">
                Username
              </label>
              <input
                id="staff-username"
                type="text"
                autoComplete="username"
                className="text-input"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="staff or manager"
              />
            </div>

            <div className="field-group">
              <label htmlFor="staff-password" className="field-label">
                Password
              </label>
              <input
                id="staff-password"
                type="password"
                autoComplete="current-password"
                className="text-input"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
              />
            </div>

            <button
              type="submit"
              className="btn btn-primary btn-full"
              disabled={submitting}
            >
              {submitting ? 'Signing in...' : 'Sign in to dashboard'}
            </button>
          </form>

          <div
            style={{
              marginTop: '18px',
              padding: '12px',
              background: 'var(--surface-warm)',
              borderRadius: '12px',
              fontSize: '0.875rem',
              color: 'var(--text-muted)',
            }}
          >
            <strong>Initial test accounts (replace before live service):</strong>
            <div style={{ marginTop: '4px' }}>
              Staff (waiter/kitchen): <code>staff</code> / <code>staff123</code>
            </div>
            <div>
              Manager (menu editing &amp; cancel): <code>manager</code> / <code>manager123</code>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
};
