import { useState, useEffect, useCallback } from 'react';
import { useWebSocket, useWebSocketChannel } from './useWebSocket';
import { useAuth } from './useAuth';

/**
 * Custom hook to manage realtime notifications using WebSockets
 * 
 * @returns {Object} Notification system functionality
 */
export function useNotifications() {
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const { userData, isAuthenticated } = useAuth();
  
  // Get user ID and role for channel subscriptions
  const userId = userData?.id;
  const userRole = userData?.role;
  
  // Connect to WebSocket with auto-reconnection
  const { 
    isConnected, 
    connectionState,
    on,
    subscribe,
    unsubscribe
  } = useWebSocket({
    autoConnect: isAuthenticated,
    reconnectOnClose: true
  });

  // Subscribe to user-specific and role-specific channels
  useEffect(() => {
    if (!isConnected || !isAuthenticated) return;
    
    // Subscribe to personal channel
    if (userId) {
      subscribe(`user:${userId}`);
    }
    
    // Subscribe to role channel
    if (userRole) {
      subscribe(`role:${userRole}`);
      
      // Admins and super_admins get special notifications
      if (['admin', 'super_admin'].includes(userRole)) {
        subscribe('admin:notifications');
      }
    }
    
    // Clean up subscriptions
    return () => {
      if (userId) unsubscribe(`user:${userId}`);
      if (userRole) {
        unsubscribe(`role:${userRole}`);
        if (['admin', 'super_admin'].includes(userRole)) {
          unsubscribe('admin:notifications');
        }
      }
    };
  }, [isConnected, isAuthenticated, userId, userRole, subscribe, unsubscribe]);

  // Handle incoming notification messages
  useEffect(() => {
    if (!isConnected) return;
    
    // Handle notifications from any channel
    const handleNotification = (message) => {
      // Check if message is a notification type
      if (['user_registered', 'user_approved', 'user_rejected', 
           'account_status', 'notification'].includes(message.type)) {
        
        const newNotification = {
          id: `notification-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
          timestamp: message.timestamp || new Date().toISOString(),
          title: message.title || getDefaultTitle(message.type),
          message: message.message || getDefaultMessage(message),
          type: message.type,
          read: false,
          data: message.data
        };
        
        // Add notification to the list
        setNotifications(prev => {
          const updated = [newNotification, ...prev];
          // Keep only the last 100 notifications
          return updated.slice(0, 100);
        });
        
        // Increment unread count
        setUnreadCount(prev => prev + 1);
        
        // Play sound if enabled
        playNotificationSound();
        
        // Show browser notification if allowed
        showBrowserNotification(newNotification);
      }
    };
    
    // Register message handlers
    const unregisterHandlers = [
      on('message', handleNotification),
      // Also listen for specific notification types
      on('notification', handleNotification),
      on('user_registered', handleNotification),
      on('user_approved', handleNotification),
      on('user_rejected', handleNotification),
      on('account_status', handleNotification),
    ];
    
    // Clean up handlers
    return () => {
      unregisterHandlers.forEach(unregister => unregister());
    };
  }, [isConnected, on]);
  
  // Mark notifications as read
  const markAsRead = useCallback((notificationId) => {
    if (!notificationId) {
      // Mark all as read
      setNotifications(prevNotifications => 
        prevNotifications.map(notification => ({ ...notification, read: true }))
      );
      setUnreadCount(0);
    } else {
      // Mark specific notification as read
      setNotifications(prevNotifications => 
        prevNotifications.map(notification => 
          notification.id === notificationId 
            ? { ...notification, read: true } 
            : notification
        )
      );
      
      // Recalculate unread count
      setUnreadCount(prevNotifications => 
        prevNotifications.filter(n => !n.read).length
      );
    }
  }, []);
  
  // Remove a notification
  const removeNotification = useCallback((notificationId) => {
    setNotifications(prevNotifications => {
      // Get notification before removing to check if it was unread
      const notification = prevNotifications.find(n => n.id === notificationId);
      const wasUnread = notification && !notification.read;
      
      // Remove the notification
      const updated = prevNotifications.filter(n => n.id !== notificationId);
      
      // Update unread count if removing an unread notification
      if (wasUnread) {
        setUnreadCount(prev => Math.max(0, prev - 1));
      }
      
      return updated;
    });
  }, []);
  
  // Clear all notifications
  const clearNotifications = useCallback(() => {
    setNotifications([]);
    setUnreadCount(0);
  }, []);

  // Helper to get default title based on notification type
  const getDefaultTitle = (type) => {
    switch (type) {
      case 'user_registered':
        return 'New Registration';
      case 'user_approved':
        return 'Account Approved';
      case 'user_rejected':
        return 'Account Rejected';
      case 'account_status':
        return 'Account Status Update';
      default:
        return 'Notification';
    }
  };
  
  // Helper to get default message based on notification data
  const getDefaultMessage = (notification) => {
    switch (notification.type) {
      case 'user_registered':
        return notification.data
          ? `${notification.data.first_name} ${notification.data.last_name} registered as ${notification.data.role_name || notification.data.role}`
          : 'A new user has registered';
          
      case 'user_approved':
        return notification.data
          ? `${notification.data.first_name} ${notification.data.last_name} was approved`
          : 'A user account was approved';
          
      case 'user_rejected':
        return notification.data
          ? `${notification.data.first_name} ${notification.data.last_name} was rejected`
          : 'A user account was rejected';
          
      case 'account_status':
        return notification.status === 'approved'
          ? 'Your account has been approved!'
          : 'Your account status has been updated';
          
      default:
        return notification.message || 'You have a new notification';
    }
  };
  
  // Play notification sound
  const playNotificationSound = () => {
    try {
      // Simple beep sound
      const audioContext = new (window.AudioContext || window.webkitAudioContext)();
      const oscillator = audioContext.createOscillator();
      const gainNode = audioContext.createGain();
      
      oscillator.connect(gainNode);
      gainNode.connect(audioContext.destination);
      
      oscillator.type = 'sine';
      oscillator.frequency.value = 800;
      gainNode.gain.value = 0.1;
      
      oscillator.start();
      gainNode.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + 0.5);
      oscillator.stop(audioContext.currentTime + 0.5);
    } catch (error) {
      console.warn('Unable to play notification sound', error);
    }
  };
  
  // Show browser notification
  const showBrowserNotification = (notification) => {
    if (!('Notification' in window)) return;
    
    if (Notification.permission === 'granted') {
      new Notification(notification.title, {
        body: notification.message,
        icon: '/favicon.ico'
      });
    } else if (Notification.permission !== 'denied') {
      Notification.requestPermission();
    }
  };

  // Request browser notification permission
  const requestNotificationPermission = async () => {
    if (!('Notification' in window)) return false;
    
    if (Notification.permission === 'granted') {
      return true;
    } else if (Notification.permission !== 'denied') {
      const permission = await Notification.requestPermission();
      return permission === 'granted';
    }
    
    return false;
  };

  return {
    notifications,
    unreadCount,
    isConnected,
    connectionState,
    markAsRead,
    removeNotification,
    clearNotifications,
    requestNotificationPermission
  };
}

export default useNotifications;