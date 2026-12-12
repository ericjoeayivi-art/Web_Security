import { useState } from 'react';
import { Link } from 'react-router-dom';
import { KeyRound } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';

export default function RecoveryPage() {
  const { resetPassword } = useAuth();
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setMessage('');
    setError('');
    setBusy(true);
    try {
      await resetPassword(email);
      setMessage('If the account exists, a password reset email has been sent.');
    } catch (requestError) {
      setError(requestError.message || 'Unable to request password recovery');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-shell">
      <section className="auth-card">
        <div className="brand-mark"><KeyRound size={28} /></div>
        <p className="eyebrow">Account recovery</p>
        <h1>Reset your password</h1>
        {message && <div className="status-banner success">{message}</div>}
        {error && <div className="status-banner error">{error}</div>}
        <form className="auth-form" onSubmit={handleSubmit}>
          <label htmlFor="email">Email address</label>
          <input id="email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
          <button type="submit" disabled={busy}>{busy ? 'Sending…' : 'Send reset email'}</button>
        </form>
        <p className="auth-link"><Link to="/login">Back to login</Link></p>
      </section>
    </main>
  );
}
