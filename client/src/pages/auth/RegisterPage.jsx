import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, UserPlus } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ fullName: '', email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);

    try {
      const result = await register(form.fullName.trim(), form.email.trim(), form.password);
      setNotice(result.session
        ? 'Registration complete. Sign in and complete two-factor authentication.'
        : 'Registration received. Verify your email, then sign in and complete two-factor authentication.');
    } catch (requestError) {
      setError(requestError.message || 'Registration failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-shell">
      <section className="auth-card">
        <div className="brand-mark"><UserPlus size={28} /></div>
        <p className="eyebrow">Create account</p>
        <h1>Registration</h1>
        {error && <div className="status-banner error">{error}</div>}
        {notice && <div className="status-banner success">{notice}</div>}
        <form className="auth-form" onSubmit={handleSubmit}>
          <label htmlFor="full-name">Full name</label>
          <input id="full-name" value={form.fullName} onChange={(e) => setForm({...form, fullName: e.target.value})} required minLength={2} />
          <label htmlFor="email">Email address</label>
          <input id="email" type="email" value={form.email} onChange={(e) => setForm({...form, email: e.target.value})} required autoComplete="email" />
          <label htmlFor="password">Password</label>
          <div className="password-input-wrap">
            <input id="password" type={showPassword ? 'text' : 'password'} value={form.password} onChange={(e) => setForm({...form, password: e.target.value})} required minLength={12} autoComplete="new-password" />
            <button type="button" className="password-toggle" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword}>
              {showPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
            </button>
          </div>
          <button type="submit" disabled={busy}>{busy ? 'Creating account…' : 'Create account'}</button>
        </form>
        <p className="auth-link"><Link to="/login">Back to login</Link></p>
      </section>
    </main>
  );
}
