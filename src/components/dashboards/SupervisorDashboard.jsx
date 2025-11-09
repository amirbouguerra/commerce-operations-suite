import React, { useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../../App';

function SupervisorDashboard({ data }) {
  const { logout } = useContext(AuthContext);
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="dashboard">
      <div className="dashboard-header">
        <h1>Supervisor Dashboard</h1>
        <button onClick={handleLogout} className="logout-btn">
          Logout
        </button>
      </div>
      
      {data?.profile && (
        <div className="profile-section">
          <h2>Welcome, {data.profile.first_name} {data.profile.last_name}</h2>
          <p>Email: {data.profile.email}</p>
          <p>Phone: {data.profile.phone || 'Not provided'}</p>
          <p>Status: {data.profile.status}</p>
        </div>
      )}
      
      <div className="stats-section">
        <h2>Team Overview</h2>
        <p>{data?.message || "Welcome to the Supervisor Portal"}</p>
        
        {data?.stats && (
          <div className="stats-grid">
            <div className="stat-card">
              <h3>Team Completed Tasks</h3>
              <div className="stat-value">{data.stats.completedTasks || 0}</div>
            </div>
            <div className="stat-card">
              <h3>Team Pending Tasks</h3>
              <div className="stat-value">{data.stats.pendingTasks || 0}</div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default SupervisorDashboard;