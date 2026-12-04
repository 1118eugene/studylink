import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../lib/apiClient';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setMessage('');
    setError('');

    try {
      const response = await apiFetch('/api/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || 'Unable to send a reset link.');
      setMessage(data.message || 'If an active password-based account matches that email, a reset link will be sent.');
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Unable to request a password reset.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="auth-page">
      <div className="auth-container">
        <div className="auth-card">
          <h1>Forgot your password?</h1>
          <p className="auth-subtitle">
            Enter your account email and we will send a one-time reset link if it matches an active password account.
          </p>
          <form onSubmit={submit} className="auth-form">
            <div className="form-group">
              <label htmlFor="recovery-email">Email</label>
              <input
                id="recovery-email"
                className="form-input"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                maxLength={254}
                required
              />
            </div>
            {message ? <p role="status">{message}</p> : null}
            {error ? <p className="auth-error" role="alert">{error}</p> : null}
            <button type="submit" className="button button-primary auth-button" disabled={busy}>
              {busy ? 'Sending...' : 'Send reset link'}
            </button>
          </form>
          <p className="auth-footer">
            <Link to="/login" className="auth-link">Back to sign in</Link>
          </p>
        </div>
      </div>
    </section>
  );
}
