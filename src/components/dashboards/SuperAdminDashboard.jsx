import React, { useContext, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../../App';
import { useUsers } from '../../context/UserContext';
import { useWebSocket } from '../../hooks/useWebSocket';
import { useWebSocketUsers } from '../../hooks/useWebSocketUsers';
import { useNotifications } from '../../hooks/useNotifications';
import { NotificationIndicator, ConnectionStatus } from './RealtimeComponents';
import './dashboard.css';
import './dashboard-themes.css';
import './realtime.css';

function SuperAdminDashboard({ data }) {
  const { logout } = useContext(AuthContext);
  const navigate = useNavigate();
  const { userStats, preferences, setTheme } = useUsers();
  const [lastRefresh, setLastRefresh] = useState(new Date());
  
  // WebSocket connection status
  const { isConnected, connectionState } = useWebSocket();
  
  // WebSocket-based real-time users (for pending and all users)
  const { 
    users: realtimeUsers, 
    loading: usersLoading, 
    error: usersError, 
    lastUpdated: lastUpdate,
    refreshUsers
  } = useWebSocketUsers('all'); // Use 'all' to get both pending and active users
  
  // Notifications system
  const { notifications, unreadCount } = useNotifications();
  
  // Refresh users on initial load
  useEffect(() => {
    refreshUsers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  
  // Update last refresh time when data changes
  useEffect(() => {
    if (lastUpdate) {
      setLastRefresh(new Date(lastUpdate));
      console.log('[SuperAdminDashboard] Real-time update received:', lastUpdate);
    }
  }, [lastUpdate]);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };
  
  const handleRefresh = () => {
    refreshUsers();
    setLastRefresh(new Date());
  };

  return (
    <div className="dashboard">
      <div className="dashboard-header">
        <h1>Super Admin Dashboard</h1>
        <div style={{ display: 'flex', alignItems: 'center' }}>
          {/* WebSocket connection status indicator */}
          <ConnectionStatus isConnected={isConnected} connectionState={connectionState} />
          
          {/* Notifications indicator */}
          <NotificationIndicator />
          
          <button 
            className="theme-toggle"
            onClick={() => setTheme(preferences.theme === 'light' ? 'dark' : 'light')}
          >
            <span className="theme-toggle-icon">
              {preferences.theme === 'light' ? '🌙' : '☀️'}
            </span>
            {preferences.theme === 'light' ? 'Dark Mode' : 'Light Mode'}
          </button>
          <button onClick={handleLogout} className="logout-btn">
            Logout
          </button>
        </div>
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
        <h2>System Statistics</h2>
        
        <div className="refresh-section" style={{ marginBottom: '15px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div className="realtime-status">
            <span className={`status-indicator ${isConnected ? 'connected' : 'disconnected'}`}></span>
            <span>Real-time {isConnected ? 'Active' : 'Inactive'}</span>
          </div>
          
          <div>
            <span style={{ 
              fontSize: '0.8rem', 
              color: 'var(--text-secondary)',
              marginRight: '10px' 
            }}>
              Last updated: {lastRefresh.toLocaleTimeString()}
            </span>
            <button 
              onClick={handleRefresh}
              className="theme-toggle"
              disabled={usersLoading}
            >
              {usersLoading ? 'Loading...' : 'Refresh Data'}
            </button>
          </div>
        </div>
        
        <div className="stats-grid">
          <div className="stat-card">
            <h3>Pending Users</h3>
            <div className="stat-value">
              {usersLoading ? '...' : realtimeUsers?.filter(u => u.status === 'pending').length || userStats?.pendingUsersCount || 0}
            </div>
            {usersError && <div className="error-text">{usersError}</div>}
          </div>
          <div className="stat-card">
            <h3>Total Users</h3>
            <div className="stat-value">
              {usersLoading ? '...' : realtimeUsers?.length || userStats?.totalUsersCount || 0}
            </div>
          </div>
        </div>
        
        <div className="role-stats">
          <h3>Users by Role</h3>
          <ul>
            {(userStats?.usersByRole || data?.usersByRole || []).map((role, index) => (
              <li key={index}>
                {role.name}: {role.count}
              </li>
            ))}
          </ul>
        </div>
        
        {/* Real-time pending users list */}
        <div className="pending-users-section">
          <h3>Pending Users (Real-time)</h3>
          {usersLoading ? (
            <div className="loading">Loading pending users...</div>
          ) : realtimeUsers?.filter(u => u.status === 'pending').length > 0 ? (
            <div className="users-table-container">
              <table className="users-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Role</th>
                    <th>Registration Date</th>
                  </tr>
                </thead>
                <tbody>
                  {realtimeUsers.filter(u => u.status === 'pending').map(user => (
                    <tr key={user.id}>
                      <td>{user.first_name} {user.last_name}</td>
                      <td>{user.email}</td>
                      <td>{user.role}</td>
                      <td>{new Date(user.registration_date || user.created_at).toLocaleDateString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="no-data">No pending users</div>
          )}
        </div>
      </div>
    </div>
  );
}

export default SuperAdminDashboard;