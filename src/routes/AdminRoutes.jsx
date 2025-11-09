import { Routes, Route, Navigate } from 'react-router-dom';
import Login from '../components/Login';
import Register from '../components/Register';
import AdminDashboard from '../components/AdminDashboard';
import { getCurrentDomain } from '../config/urls';

const AdminRoutes = () => {
  // Only allow access if we're on the admin subdomain
  if (getCurrentDomain() !== 'admin') {
    return <Navigate to="/login" replace />;
  }

  return (
    <Routes>
      <Route path="/login" element={<Login allowedRole="admin" />} />
      <Route path="/register" element={<Register allowedRole="admin" />} />
      <Route path="/dashboard" element={<AdminDashboard />} />
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}

export default AdminRoutes;