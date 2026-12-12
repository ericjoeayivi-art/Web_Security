import { useEffect, useState } from 'react';
import {
  Activity,
  Archive,
  Building2,
  ArrowUpRight,
  Database,
  FileClock,
  ShieldCheck,
  Users
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';

function formatTime(value) {
  if (!value) return '—';
  return new Date(`${value}Z`).toLocaleString();
}

export default function DashboardPage() {
  const [summary, setSummary] = useState(null);
  const [health, setHealth] = useState(null);
  const [error, setError] = useState('');
  const { logout, user } = useAuth();
  const navigate = useNavigate();
  const canManageUsers = user.roles.some((role) => ['Manager', 'Admin', 'Administrator'].includes(role));
  const canReadAudit = user.roles.some((role) => ['Admin', 'Administrator'].includes(role));
  const canManageBackups = user.roles.includes('Administrator');
  const isAdministrator = user.roles.includes('Administrator');

  useEffect(() => {
    let active = true;
    Promise.all([
      api.get('/dashboard/summary'),
      api.get('/health').catch((requestError) => ({ data: requestError.response?.data || { status: 'unavailable' } }))
    ]).then(([summaryResponse, healthResponse]) => {
      if (!active) return;
      setSummary(summaryResponse.data);
      setHealth(healthResponse.data);
    }).catch((requestError) => {
      if (!active) return;
      setError(requestError.response?.data?.error || 'Unable to load the local dashboard');
    });

    return () => { active = false; };
  }, []);

  async function handleLogout() {
    setError('');
    try {
      await logout();
      navigate('/login', { replace: true });
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Unable to end the session. Try again.');
    }
  }

  const tiles = [
    { title: 'Active inputers', value: summary?.activeInputers ?? '—', icon: Users, tone: 'green' },
    { title: 'Pending activation', value: summary?.userCounts?.pending_activation ?? 0, icon: Activity, tone: 'amber' },
    { title: 'Local database', value: health?.local_database || 'Checking', icon: Database, tone: 'blue' },
    { title: 'Waiting to sync', value: summary?.pendingSync ?? '—', icon: Archive, tone: 'violet' }
  ];

  return (
    <main className="dashboard-shell">
      <header className="topbar">
        <div>
          <p className="eyebrow">Secure operations workspace</p>
          <h1>Welcome, {user.fullName}</h1>
          <p className="dashboard-email">{user.email}</p>
        </div>
        <div className="topbar-actions">
          <div className="profile-block">
            <span className="role-pill">{user.roles.join(', ')}</span>
            <span className={`mfa-indicator ${user.mfaEnabled ? 'is-secure' : 'needs-setup'}`}>
              <ShieldCheck size={15} /> {user.mfaEnabled ? 'MFA protected' : 'MFA setup required'}
            </span>
          </div>
          <button className="profile-button" type="button" onClick={handleLogout}>Sign out</button>
        </div>
      </header>

      {error && <div className="status-banner error" role="alert">{error}</div>}

      <section className="welcome-strip">
        <div>
          <strong>{health?.status === 'operational' ? 'All connected systems are healthy' : 'Local-first mode is active'}</strong>
          <p>
            Operational changes are saved on this computer first.
            {health?.database === 'operational' ? ' Cloud synchronization is available.' : ' Cloud sync will resume when the connection is available.'}
          </p>
        </div>
        <span className="live-indicator"><i /> {health?.local_database || 'Checking local database'}</span>
      </section>

      <section className="status-grid dashboard-metrics" aria-label="System overview" aria-live="polite">
        {tiles.map(({ title, value, icon: Icon, tone }) => (
          <article className="metric-card" key={title}>
            <div className={`metric-icon ${tone}`}><Icon size={20} /></div>
            <span>{title}</span>
            <strong>{value}</strong>
          </article>
        ))}
      </section>

      <section className="dashboard-columns">
        <article className="data-panel">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Access and workflows</p>
              <h2>Quick actions</h2>
            </div>
          </div>
          <div className="action-grid">
            <Link className="action-card" to="/hostel">
              <span className="status-icon"><Building2 size={20} /></span>
              <strong>Hostel operations</strong>
              <small>Rooms, residents, allocations, payments, maintenance</small>
              <ArrowUpRight size={16} className="action-arrow" />
            </Link>
            {canManageUsers && (
              <Link className="action-card" to="/users">
                <span className="status-icon"><Users size={20} /></span>
                <strong>Manage accounts</strong>
                <small>Add Inputers, review MFA, and manage access</small>
                <ArrowUpRight size={16} className="action-arrow" />
              </Link>
            )}
            {canReadAudit && (
              <Link className="action-card" to="/audit">
                <span className="status-icon"><FileClock size={20} /></span>
                <strong>Audit activity</strong>
                <small>Review security and account events</small>
                <ArrowUpRight size={16} className="action-arrow" />
              </Link>
            )}
            {canManageBackups && (
              <Link className="action-card" to="/backups">
                <span className="status-icon"><Archive size={20} /></span>
                <strong>Encrypted backups</strong>
                <small>Review scheduled and recent database backups</small>
                <ArrowUpRight size={16} className="action-arrow" />
              </Link>
            )}
            {isAdministrator && (
              <Link className="action-card" to="/sync">
                <span className="status-icon"><Database size={20} /></span>
                <strong>Cloud synchronization</strong>
                <small>Review the queue or synchronize now</small>
                <ArrowUpRight size={16} className="action-arrow" />
              </Link>
            )}
            {!canManageUsers && !canReadAudit && !canManageBackups && (
              <div className="action-card informational-card">
                <span className="status-icon"><ShieldCheck size={20} /></span>
                <strong>Your workspace is ready</strong>
                <small>Your assigned role controls which records and actions are available.</small>
              </div>
            )}
          </div>
        </article>

        <article className="data-panel">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Account protection</p>
              <h2>Security status</h2>
            </div>
            <ShieldCheck className="security-shield" size={24} />
          </div>
          <ul className="security-list">
            <li><span>Two-factor authentication</span><strong className={user.mfaEnabled ? 'text-good' : 'text-warning'}>{user.mfaEnabled ? 'Enabled' : 'Required'}</strong></li>
            <li><span>Account status</span><strong className="text-good">Active</strong></li>
            <li><span>Session policy</span><strong>12-hour maximum</strong></li>
            <li><span>Password storage</span><strong>Argon2id + server pepper</strong></li>
          </ul>
        </article>
      </section>

      {canReadAudit && (
        <section className="data-panel activity-panel">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Traceable access</p>
              <h2>Recent activity</h2>
            </div>
            <Link className="text-link" to="/audit">View audit log <ArrowUpRight size={14} /></Link>
          </div>
          {summary?.recentActivity?.length ? (
            <div className="activity-list">
              {summary.recentActivity.map((item) => (
                <div className="activity-row" key={item.audit_id}>
                  <span className={`activity-dot ${item.status}`} />
                  <div><strong>{item.event_type.replaceAll('.', ' ')}</strong><small>{item.table_name || 'Authentication'}</small></div>
                  <time>{formatTime(item.timestamp)}</time>
                </div>
              ))}
            </div>
          ) : <p className="muted">No activity has been recorded yet.</p>}
        </section>
      )}
    </main>
  );
}
