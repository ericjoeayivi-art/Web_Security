import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';

export default function ProtectedRoute({ children }) {
  const { session, loading } = useAuth();
  const location = useLocation();

  if (loading) return <main className="loading-screen">Loading secure session…</main>;
  if (!session) return <Navigate to="/login" replace state={{ from: location }} />;

  return children;
}
