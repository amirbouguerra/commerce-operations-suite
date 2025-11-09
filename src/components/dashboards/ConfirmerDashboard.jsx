import React, { useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../../App';

function ConfirmerDashboard({ data }) {
  const { logout } = useContext(AuthContext);
  const navigate = useNavigate();
  
  console.log('ConfirmerDashboard - data:', data);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="dashboard">
      <div className="dashboard-header">
        <h1>Confirmer Dashboard</h1>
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
        <h2>Your Tasks</h2>
        <p>{data?.message || "Welcome to the Confirmer Portal"}</p>
        
        {data?.stats && (
          <div className="stats-grid">
            <div className="stat-card">
              <h3>Completed Confirmations</h3>
              <div className="stat-value">{data.stats.completedTasks || 0}</div>
            </div>
            <div className="stat-card">
              <h3>Pending Confirmations</h3>
              <div className="stat-value">{data.stats.pendingTasks || 0}</div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default ConfirmerDashboard;