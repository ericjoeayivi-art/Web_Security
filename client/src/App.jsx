import { Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.jsx';
import ProtectedRoute from './components/layout/ProtectedRoute.jsx';
import LoginPage from './pages/auth/LoginPage.jsx';
import RegisterPage from './pages/auth/RegisterPage.jsx';
import RecoveryPage from './pages/auth/RecoveryPage.jsx';
import DashboardPage from './pages/dashboard/DashboardPage.jsx';
import UserManagementPage from './pages/dashboard/UserManagementPage.jsx';
import AuditPage from './pages/dashboard/AuditPage.jsx';
import HostelPage from './pages/dashboard/HostelPage.jsx';

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/recover" element={<RecoveryPage />} />
        <Route path="/hostel" element={
          <ProtectedRoute>
            <HostelPage />
          </ProtectedRoute>
        } />
        <Route path="/dashboard" element={
          <ProtectedRoute>
            <DashboardPage />
          </ProtectedRoute>
        } />
        <Route path="/users" element={
          <ProtectedRoute allowedRoles={['Super Administrator', 'Administrator', 'Manager', 'Admin']}>
            <UserManagementPage />
          </ProtectedRoute>
        } />
        <Route path="/audit" element={
          <ProtectedRoute allowedRoles={['Super Administrator', 'Administrator', 'Auditor', 'Admin']}>
            <AuditPage />
          </ProtectedRoute>
        } />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </AuthProvider>
  );
}
