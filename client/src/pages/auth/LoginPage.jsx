import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';

export default function LoginPage() {
  const { user, startupError, login, startMfaEnrollment, verifyMfaEnrollment, verifyMfa, sendEmailOtp, verifyEmailOtp } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState('password');
  const [factors, setFactors] = useState([]);
  const [enrollment, setEnrollment] = useState(null);
  const [code, setCode] = useState('');

  useEffect(() => {
    if (user) {
      const destination = location.state?.from?.pathname || '/dashboard';
      navigate(destination, { replace: true });
    }
  }, [user, location.state, navigate]);

  async function handlePasswordSubmit(event) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const result = await login(email.trim(), password);
      if (result.step === 'mfa_required') {
        setFactors(result.factors);
        setStep('choose_mfa');
        return;
      }
      const destination = location.state?.from?.pathname || '/dashboard';
      navigate(destination, { replace: true });
    } catch (requestError) {
      setError(requestError.message || 'Unable to sign in');
    } finally {
      setBusy(false);
    }
  }

  async function chooseAuthenticator() {
    setError('');
    setBusy(true);
    try {
      if (factors.length > 0) {
        setStep('verify_mfa');
      } else {
        setEnrollment(await startMfaEnrollment());
        setStep('enroll_mfa');
      }
    } catch (requestError) {
      setError(requestError.message || 'Unable to start authenticator setup');
    } finally {
      setBusy(false);
    }
  }

  async function chooseEmailOtp() {
    setError('');
    setBusy(true);
    try {
      await sendEmailOtp(email);
      setStep('verify_email');
    } catch (requestError) {
      setError(requestError.message || 'Unable to send the email code');
    } finally {
      setBusy(false);
    }
  }

  async function verifyCode(event) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (step === 'enroll_mfa') {
        await verifyMfaEnrollment(enrollment.id, code);
      } else if (step === 'verify_email') {
        await verifyEmailOtp(email, code);
      } else {
        await verifyMfa(factors[0].id, code);
      }
      const destination = location.state?.from?.pathname || '/dashboard';
      navigate(destination, { replace: true });
    } catch (requestError) {
      setError(requestError.message || 'Authenticator verification failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-shell">
      <section className="auth-card" aria-labelledby="login-title">
        <div className="brand-mark"><ShieldCheck size={28} /></div>
        <p className="eyebrow">Supabase secure access</p>
        <h1 id="login-title">Sign in to your workspace</h1>
        {(error || startupError) && <div className="status-banner error" role="alert" aria-live="assertive">{error || startupError}</div>}

        {step === 'password' && (
        <form className="auth-form" onSubmit={handlePasswordSubmit} aria-busy={busy}>
          <label htmlFor="email">Email address</label>
          <input id="email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="username" required />
          <label htmlFor="password">Password</label>
          <div className="password-input-wrap">
            <input id="password" type={showPassword ? 'text' : 'password'} value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" required maxLength={128} />
            <button type="button" className="password-toggle" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword}>
              {showPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
            </button>
          </div>
          <button type="submit" disabled={busy}>{busy ? 'Checking credentials…' : 'Continue securely'}</button>
        </form>
        )}

        {step === 'choose_mfa' && (
          <div className="auth-form">
            <p className="auth-subtitle">Verify with a second factor before the workspace can open.</p>
            <button type="button" onClick={chooseAuthenticator} disabled={busy}>Use authenticator app</button>
            <button type="button" className="secondary-button" onClick={chooseEmailOtp} disabled={busy}>Send code to Gmail</button>
          </div>
        )}

        {step === 'verify_mfa' && (
          <form className="auth-form" onSubmit={verifyCode}>
            <p className="auth-subtitle">Enter the 6-digit authenticator code. The workspace stays locked until verification succeeds.</p>
            <label htmlFor="mfa-code">Authenticator code</label>
            <input id="mfa-code" type="text" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))} required autoFocus />
            <button type="submit" disabled={busy || code.length !== 6}>{busy ? 'Verifying…' : 'Verify and sign in'}</button>
          </form>
        )}

        {step === 'verify_email' && (
          <form className="auth-form" onSubmit={verifyCode}>
            <p className="auth-subtitle">Enter the 6-digit code sent to {email}. The workspace stays locked until verification succeeds.</p>
            <label htmlFor="email-code">Email verification code</label>
            <input id="email-code" type="text" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))} required autoFocus />
            <button type="submit" disabled={busy || code.length !== 6}>{busy ? 'Verifying…' : 'Verify and sign in'}</button>
          </form>
        )}

        {step === 'enroll_mfa' && enrollment && (
          <form className="auth-form" onSubmit={verifyCode}>
            <p className="auth-subtitle">Scan this QR code with an authenticator app.</p>
            <img className="totp-qr" src={enrollment.totp.qr_code} alt="Authenticator setup QR code" />
            <details className="manual-secret"><summary>Manual setup key</summary><code>{enrollment.totp.secret}</code></details>
            <label htmlFor="mfa-code">Authenticator code</label>
            <input id="mfa-code" type="text" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))} required autoFocus />
            <button type="submit" disabled={busy || code.length !== 6}>{busy ? 'Enabling MFA…' : 'Enable MFA and sign in'}</button>
          </form>
        )}

        {step === 'password' && (
          <><p className="auth-link"><Link to="/register">Create account</Link></p><p className="auth-link"><Link to="/recover">Forgot your password?</Link></p></>
        )}
      </section>
    </main>
  );
}
