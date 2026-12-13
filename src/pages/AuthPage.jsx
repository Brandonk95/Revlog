import { useState } from 'react';
import Icon from '../components/Icon.jsx';
import { errorMessage } from '../lib/pb.js';
import PasswordInput from '../components/PasswordInput.jsx';
import { useAuth } from '../lib/store.jsx';

export default function AuthPage() {
  const { login, signup, requestPasswordReset } = useAuth();
  const [mode, setMode] = useState('login'); // login | signup | reset
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  async function submit(e) {
    e.preventDefault();
    setError('');
    setInfo('');
    if (mode === 'signup' && password.length < 8) return setError('Use at least 8 characters for the password.');
    setBusy(true);
    try {
      if (mode === 'login') await login(email, password);
      else if (mode === 'signup') await signup(name || email.split('@')[0], email, password);
      else {
        await requestPasswordReset(email);
        setInfo('If that account exists and the server can send email, a reset link is on its way.');
      }
    } catch (err) {
      setError(
        mode === 'login' && err.status === 400 ? 'Wrong email or password.' : errorMessage(err),
      );
    } finally {
      setBusy(false);
    }
  }

  const switchTo = (m) => {
    setMode(m);
    setError('');
    setInfo('');
  };

  return (
    <div className="auth">
      <div className="auth-card">
        <div className="brand" style={{ padding: 0 }}>
          <Icon name="logo" size={32} stroke="var(--accent)" />
          <span>Glovebox</span>
        </div>
        <p className="muted" style={{ margin: 0 }}>
          Maintenance and upgrade log for anything with an engine.
        </p>

        {mode !== 'reset' && (
          <div role="group" aria-label="Sign in or create account" className="segmented" style={{ '--n': 2 }}>
            <button type="button" aria-pressed={mode === 'login'} onClick={() => switchTo('login')}>
              Sign in
            </button>
            <button type="button" aria-pressed={mode === 'signup'} onClick={() => switchTo('signup')}>
              Create account
            </button>
          </div>
        )}
        {mode === 'reset' && <h1 style={{ fontSize: 22 }}>Reset password</h1>}

        <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {mode === 'signup' && (
            <label className="field">
              <span>Name</span>
              <input autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="What should we call you?" />
            </label>
          )}
          <label className="field">
            <span>Email</span>
            <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          {mode !== 'reset' && (
            <label className="field">
              <span>Password</span>
              <PasswordInput
                required
                minLength={mode === 'signup' ? 8 : undefined}
                autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
          )}
          {error && (
            <div className="form-error" role="alert">
              {error}
            </div>
          )}
          {info && (
            <div className="hint" role="status">
              {info}
            </div>
          )}
          <button type="submit" className="save-btn" disabled={busy}>
            {busy ? 'One moment…' : mode === 'login' ? 'Sign in' : mode === 'signup' ? 'Create account' : 'Send reset link'}
          </button>
        </form>

        <div style={{ display: 'flex', justifyContent: 'center', fontSize: 13 }}>
          {mode === 'reset' ? (
            <button type="button" className="link-btn" onClick={() => switchTo('login')}>
              Back to sign in
            </button>
          ) : (
            mode === 'login' && (
              <button type="button" className="link-btn" onClick={() => switchTo('reset')}>
                Forgot password?
              </button>
            )
          )}
        </div>
      </div>
    </div>
  );
}
