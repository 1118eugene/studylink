import { useState, type ChangeEvent, type FormEvent } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { apiFetch } from '../lib/apiClient';
import { setStoredAuth } from '../lib/session';
import GoogleSignInButton from '../components/GoogleSignInButton';

type SignUpProps = {
  onAuthSuccess: () => void;
};

function SignUp({ onAuthSuccess }: SignUpProps) {
  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    university: '',
    program: '',
    password: '',
    confirmPassword: '',
    privacyAccepted: false,
  });
  const [error, setError] = useState('');
  const [invalidFields, setInvalidFields] = useState<{ password?: boolean; confirmPassword?: boolean; email?: boolean }>({});
  const navigate = useNavigate();
  const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';
  const passwordWeak = formData.password.length > 0
    && (formData.password.length < 12
      || !/[a-z]/.test(formData.password)
      || !/[A-Z]/.test(formData.password)
      || !/[0-9]/.test(formData.password)
      || !/[^A-Za-z0-9]/.test(formData.password));
  const passwordMismatch = formData.confirmPassword.length > 0 && formData.password !== formData.confirmPassword;

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    const nextValue = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setFormData({
      ...formData,
      [e.target.name]: nextValue,
    });
    if (invalidFields[e.target.name as 'password' | 'confirmPassword' | 'email']) {
      setInvalidFields((current) => ({ ...current, [e.target.name]: false }));
    }
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError('');
    setInvalidFields({});

    if (!formData.fullName.trim() || !formData.email.trim() || !formData.university.trim() || !formData.program.trim() || !formData.password.trim() || !formData.confirmPassword.trim()) {
      setError('Please fill in all fields to continue.');
      return;
    }

    if (!formData.privacyAccepted) {
      setError('Please confirm the privacy notice before creating your account.');
      return;
    }

    if (formData.password.length < 12
        || !/[a-z]/.test(formData.password)
        || !/[A-Z]/.test(formData.password)
        || !/[0-9]/.test(formData.password)
        || !/[^A-Za-z0-9]/.test(formData.password)) {
      setError('Use at least 12 characters with uppercase and lowercase letters, a number, and a symbol.');
      setInvalidFields({ password: true });
      return;
    }

    if (formData.password !== formData.confirmPassword) {
      setError('Passwords do not match.');
      setInvalidFields({ password: true, confirmPassword: true });
      return;
    }

    try {
      const response = await apiFetch('/api/auth/signup', {
        method: 'POST',
        body: JSON.stringify({
          fullName: formData.fullName.trim(),
          email: formData.email.trim(),
          university: formData.university.trim(),
          program: formData.program.trim(),
          password: formData.password,
          privacyAccepted: formData.privacyAccepted,
        }),
      });

      if (!response.ok) {
        const data = await response.json();
        const message = data.message || 'Signup failed';
        setError(message);
        if (response.status === 409) {
          setInvalidFields({ email: true });
        }
        return;
      }

      const data = await response.json();
      setStoredAuth(data.user, data.token);
      onAuthSuccess();
      navigate('/dashboard');
    } catch (err) {
      setError('We could not reach StudyLink. Check your connection and try again; your entries are still here.');
    }
  };

  const handleGoogleCredential = async (credential: string) => {
    setError('');
    if (!formData.privacyAccepted) {
      setError('Please confirm the privacy notice before creating your account with Google.');
      return;
    }
    if (formData.university.trim().length < 2 || formData.program.trim().length < 2) {
      setError('Enter your university and programme before continuing with Google.');
      return;
    }

    try {
      const response = await apiFetch('/api/auth/google', {
        method: 'POST',
        body: JSON.stringify({
          credential,
          university: formData.university.trim(),
          program: formData.program.trim(),
          privacyAccepted: formData.privacyAccepted,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.message || 'Google sign-up failed. Please try again.');
        return;
      }

      setStoredAuth(data.user, data.token);
      onAuthSuccess();
      navigate('/dashboard');
    } catch {
      setError('We could not reach StudyLink. Check your connection and try again.');
    }
  };

  return (
    <section className="auth-page">
      <div className="auth-container">
        <div className="auth-card">
          <h1>Join StudyLink</h1>
          <p className="auth-subtitle">Create your free academic account</p>

          <form onSubmit={handleSubmit} className="auth-form">
            <div className="form-group">
              <label htmlFor="signup-full-name">Full name</label>
              <input
                id="signup-full-name"
                type="text"
                name="fullName"
                placeholder="Violet Eugene"
                value={formData.fullName}
                onChange={handleChange}
                className="form-input"
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="signup-email">Email</label>
              <input
                id="signup-email"
                type="email"
                name="email"
                placeholder="Enter your email"
                value={formData.email}
                onChange={handleChange}
                className={`form-input ${invalidFields.email ? 'input-invalid' : ''}`}
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="signup-university">University / institution</label>
              <input
                id="signup-university"
                type="text"
                name="university"
                placeholder="USIU-Africa"
                value={formData.university}
                onChange={handleChange}
                className="form-input"
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="signup-programme">Programme</label>
              <input
                id="signup-programme"
                type="text"
                name="program"
                placeholder="Your academic programme"
                value={formData.program}
                onChange={handleChange}
                className="form-input"
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="signup-password">Password</label>
              <input
                id="signup-password"
                type="password"
                name="password"
                placeholder="Create a password"
                value={formData.password}
                onChange={handleChange}
                className={`form-input ${invalidFields.password ? 'input-invalid' : ''}`}
                minLength={12}
                maxLength={128}
                autoComplete="new-password"
                aria-describedby="signup-password-help"
                required
              />
              <p className="form-help" id="signup-password-help">Use 12–128 characters with uppercase and lowercase letters, a number, and a symbol.</p>
              {passwordWeak ? <p className="form-error">Password does not meet the strength requirements.</p> : null}
            </div>

            <div className="form-group">
              <label htmlFor="signup-confirm-password">Confirm password</label>
              <input
                id="signup-confirm-password"
                type="password"
                name="confirmPassword"
                placeholder="Confirm your password"
                value={formData.confirmPassword}
                onChange={handleChange}
                className={`form-input ${invalidFields.confirmPassword || passwordMismatch ? 'input-invalid' : ''}`}
                required
              />
              {passwordMismatch ? <p className="form-error">The passwords do not match.</p> : null}
            </div>

            <label className="checkbox-row" htmlFor="signup-privacy-consent">
              <input
                id="signup-privacy-consent"
                type="checkbox"
                name="privacyAccepted"
                checked={formData.privacyAccepted}
                onChange={handleChange}
                required
              />
              <span>
                I understand that StudyLink stores my profile, course activity, and shared academic materials for study coordination. I can update or delete my account and data from my profile later.
              </span>
            </label>

            <p className="form-help">StudyLink uses your institution and programme to connect academic content and groups. You can update your profile later.</p>
            {error ? <p className="auth-error" role="alert">{error}</p> : null}

            <button type="submit" className="button button-primary auth-button">Create account</button>
          </form>

          <div className="auth-divider" aria-hidden="true"><span>or continue with</span></div>
          <GoogleSignInButton
            clientId={googleClientId}
            text="signup_with"
            onCredential={handleGoogleCredential}
          />

          <p className="auth-footer">
            Already have an account? <Link to="/login" className="auth-link">Sign in</Link>
          </p>
        </div>
      </div>
    </section>
  );
}

export default SignUp;
