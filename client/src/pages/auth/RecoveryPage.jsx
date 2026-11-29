import { useState } from 'react';
import { Link } from 'react-router-dom';
import { KeyRound } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';

export default function RecoveryPage() {
  const { resetPassword } = useAuth();
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);
    try {
      await resetPassword(email.trim());
      setNotice('If this account exists, a password-reset link has been sent.');
    } catch (requestError) {
      setError(requestError.message || 'Password reset request failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-shell">
      <section className="auth-card">
        <div className="brand-mark"><KeyRound size={28} /></div>
        <p className="eyebrow">Account recovery</p>
        <h1>Reset password</h1>
        {error && <div className="status-banner error">{error}</div>}
        {notice && <div className="status-banner success">{notice}</div>}
        <form className="auth-form" onSubmit={handleSubmit}>
          <label htmlFor="email">Email address</label>
          <input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
          <button type="submit" disabled={busy}>{busy ? 'Submitting…' : 'Send reset link'}</button>
        </form>
        <p className="auth-link"><Link to="/login">Back to login</Link></p>
      </section>
    </main>
  );
}
