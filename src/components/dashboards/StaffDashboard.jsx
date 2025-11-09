import React, { useContext } from 'react';
import { AuthContext } from '../../App';
import { useUsers } from '../../context/UserContext';
import SellerDashboard from './SimpleSeller';
import ConfirmerDashboard from './ConfirmerDashboard';
import SupervisorDashboard from './SupervisorDashboard';
import './dashboard.css';
import './dashboard-themes.css';

function StaffDashboard({ data }) {
  const { authUser, userRole } = useContext(AuthContext);
  
  // Remove role exposure in logs for security
  console.log('StaffDashboard - User authenticated:', !!authUser);
  
  // Use the role from data if passed, otherwise from authUser or userRole
  const role = data?.userRole || authUser?.role || userRole;
  
  // If no role is detected, show a generic staff dashboard
  if (!role) {
    console.warn('StaffDashboard - No role detected, showing generic dashboard');
    return (
      <div className="dashboard">
        <h1>Staff Dashboard</h1>
        <p>Unable to determine specific staff role. Please try logging in again.</p>
        
        {data?.profile && (
          <div className="profile-section">
            <h2>Welcome, {data.profile.first_name} {data.profile.last_name}</h2>
            <p>Email: {data.profile.email}</p>
          </div>
        )}
      </div>
    );
  }
  
  // Render specific staff dashboard based on the sub-role
  switch (role) {
    case 'seller':
      return <SellerDashboard data={data} />;
    case 'confirmer':
      return <ConfirmerDashboard data={data} />;
    case 'supervisor':
      return <SupervisorDashboard data={data} />;
    default:
      // Fallback generic staff dashboard
      return (
        <div className="dashboard">
          <h1>Staff Dashboard</h1>
          
          {data?.profile && (
            <div className="profile-section">
              <h2>Welcome, {data.profile.first_name} {data.profile.last_name}</h2>
              <p>Email: {data.profile.email}</p>
              <p>Status: {data.profile.status}</p>
            </div>
          )}
          
          <div className="stats-section">
            <h2>Your Dashboard</h2>
            <p>{data?.message || "Welcome to the staff portal"}</p>
            
            {data?.stats && (
              <div className="stats-grid">
                <div className="stat-card">
                  <h3>Completed Tasks</h3>
                  <div className="stat-value">{data.stats.completedTasks || 0}</div>
                </div>
                <div className="stat-card">
                  <h3>Pending Tasks</h3>
                  <div className="stat-value">{data.stats.pendingTasks || 0}</div>
                </div>
              </div>
            )}
          </div>
        </div>
      );
  }
}

export default StaffDashboard;