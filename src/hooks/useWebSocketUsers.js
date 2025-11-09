import { useState, useEffect, useCallback } from 'react';
import { useWebSocketChannel } from './useWebSocket';
import { useAuth } from './useAuth';
import { makeApiCall } from '../utils/api';

/**
 * Custom hook for real-time user management using WebSockets
 * Replaces the polling-based approach with WebSocket subscriptions
 * 
 * @param {string} userType - Type of users to monitor ('pending', 'active', 'all')
 * @returns {Object} Users data and management functions
 */
export function useWebSocketUsers(userType = 'pending') {
  const { authUser, isAuthenticated } = useAuth();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);

  // Determine the correct channel based on user type
  const channel = userType === 'pending' ? 'users:pending' : 'users:all';
  
  // Subscribe to WebSocket channel for realtime updates
  const { 
    isConnected,
    lastChannelMessage,
    connectionState
  } = useWebSocketChannel(channel, {
    autoConnect: isAuthenticated && 
                (authUser?.role === 'admin' || authUser?.role === 'super_admin'),
    keepHistory: false  // We don't need to keep message history
  });

  // Security check - ensure only admins/super_admins can use this hook
  if (!authUser || (authUser.role !== 'admin' && authUser.role !== 'super_admin')) {
    console.error('Unauthorized access attempt to useWebSocketUsers hook');
    return {
      users: [],
      loading: false,
      error: 'Unauthorized access',
      lastUpdated: null,
      addUser: () => console.error('Unauthorized'),
      updateUser: () => console.error('Unauthorized'),
      removeUser: () => console.error('Unauthorized'),
      refreshUsers: () => console.error('Unauthorized')
    };
  }

  // Initial data fetch
  const fetchUsers = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      
      // Get the auth token from localStorage
      const token = localStorage.getItem('token');
      
      if (!token) {
        throw new Error('Authentication token not found. Please log in again.');
      }
      
      // Determine which API endpoint to use based on userType (without /api prefix - that gets added in makeApiCall)
      const endpoint = userType === 'pending' ? '/users/pending' : 
                       userType === 'active' ? '/users/active' : '/users/all';
      
      try {
        const data = await makeApiCall(endpoint, {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${token}`
          }
        });
        
        if (Array.isArray(data)) {
          // Process users
          const processedUsers = data.map(sanitizeUser);
          
          // Sort by registration date (newest first)
          processedUsers.sort((a, b) => {
            const dateA = a.registration_date || a.created_at || Date.now();
            const dateB = b.registration_date || b.created_at || Date.now();
            
            try {
              return new Date(dateB).getTime() - new Date(dateA).getTime();
            } catch (e) {
              return 0; // Equal if dates can't be parsed
            }
          });
          
          setUsers(processedUsers);
          setLastUpdated(new Date());
        } else if (data && typeof data === 'object') {
          // The server returned an object but not an array
          console.log('[useWebSocketUsers] Received non-array data:', data);
          
          // Check if it's a stats object with usersByRole, etc.
          if (data.usersByRole) {
            console.log('[useWebSocketUsers] Received stats object instead of users array');
            // Keep current users, don't update
          } else {
            throw new Error('Invalid data format received: expected array of users');
          }
        } else {
          throw new Error('Invalid data format received');
        }
      } catch (apiError) {
        console.error('[useWebSocketUsers] API error:', apiError);
        
        // If we're here, the API call failed but we can still continue with WebSocket updates
        if (!users.length) {
          // Only set empty state if we have no users yet
          setUsers([]);
        }
        // Don't throw, just log the error and continue with WebSocket functionality
      }
    } catch (err) {
      console.error('Failed to fetch users:', err);
      
      // Handle specific error types
      if (err.status === 401) {
        setError('Authentication error. Your session may have expired. Please log in again.');
      } else if (err.status === 404) {
        console.warn('[useWebSocketUsers] API endpoint not found. This may be expected for new installations.');
        // Don't set error for 404, just log it - we'll rely on WebSocket updates instead
      } else {
        // Don't fail completely on error, set a user-friendly message
        setError('Could not load initial user data. Real-time updates will still work.');
        
        // Log detailed error for debugging
        console.warn('[useWebSocketUsers] Error details:', err);
      }
    } finally {
      setLoading(false);
    }
  }, [userType, users.length]);

  // Initial fetch
  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  // Process WebSocket messages for realtime updates
  useEffect(() => {
    if (!lastChannelMessage) return;
    
    try {
      // Enhanced logging for debugging
      console.log(`[useWebSocketUsers] Received channel message for ${channel}:`, lastChannelMessage);
      
      // Process different action types - support both action and type fields
      const { type, action, data } = lastChannelMessage;
      
      // Handle messages with 'add' action (for backward compatibility)
      if (action === 'add' && data) {
        console.log('[useWebSocketUsers] Processing add action:', data);
        
        // Process regardless of message type for 'add' actions
        if (userType === 'pending' || userType === 'all') {
          const sanitizedUser = sanitizeUser(data);
          
          setUsers(prevUsers => {
            // Check if user already exists
            const exists = prevUsers.some(user => user.id === sanitizedUser.id);
            if (exists) return prevUsers;
            
            console.log('[useWebSocketUsers] Adding new user to list:', sanitizedUser);
            
            // Add to front of list (newest first)
            const newUsers = [sanitizedUser, ...prevUsers];
            return newUsers;
          });
          
          setLastUpdated(new Date());
        }
        return; // Exit early after processing 'add' action
      }
      
      // Standard type-based processing
      switch (type) {
        case 'user_registered':
          if (userType === 'pending' || userType === 'all') {
            // Add new user to the list
            if (data) {
              console.log('[useWebSocketUsers] Processing user_registered event:', data);
              const sanitizedUser = sanitizeUser(data);
              
              setUsers(prevUsers => {
                // Check if user already exists
                const exists = prevUsers.some(user => user.id === sanitizedUser.id);
                if (exists) return prevUsers;
                
                console.log('[useWebSocketUsers] Adding new registered user to list:', sanitizedUser);
                
                // Add to front of list (newest first)
                const newUsers = [sanitizedUser, ...prevUsers];
                return newUsers;
              });
              
              setLastUpdated(new Date());
            }
          }
          break;
        
        // Handle general update action from any channel
        case action === 'update' && data?.id:
          console.log(`[useWebSocketUsers] Processing update action for user ID ${data.id}:`, data);
          
          setUsers(prevUsers => {
            // Find user to update
            const index = prevUsers.findIndex(user => user.id === data.id);
            
            if (index >= 0) {
              // Update existing user with new data
              const updatedUser = sanitizeUser({...prevUsers[index], ...data});
              console.log('[useWebSocketUsers] Updating user:', updatedUser);
              
              const newUsers = [...prevUsers];
              newUsers[index] = updatedUser;
              return newUsers;
            }
            return prevUsers;
          });
          
          setLastUpdated(new Date());
          break;
          
        case 'user_approved':
          if (userType === 'pending') {
            // Remove approved user from pending list
            if (data && data.id) {
              setUsers(prevUsers => prevUsers.filter(user => user.id !== data.id));
              setLastUpdated(new Date());
            }
          } else if (userType === 'active' || userType === 'all') {
            // Add or update user in the active list
            if (data) {
              const sanitizedUser = sanitizeUser({...data, status: 'active'});
              
              setUsers(prevUsers => {
                // Check if user already exists
                const index = prevUsers.findIndex(user => user.id === sanitizedUser.id);
                
                if (index >= 0) {
                  // Update existing user
                  const newUsers = [...prevUsers];
                  newUsers[index] = sanitizedUser;
                  return newUsers;
                } else {
                  // Add new user
                  return [sanitizedUser, ...prevUsers];
                }
              });
              
              setLastUpdated(new Date());
            }
          }
          break;
          
        case 'user_rejected':
          if (data && data.id) {
            console.log(`[useWebSocketUsers] Processing user_rejected event for ID ${data.id}:`, data);
            
            // Remove from any user list
            setUsers(prevUsers => {
              console.log(`[useWebSocketUsers] Removing rejected user ${data.id} from ${userType} list`);
              return prevUsers.filter(user => user.id !== data.id);
            });
            
            setLastUpdated(new Date());
            
            // SuperAdmin dashboard needs to know which user was rejected
            if (userType === 'all') {
              // Could add additional handling here for tracking rejected users
              console.log('[useWebSocketUsers] User rejected in SuperAdmin view:', data);
            }
          }
          break;
          
        default:
          // Check for explicit actions
          if (action === 'add' && data) {
            const sanitizedUser = sanitizeUser(data);
            setUsers(prevUsers => {
              const exists = prevUsers.some(user => user.id === sanitizedUser.id);
              if (exists) return prevUsers;
              return [sanitizedUser, ...prevUsers];
            });
            setLastUpdated(new Date());
          } else if (action === 'update' && data) {
            const sanitizedUser = sanitizeUser(data);
            setUsers(prevUsers => {
              const index = prevUsers.findIndex(user => user.id === sanitizedUser.id);
              if (index === -1) return prevUsers;
              
              const newUsers = [...prevUsers];
              newUsers[index] = sanitizedUser;
              return newUsers;
            });
            setLastUpdated(new Date());
          } else if (action === 'remove' && data) {
            setUsers(prevUsers => prevUsers.filter(user => user.id !== data.id));
            setLastUpdated(new Date());
          }
      }
    } catch (error) {
      console.error('Error processing WebSocket user update:', error);
    }
  }, [lastChannelMessage, userType, channel]);

  // Data sanitization helper
  const sanitizeUser = (userData) => {
    const allowedFields = [
      'id', 'email', 'first_name', 'last_name', 'role', 'role_name', 
      'status', 'created_at', 'registration_date', 'phone', 'isNew'
    ];
    
    const sanitized = allowedFields.reduce((obj, field) => {
      if (userData[field] !== undefined) {
        obj[field] = userData[field];
      }
      return obj;
    }, {});
    
    // Preserve isNew flag from the original data
    if (userData.isNew) {
      sanitized.isNew = true;
    }
    
    // Preserve the temp- prefix in IDs if it exists
    if (userData.id && String(userData.id).startsWith('temp-')) {
      sanitized.id = userData.id;
      sanitized.isNew = true;
    }
    
    // Ensure we always have a valid date field
    if (!sanitized.registration_date && sanitized.created_at) {
      sanitized.registration_date = sanitized.created_at;
    } else if (!sanitized.created_at && sanitized.registration_date) {
      sanitized.created_at = sanitized.registration_date;
    } else if (!sanitized.created_at && !sanitized.registration_date) {
      // If neither exists, set a default date
      sanitized.registration_date = new Date().toISOString();
      sanitized.created_at = sanitized.registration_date;
    }
    
    return sanitized;
  };

  // Manually add a user (for optimistic UI updates)
  const addUser = useCallback((userData) => {
    const sanitizedUser = sanitizeUser({
      ...userData,
      isNew: true, // Mark as new for highlighting
      id: userData.id || `temp-${Date.now()}` // Use temp ID if none provided
    });
    
    setUsers(prevUsers => [sanitizedUser, ...prevUsers]);
    setLastUpdated(new Date());
  }, []);

  // Manually update a user (for optimistic UI updates)
  const updateUser = useCallback((userId, userData) => {
    setUsers(prevUsers => {
      const index = prevUsers.findIndex(user => user.id === userId);
      if (index === -1) return prevUsers;
      
      const newUsers = [...prevUsers];
      newUsers[index] = sanitizeUser({
        ...newUsers[index],
        ...userData
      });
      return newUsers;
    });
    
    setLastUpdated(new Date());
  }, []);

  // Manually remove a user (for optimistic UI updates)
  const removeUser = useCallback((userId) => {
    setUsers(prevUsers => prevUsers.filter(user => user.id !== userId));
    setLastUpdated(new Date());
  }, []);

  return {
    users,
    loading,
    error,
    lastUpdated,
    addUser,
    updateUser,
    removeUser,
    refreshUsers: fetchUsers,
    wsConnected: isConnected
  };
}