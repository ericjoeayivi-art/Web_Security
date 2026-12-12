import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Copy, UserPlus, UserRoundX } from 'lucide-react';
import { Link } from 'react-router-dom';
import api from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';

function messageFrom(error) {
  return error.response?.data?.error || error.message || 'The request could not be completed.';
}

export default function UserManagementPage() {
  const { user } = useAuth();
  const [users, setUsers] = useState([]);
  const [form, setForm] = useState({ fullName: '', email: '', roleName: 'Inputer' });
  const [activation, setActivation] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const isAdministrator = user.roles.includes('Administrator');
  const canCreate = user.roles.includes('Manager') || isAdministrator;
  const canDeactivate = user.roles.includes('Admin') || isAdministrator;

  const loadUsers = useCallback(async () => {
    const { data } = await api.get('/auth/users');
    setUsers(data.data);
  }, []);

  useEffect(() => {
    loadUsers()
      .catch((requestError) => setError(messageFrom(requestError)))
      .finally(() => setLoading(false));
  }, [loadUsers]);

  async function handleCreate(event) {
    event.preventDefault();
    setError('');
    setNotice('');
    setActivation(null);
    setBusy(true);
    try {
      const { data } = await api.post('/auth/users', form);
      setActivation(data);
      setForm({ fullName: '', email: '', roleName: 'Inputer' });
      setNotice('Account created. Copy the one-time activation code now; it will not be shown again.');
      await loadUsers();
    } catch (requestError) {
      setError(messageFrom(requestError));
    } finally {
      setBusy(false);
    }
  }

  async function handleReset(targetUser) {
    if (!window.confirm(`Reset access for ${targetUser.fullName}? Their active sessions will be revoked and they must choose a new password and authenticator.`)) return;
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const { data } = await api.post(`/auth/users/${targetUser.id}/reset-activation`, {});
      setActivation({ ...data, user: targetUser });
      setNotice('A new one-time activation code has been issued. The previous credentials and sessions are revoked.');
      await loadUsers();
    } catch (requestError) {
      setError(messageFrom(requestError));
    } finally {
      setBusy(false);
    }
  }

  async function handleDeactivate(targetUser) {
    if (!window.confirm(`Deactivate ${targetUser.fullName}? Their sessions will be revoked. This action is recorded in the audit log.`)) return;
    setError('');
    setNotice('');
    setBusy(true);
    try {
      await api.delete(`/auth/users/${targetUser.id}`);
      setNotice(`${targetUser.fullName} was deactivated.`);
      await loadUsers();
    } catch (requestError) {
      setError(messageFrom(requestError));
    } finally {
      setBusy(false);
    }
  }

  async function copyActivationCode() {
    try {
      await navigator.clipboard.writeText(activation.activationCode);
      setNotice('Activation code copied. Share it only with the intended user through a trusted channel.');
    } catch (copyError) {
      setError(`Unable to copy the code automatically: ${copyError.message}`);
    }
  }

  return (
    <main className="dashboard-shell">
      <header className="topbar">
        <div>
          <Link className="back-link" to="/dashboard"><ArrowLeft size={16} /> Dashboard</Link>
          <p className="eyebrow">Least-privilege access</p>
          <h1>Account management</h1>
        </div>
        <span className="role-pill">{user.roles.join(', ')}</span>
      </header>

      {error && <div className="status-banner error" role="alert">{error}</div>}
      {notice && <div className="status-banner success" role="status">{notice}</div>}

      {activation && (
        <section className="data-panel activation-result" aria-labelledby="activation-code-title">
          <h2 id="activation-code-title">One-time activation details</h2>
          <p>
            Send the activation link and code to {activation.user?.email || 'the user'} using a trusted channel.
            The code expires in 24 hours and is stored only as a hash.
          </p>
          <a href={activation.activationUrl} target="_blank" rel="noreferrer">{activation.activationUrl}</a>
          <div className="activation-code-row">
            <code>{activation.activationCode}</code>
            <button type="button" className="icon-button" onClick={copyActivationCode} aria-label="Copy activation code">
              <Copy size={18} />
            </button>
          </div>
        </section>
      )}

      {canCreate && (
        <section className="data-panel" aria-labelledby="create-user-title">
          <div className="section-heading">
            <div className="status-icon"><UserPlus size={20} /></div>
            <div>
              <h2 id="create-user-title">Add an account</h2>
              <p>New accounts remain inactive until the user sets a password and enrolls MFA.</p>
            </div>
          </div>
          <form className="inline-form" onSubmit={handleCreate} aria-busy={busy}>
            <label>
              Full name
              <input value={form.fullName} onChange={(event) => setForm({ ...form, fullName: event.target.value })} minLength={2} maxLength={255} required />
            </label>
            <label>
              Email address
              <input type="email" autoComplete="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} required />
            </label>
            {isAdministrator ? (
              <label>
                Role
                <select value={form.roleName} onChange={(event) => setForm({ ...form, roleName: event.target.value })}>
                  <option>Inputer</option>
                  <option>Manager</option>
                  <option>Admin</option>
                  <option>Administrator</option>
                </select>
              </label>
            ) : (
              <div className="role-field"><span>Role</span><strong>Inputer</strong></div>
            )}
            <button type="submit" disabled={busy}>{busy ? 'Creating…' : 'Create account'}</button>
          </form>
        </section>
      )}

      <section className="data-panel" aria-labelledby="users-list-title">
        <div className="section-heading">
          <div>
            <h2 id="users-list-title">Accounts</h2>
            <p>Passwords, MFA secrets, and activation tokens are never displayed here.</p>
          </div>
          <span className="count-pill">{users.length} accounts</span>
        </div>
        {loading ? <p className="muted">Loading accounts…</p> : users.length === 0 ? (
          <div className="empty-state">No accounts are available to your role yet.</div>
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr><th>User</th><th>Role</th><th>Status</th><th>MFA</th><th>Last sign-in</th><th>Actions</th></tr>
              </thead>
              <tbody>
                {users.map((account) => {
                  const isInputer = account.roles.includes('Inputer');
                  const canManageAccount = isAdministrator || isInputer;
                  return (
                    <tr key={account.id}>
                      <td><strong>{account.fullName}</strong><small>{account.email}</small></td>
                      <td>{account.roles.map((role) => <span className="role-pill" key={role}>{role}</span>)}</td>
                      <td><span className={`state-pill ${account.status}`}>{account.status.replace('_', ' ')}</span></td>
                      <td>{account.mfaEnabled ? <span className="state-pill active">Enabled</span> : <span className="state-pill pending_activation">Not set</span>}</td>
                      <td>{account.lastLoginAt ? new Date(`${account.lastLoginAt}Z`).toLocaleString() : 'Never'}</td>
                      <td className="table-actions">
                        {canDeactivate && canManageAccount && account.status !== 'deactivated' && (
                          <button type="button" className="text-button danger-text" onClick={() => handleDeactivate(account)} disabled={busy}>
                            <UserRoundX size={15} /> Deactivate
                          </button>
                        )}
                        {(user.roles.includes('Admin') || isAdministrator) && (isInputer || isAdministrator) && account.id !== user.id && (
                          <button type="button" className="text-button" onClick={() => handleReset(account)} disabled={busy}>
                            Reset access
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
