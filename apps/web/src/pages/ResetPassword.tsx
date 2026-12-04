import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../lib/apiClient';

function isStrongPassword(password: string) {
  return password.length >= 12
    && password.length <= 128
    && /[a-z]/.test(password)
    && /[A-Z]/.test(password)
    && /[0-9]/.test(password)
    && /[^A-Za-z0-9]/.test(password);
}

export default function ResetPassword() {
  const [token] = useState(() => new URLSearchParams(window.location.hash.slice(1)).get('token') || '');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [busy, setBusy] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState('');

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    if (!isStrongPassword(password)) {
      setError('Use 12–128 characters with uppercase and lowercase letters, a number, and a symbol.');
      return;
    }
    if (password !== confirmation) {
      setError('Passwords do not match.');
      return;
    }

    setBusy(true);
    try {
      const response = await apiFetch('/api/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ token, newPassword: password }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || 'Unable to reset your password.');
      setPassword('');
      setConfirmation('');
      setSuccess(true);
      window.history.replaceState({}, '', '/reset-password');
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Unable to reset your password.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="auth-page">
      <div className="auth-container">
        <div className="auth-card">
          <h1>Reset your password</h1>
          {success ? (
            <>
              <p role="status">Your password has been changed. Sign in with your new password.</p>
              <Link to="/login" className="button button-primary auth-button">Back to sign in</Link>
            </>
          ) : !token ? (
            <>
              <p className="auth-error" role="alert">This reset link is missing or invalid.</p>
              <Link to="/forgot-password" className="auth-link">Request a new link</Link>
            </>
          ) : (
            <form onSubmit={submit} className="auth-form">
              <div className="form-group">
                <label htmlFor="new-password">New password</label>
                <input
                  id="new-password"
                  className="form-input"
                  type={showPasswords ? 'text' : 'password'}
                  autoComplete="new-password"
                  minLength={12}
                  maxLength={128}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                />
              </div>
              <div className="form-group">
                <label htmlFor="confirm-password">Confirm new password</label>
                <input
                  id="confirm-password"
                  className="form-input"
                  type={showPasswords ? 'text' : 'password'}
                  autoComplete="new-password"
                  minLength={12}
                  maxLength={128}
                  value={confirmation}
                  onChange={(event) => setConfirmation(event.target.value)}
                  required
                />
              </div>
              <label className="form-help">
                <input
                  type="checkbox"
                  checked={showPasswords}
                  onChange={(event) => setShowPasswords(event.target.checked)}
                />
                {' '}Show passwords
              </label>
              {error ? <p className="auth-error" role="alert">{error}</p> : null}
              <button type="submit" className="button button-primary auth-button" disabled={busy}>
                {busy ? 'Updating...' : 'Reset password'}
              </button>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
