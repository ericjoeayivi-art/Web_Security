import { useEffect, useState } from 'react';
import { Activity, Database, ShieldCheck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import api from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';

export default function DashboardPage() {
  const [health, setHealth] = useState(null);
  const [error, setError] = useState('');
  const { logout, user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;

    api.get('/health')
      .then(({ data }) => active && setHealth(data))
      .catch((requestError) => {
        if (!active) return;
        setError(requestError.response?.data?.error || 'Health service is unavailable');
      });

    return () => { active = false; };
  }, []);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <main className="dashboard-shell">
      <header className="topbar">
        <div>
          <p className="eyebrow">Security operations</p>
          <h1>System Dashboard</h1>
        </div>
        <button className="profile-button" type="button" onClick={async () => {
          await logout();
          navigate('/login', { replace: true });
        }}>{user?.fullName || 'Sign out'}</button>
      </header>

      {error && <div className="status-banner error">{error}</div>}

      <section className="status-grid" aria-live="polite">
        <article className="status-card">
          <div className="status-icon"><Activity size={22} /></div>
          <p>Application</p>
          <strong>{health?.application || 'Checking'}</strong>
        </article>
        <article className="status-card">
          <div className="status-icon"><Database size={22} /></div>
          <p>Database</p>
          <strong>{health?.database || 'Checking'}</strong>
        </article>
        <article className="status-card">
          <div className="status-icon"><ShieldCheck size={22} /></div>
          <p>Overall status</p>
          <strong>{health?.status || 'Checking'}</strong>
        </article>
      </section>

      <section className="data-panel">
        <h2>Operational overview</h2>
        <p>
          Administrative metrics will appear here only after corresponding database
          queries are implemented. No demonstration statistics are displayed.
        </p>
      </section>
    </main>
  );
}
