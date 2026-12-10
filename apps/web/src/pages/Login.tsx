import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { apiFetch } from '../lib/apiClient';
import { getStoredUser, setStoredAuth, type StoredUser } from '../lib/session';
import GoogleSignInButton from '../components/GoogleSignInButton';
type LoginProps = {
  onAuthSuccess: () => void;
  portal?: 'student' | 'admin';
};

function Login({ onAuthSuccess, portal = 'student' }: LoginProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [error, setError] = useState('');
  const [invalidFields, setInvalidFields] = useState<{ email?: boolean; password?: boolean }>({});
  const navigate = useNavigate();
  const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';

  useEffect(() => {
    const user = getStoredUser();
    if (user) {
      navigate(user.role === 'admin' ? '/admin/academic' : '/dashboard', { replace: true });
    }
  }, [navigate]);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError('');
    setInvalidFields({});

    try {
      const response = await apiFetch('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim(), password }),
      });

      if (!response.ok) {
        const data: { message?: string } | null = await response.json().catch(() => null);
        const message = data?.message
          || (response.status === 404
            ? 'The sign-in service was not found. Check the API URL configured for this website.'
            : `Sign-in failed (HTTP ${response.status}). Please try again.`);
        setError(message);
        if (response.status === 401) {
          setInvalidFields({ email: true, password: true });
        } else if (response.status === 400) {
          setInvalidFields({ email: !email.trim(), password: !password });
        }
        return;
      }

      const data = await response.json();
      if (portal === 'admin' && data.user?.role !== 'admin') {
        setError('This account does not have administrator access. Use student sign-in instead.');
        return;
      }
      if (portal === 'student' && data.user?.role === 'admin') {
        setError('Administrators must sign in through the administrator portal.');
        return;
      }

      setStoredAuth(data.user, data.token);
      onAuthSuccess();
      navigate(portal === 'admin' ? '/admin/academic' : '/dashboard');
    } catch (err) {
      setError('Unable to connect to the backend.');
    }
  };

  const handleGoogleCredential = async (credential: string) => {
    setError('');
    try {
      const response = await apiFetch('/api/auth/google', {
        method: 'POST',
        body: JSON.stringify({ credential, portal }),
      });
      const data: { message?: string; user?: StoredUser; token?: string } | null = await response.json().catch(() => null);
      if (!response.ok) {
        setError(data?.message
          || (response.status === 404
            ? 'The sign-in service was not found. Check the API URL configured for this website.'
            : `Google sign-in failed (HTTP ${response.status}). Please try again.`));
        return;
      }
      if (!data?.user || !data.token) {
        setError('The sign-in service returned incomplete account details. Please try again.');
        return;
      }

      if (portal === 'admin' && data.user?.role !== 'admin') {
        setError('This account does not have administrator access. Use student sign-in instead.');
        return;
      }
      if (portal === 'student' && data.user?.role === 'admin') {
        setError('Administrators must sign in through the administrator portal.');
        return;
      }

      setStoredAuth(data.user, data.token);
      onAuthSuccess();
      navigate(portal === 'admin' ? '/admin/academic' : '/dashboard');
    } catch {
      setError('Unable to connect to the backend.');
    }
  };

  return (
    <section className="auth-page">
      <div className="auth-container">
        <div className="auth-card">
          <p className="eyebrow">{portal === 'admin' ? 'Administrator portal' : 'Student workspace'}</p>
          <h1>{portal === 'admin' ? 'Administrator sign in' : 'Welcome back'}</h1>
          <p className="auth-subtitle">
            {portal === 'admin'
              ? 'Sign in with an administrator account to manage StudyLink.'
              : 'Sign in to continue to your StudyLink courses and study tools.'}
          </p>
          {portal === 'admin' ? (
            <p className="form-help">Google sign-in is available for existing administrator accounts using their verified account email.</p>
          ) : null}

          <form onSubmit={handleSubmit} className="auth-form">
            <div className="form-group">
              <label htmlFor="login-email">Email</label>
              <input
                id="login-email"
                type="email"
                autoComplete="username"
                placeholder="Enter your email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (invalidFields.email) {
                    setInvalidFields((current) => ({ ...current, email: false }));
                  }
                }}
                className={`form-input ${invalidFields.email ? 'input-invalid' : ''}`}
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="login-password">Password</label>
              <input
                id="login-password"
                type={passwordVisible ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (invalidFields.password) {
                    setInvalidFields((current) => ({ ...current, password: false }));
                  }
                }}
                className={`form-input ${invalidFields.password ? 'input-invalid' : ''}`}
                required
              />
              <button
                type="button"
                className="auth-link"
                aria-pressed={passwordVisible}
                onClick={() => setPasswordVisible((visible) => !visible)}
                style={{ border: 0, background: 'transparent', padding: 0, marginTop: 8, cursor: 'pointer' }}
              >
                {passwordVisible ? 'Hide password' : 'Show password'}
              </button>
              <p className="form-help">Use the password you created when you signed up.</p>
              <Link to="/forgot-password" className="auth-link">Forgot your password?</Link>
            </div>

            {error ? <p className="auth-error" role="alert">{error}</p> : null}

            <button type="submit" className="button button-primary auth-button">
              {portal === 'admin' ? 'Sign in to administrator portal' : 'Sign in'}
            </button>
          </form>

          <div className="auth-divider" aria-hidden="true"><span>or continue with</span></div>
          <GoogleSignInButton
            clientId={googleClientId}
            text="signin_with"
            onCredential={handleGoogleCredential}
          />

          {portal === 'admin' ? (
            <p className="auth-footer">
              Student? <Link to="/login" className="auth-link">Use student sign in</Link>
            </p>
          ) : (
            <>
              <p className="auth-footer">
                New to StudyLink? <Link to="/signup" className="auth-link">Create an account</Link>
              </p>
              <p className="auth-footer">
                Administrator? <Link to="/admin/login" className="auth-link">Use administrator sign in</Link>
              </p>
            </>
          )}
        </div>
      </div>
    </section>
  );
}

export default Login;
