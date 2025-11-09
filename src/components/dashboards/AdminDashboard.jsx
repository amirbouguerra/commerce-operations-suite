import React, { useState, useEffect, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../../App';
import { makeApiCall } from '../../utils/api';
import { useUsers } from '../../context/UserContext';
import { useWebSocketUsers } from '../../hooks/useWebSocketUsers';
import { useNotifications } from '../../hooks/useNotifications';
import { useWebSocket } from '../../hooks/useWebSocket';
import { NotificationIndicator, ConnectionStatus } from './RealtimeComponents';
import './dashboard.css';
import './dashboard-themes.css';
import './real-time-users.css';
import './users-table.css';
import './realtime.css';

// Helper function to safely format dates
const formatDate = (dateValue) => {
  if (!dateValue) return 'N/A';
  
  try {
    const date = new Date(dateValue);
    // Check if date is valid
    if (isNaN(date.getTime())) {
      return 'Invalid Date';
    }
    return date.toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  } catch (error) {
    console.error('Date formatting error:', error);
    return 'Invalid Date';
  }
};

function AdminDashboard({ data }) {
  const { logout } = useContext(AuthContext);
  const navigate = useNavigate();
  const { preferences, setTheme } = useUsers();
  
  // Use the WebSocket-based users hook for pending users
  // Use the global WebSocket connection
  const { isConnected, connectionState } = useWebSocket();
  
  // Use the WebSocket-based users hook for pending users
  const { 
    users: pendingUsers, 
    loading: usersLoading, 
    error: usersError, 
    lastUpdated: lastUpdate,
    addUser,
    updateUser,
    removeUser,
    refreshUsers,
    wsConnected
  } = useWebSocketUsers('pending');
  
  // Use notifications system
  const {
    notifications,
    unreadCount,
    markAsRead,
    removeNotification
  } = useNotifications();
  
  const [error, setError] = useState(null);
  const [successMessage, setSuccessMessage] = useState('');
  
  // Count new users (users with temp- prefix in their IDs or isNew flag)
  const newUsersCount = pendingUsers?.filter(user => 
    user.id.toString().startsWith('temp-') || user.isNew === true
  ).length || 0;
  
  // Set any errors from the context or hook
  useEffect(() => {
    if (usersError) {
      // Check if it's an authentication error
      if (usersError.includes('Authentication') || usersError.includes('Access denied') || usersError.includes('401')) {
        // Handle auth errors specially
        setError('Authentication error. Please try logging out and logging back in.');
      } else {
        setError(usersError);
      }
    }
  }, [usersError]);
  
  // Refresh users on initial load
  useEffect(() => {
    refreshUsers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const handleApproval = async (userId, action) => {
    try {
      setError(null); // Clear any previous errors
      setSuccessMessage(''); // Clear any previous success messages
      
      // Show processing message
      setSuccessMessage(`Processing ${action} request...`);
      
      // Extract the real user ID if it has a temp- prefix
      const actualUserId = userId.toString().startsWith('temp-') ? 
        userId.toString().replace('temp-', '') : 
        userId;
      
      // Find user before we remove them from UI
      const userToRemove = pendingUsers.find(user => user.id === userId);
      const userName = userToRemove ? `${userToRemove.first_name} ${userToRemove.last_name}` : 'User';
      
      // Optimistic UI update - remove the user immediately
      removeUser(userId);
      
      // Get the auth token
      const token = localStorage.getItem('token');
      
      // Make the actual API call with auth token
      const result = await makeApiCall(`/users/${actualUserId}/${action}`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (result) {
        // Show success message with user details
        setSuccessMessage(`${userName} was successfully ${action === 'approve' ? 'approved' : 'rejected'}`);
        
        // Force a refresh of pending users to ensure UI is in sync with backend
        setTimeout(() => {
          refreshUsers();
          
          // Auto clear message after 5 seconds
          setTimeout(() => {
            setSuccessMessage('');
          }, 5000);
        }, 800);
      }
    } catch (error) {
      console.error(`Error ${action}ing user:`, error);
      
      // Add the user back to the list since the operation failed
      if (userToRemove) {
        // Re-add the user that was optimistically removed
        setTimeout(() => {
          // Add back using the addUser method from our hook
          addUser(userToRemove);
        }, 100);
      }
      
      // Handle different error types
      if (error.status === 401) {
        setError(`Authentication error: ${error.message}. Please try logging out and logging back in.`);
      } else {
        setError(error.message || `Failed to ${action} user`);
      }
      
      // Clear the processing message
      setSuccessMessage('');
      
      // Refresh to ensure UI is in sync with actual database state
      setTimeout(() => {
        refreshUsers();
      }, 1000);
    }
  };

  if (error) {
    return (
      <div className="dashboard error">
        <div className="dashboard-header">
          <h1>Admin Dashboard</h1>
          <div style={{ display: 'flex', alignItems: 'center' }}>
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
        
        <div className="error-container" style={{ padding: '20px', margin: '20px 0', backgroundColor: 'var(--error-bg)', border: '1px solid var(--error-border)', borderRadius: '4px' }}>
          <h3>Error Loading Users</h3>
          <p>{error}</p>
          <div style={{ display: 'flex', gap: '10px', marginTop: '15px' }}>
            <button 
              onClick={refreshUsers}
              className="theme-toggle"
            >
              <span style={{ marginRight: '5px' }}>↻</span>
              Try Again
            </button>
            
            {error.includes('Authentication') && (
              <button 
                onClick={handleLogout}
                className="reject-btn"
              >
                Logout & Retry
              </button>
            )}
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
      </div>
    );
  }

  // handleLogout is now defined at the top

  return (
    <div className="dashboard admin-dashboard">
      <div className="dashboard-header">
        <h1>Admin Dashboard</h1>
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
      
      {successMessage && (
        <div className="success-message" style={{ 
          padding: '10px 15px', 
          backgroundColor: successMessage.includes('Processing') ? 'var(--info-bg, #e8f4fd)' : 'var(--success-bg, #e6f5eb)', 
          color: successMessage.includes('Processing') ? 'var(--info-text, #0a58ca)' : 'var(--success-text, #0f5132)',
          border: `1px solid ${successMessage.includes('Processing') ? 'var(--info-border, #b6dfff)' : 'var(--success-border, #c3e6cb)'}`,
          borderRadius: '4px',
          marginBottom: '20px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between'
        }}>
          <div>
            {successMessage.includes('Processing') ? 
              <span style={{ marginRight: '10px' }}>⏳</span> : 
              <span style={{ marginRight: '10px' }}>✅</span>
            }
            {successMessage}
          </div>
          <button 
            onClick={() => setSuccessMessage('')} 
            style={{ 
              background: 'none', 
              border: 'none', 
              cursor: 'pointer',
              fontSize: '16px',
              color: 'inherit',
              padding: '0 5px'
            }}
          >
            ×
          </button>
        </div>
      )}

      <section className="pending-users">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <h2>Pending Users</h2>
            {newUsersCount > 0 && (
              <span style={{ 
                backgroundColor: '#ff6b6b',
                color: 'white',
                borderRadius: '12px',
                padding: '2px 8px',
                fontSize: '0.8rem',
                fontWeight: 'bold',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}>
                {newUsersCount} new
              </span>
            )}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div className="last-updated">
              <span className="pulse"></span>
              <span>Last updated: {new Date(lastUpdate).toLocaleTimeString()}</span>
            </div>
            <button 
              onClick={refreshUsers}
              className={`update-btn ${usersLoading ? 'updating' : ''}`}
            >
              <span className="update-icon">↻</span>
              {usersLoading ? 'Updating...' : 'Refresh'}
            </button>
          </div>
        </div>
        
        {usersLoading && (
          <div style={{ textAlign: 'center', padding: '20px' }}>
            Loading users...
          </div>
        )}
        
        {!usersLoading && pendingUsers.length === 0 ? (
          <p>No pending users</p>
        ) : (
          <table className="users-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Phone</th>
                <th>Role</th>
                <th>Registration Date</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {pendingUsers.map(user => (
                <tr key={user.id} className={(user.id.toString().startsWith('temp-') || user.isNew === true) ? 'user-row new-user' : 'user-row'}>
                  <td className="name-cell">
                    {(user.id.toString().startsWith('temp-') || user.isNew === true) && <span className="new-badge">NEW</span>}
                    <span>{`${user.first_name} ${user.last_name}`}</span>
                  </td>
                  <td>{user.email}</td>
                  <td>{user.phone}</td>
                  <td>{user.role_name}</td>
                  <td>{formatDate(user.registration_date || user.created_at)}</td>
                  <td className="action-buttons">
                    <button
                      onClick={() => handleApproval(user.id, 'approve')}
                      className="approve-btn"
                    >
                      Approve
                    </button>
                    <button
                      onClick={() => handleApproval(user.id, 'reject')}
                      className="reject-btn"
                    >
                      Reject
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
      
    </div>
  );
}

export default AdminDashboard;