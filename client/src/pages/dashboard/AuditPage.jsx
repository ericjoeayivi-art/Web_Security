import { useEffect, useState } from 'react';
import { ArrowLeft, FileClock } from 'lucide-react';
import { Link } from 'react-router-dom';
import api from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';

function eventDate(value) {
  return value ? new Date(`${value}Z`).toLocaleString() : '—';
}

export default function AuditPage() {
  const { user } = useAuth();
  const [events, setEvents] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/operations/audit-logs')
      .then(({ data }) => setEvents(data.data))
      .catch((requestError) => setError(requestError.response?.data?.error || 'Unable to load the audit log'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <main className="dashboard-shell">
      <header className="topbar">
        <div>
          <Link className="back-link" to="/dashboard"><ArrowLeft size={16} /> Dashboard</Link>
          <p className="eyebrow">Accountability and traceability</p>
          <h1>Audit activity</h1>
        </div>
        <span className="role-pill">{user.roles.join(', ')}</span>
      </header>
      {error && <div className="status-banner error" role="alert">{error}</div>}
      <section className="data-panel">
        <div className="section-heading">
          <div className="status-icon"><FileClock size={20} /></div>
          <div><h2>Recent events</h2><p>Authentication and administrative actions are timestamped and synchronized when online.</p></div>
        </div>
        {loading ? <p className="muted">Loading audit events…</p> : events.length === 0 ? (
          <div className="empty-state">No events have been recorded.</div>
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead><tr><th>Event</th><th>Action</th><th>Resource</th><th>Status</th><th>Time</th></tr></thead>
              <tbody>
                {events.map((event) => (
                  <tr key={event.audit_id}>
                    <td><strong>{event.event_type.replaceAll('.', ' ')}</strong><small>{event.record_id || '—'}</small></td>
                    <td>{event.action}</td>
                    <td>{event.table_name || 'Authentication'}</td>
                    <td><span className={`state-pill ${event.status}`}>{event.status}</span></td>
                    <td>{eventDate(event.timestamp)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
