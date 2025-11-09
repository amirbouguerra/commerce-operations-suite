import React, { useState, useEffect, useRef } from 'react';
import { useNotifications } from '../../hooks/useNotifications';
import './realtime.css';

/**
 * Format a date relative to current time (e.g. "3 minutes ago")
 */
const formatRelativeTime = (dateString) => {
  try {
    const date = new Date(dateString);
    const now = new Date();
    const diffSeconds = Math.floor((now - date) / 1000);
    
    if (diffSeconds < 60) return 'Just now';
    if (diffSeconds < 3600) return `${Math.floor(diffSeconds / 60)} minutes ago`;
    if (diffSeconds < 86400) return `${Math.floor(diffSeconds / 3600)} hours ago`;
    if (diffSeconds < 604800) return `${Math.floor(diffSeconds / 86400)} days ago`;
    
    return date.toLocaleDateString();
  } catch (error) {
    return 'Unknown time';
  }
};

/**
 * NotificationsPanel component for displaying realtime notifications
 */
const NotificationsPanel = ({ onClose }) => {
  const { 
    notifications, 
    unreadCount, 
    markAsRead, 
    removeNotification, 
    clearNotifications 
  } = useNotifications();
  
  const panelRef = useRef(null);
  
  // Close panel when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (panelRef.current && !panelRef.current.contains(event.target)) {
        onClose();
      }
    };
    
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [onClose]);
  
  // Handle notification click - mark as read
  const handleNotificationClick = (id) => {
    markAsRead(id);
  };
  
  // Handle remove notification
  const handleRemove = (event, id) => {
    event.stopPropagation();
    removeNotification(id);
  };
  
  return (
    <div className="notifications-panel" ref={panelRef}>
      <div className="notifications-header">
        <span>Notifications {unreadCount > 0 && `(${unreadCount})`}</span>
        <button onClick={() => markAsRead()} className="mark-all-read">
          {unreadCount > 0 ? 'Mark all as read' : 'All read'}
        </button>
      </div>
      
      <div className="notifications-list">
        {notifications.length === 0 ? (
          <div className="no-notifications">
            No notifications
          </div>
        ) : (
          notifications.map(notification => (
            <div
              key={notification.id}
              className={`notification-item ${!notification.read ? 'unread' : ''}`}
              onClick={() => handleNotificationClick(notification.id)}
            >
              <div className="notification-title">{notification.title}</div>
              <div className="notification-message">{notification.message}</div>
              <div className="notification-time">
                {formatRelativeTime(notification.timestamp)}
                <button 
                  onClick={(e) => handleRemove(e, notification.id)}
                  className="notification-dismiss"
                  title="Dismiss"
                >
                  &times;
                </button>
              </div>
            </div>
          ))
        )}
      </div>
      
      {notifications.length > 0 && (
        <div className="notification-actions">
          <button onClick={clearNotifications}>Clear all</button>
        </div>
      )}
    </div>
  );
};

/**
 * NotificationIndicator component for showing notification count and toggling panel
 */
export const NotificationIndicator = () => {
  const [showPanel, setShowPanel] = useState(false);
  const { unreadCount, requestNotificationPermission } = useNotifications();
  
  // Request notification permissions on mount
  useEffect(() => {
    requestNotificationPermission();
  }, [requestNotificationPermission]);
  
  const togglePanel = () => {
    setShowPanel(prev => !prev);
  };
  
  return (
    <div className="notification-container">
      <div 
        className="notification-indicator" 
        onClick={togglePanel}
        title={`${unreadCount} unread notifications`}
      >
        <span className="notification-icon">🔔</span>
        {unreadCount > 0 && <span className="notification-badge">{unreadCount}</span>}
      </div>
      
      {showPanel && (
        <NotificationsPanel onClose={() => setShowPanel(false)} />
      )}
    </div>
  );
};

/**
 * ConnectionStatus component for showing WebSocket connection status
 */
export const ConnectionStatus = ({ isConnected, connectionState }) => {
  return (
    <div className="connection-status" title={`WebSocket: ${connectionState}`}>
      <span className={`status-dot ${isConnected ? 'connected' : 'disconnected'}`}></span>
      {isConnected ? 'Live' : 'Offline'}
    </div>
  );
};

export default {
  NotificationIndicator,
  ConnectionStatus
};