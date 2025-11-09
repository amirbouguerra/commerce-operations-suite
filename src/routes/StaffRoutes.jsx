import { Routes, Route, Navigate } from 'react-router-dom';
import Login from '../components/Login';
import Register from '../components/Register';
import StaffDashboard from '../components/StaffDashboard';
import { getCurrentDomain } from '../config/urls';

const StaffRoutes = () => {
  // Only allow access if we're on the staff subdomain
  if (getCurrentDomain() !== 'staff') {
    return <Navigate to="/login" replace />;
  }

  return (
    <Routes>
      <Route path="/login" element={<Login allowedRole="staff" />} />
      <Route path="/register" element={<Register allowedRole="staff" />} />
      <Route path="/dashboard" element={<StaffDashboard />} />
      <Route path="/dashboard/*" element={<StaffDashboard />} />
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}

export default StaffRoutes;