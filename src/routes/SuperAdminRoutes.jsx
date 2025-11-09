import { Routes, Route, Navigate } from 'react-router-dom';
import Login from '../components/Login';
import Register from '../components/Register';
import SuperAdminDashboard from '../components/SuperAdminDashboard';
import { getCurrentDomain } from '../config/urls';

const SuperAdminRoutes = () => {
  // Only allow access if we're on the super admin subdomain
  if (getCurrentDomain() !== 'super_admin') {
    return <Navigate to="/login" replace />;
  }

  return (
    <Routes>
      <Route path="/login" element={<Login allowedRole="super_admin" />} />
      {/* Super admin cannot register, they are created directly in the database */}
      <Route path="/dashboard" element={<SuperAdminDashboard />} />
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}

export default SuperAdminRoutes;