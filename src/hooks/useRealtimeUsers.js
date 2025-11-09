import { useState, useEffect, useCallback } from 'react';
import { useAuth } from './useAuth';
import { makeApiCall } from '../utils/api';

/**
 * Custom hook for real-time user management
 * Provides real-time updates for users (currently using polling)
 * Only accessible by admin and super_admin roles
 * 
 * @param {string} initialFetchUrl - API endpoint to fetch users from
 * @param {number} pollingInterval - Milliseconds between polls (default: 5000ms)
 * @returns {Object} Users data and management functions
 */
export function useRealtimeUsers(initialFetchUrl = '/users/pending', pollingInterval = 5000) {
  const { authUser } = useAuth();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);

  // Security check - ensure only admins/super_admins can use this hook
  if (!authUser || (authUser.role !== 'admin' && authUser.role !== 'super_admin')) {
    console.error('Unauthorized access attempt to useRealtimeUsers hook');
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

  // Data sanitization helper
  const sanitizeUser = useCallback((userData) => {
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
  }, []);

  // Initial data fetch function
  const fetchUsers = useCallback(async () => {
    try {
      setLoading(true);
      // Get the auth token from localStorage
      const token = localStorage.getItem('token');
      
      if (!token) {
        throw new Error('Authentication token not found. Please log in again.');
      }
      
      const data = await makeApiCall(initialFetchUrl, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`
        }
      });
      
      if (Array.isArray(data)) {
        // Process and sanitize users with proper date handling
        const processedUsers = data.map(user => {
          const sanitizedUser = sanitizeUser(user);
          
          // Ensure we have a valid registration_date
          if (!sanitizedUser.registration_date && sanitizedUser.created_at) {
            sanitizedUser.registration_date = sanitizedUser.created_at;
          } else if (!sanitizedUser.registration_date) {
            sanitizedUser.registration_date = new Date().toISOString();
          }
          
          return sanitizedUser;
        });
        
        // Create a map to track users by their actual ID
        const userMap = new Map();
        const deduplicationMap = new Map();
        
        // First pass: Identify temp IDs and their actual counterparts
        processedUsers.forEach(user => {
          const userId = String(user.id);
          if (userId.startsWith('temp-')) {
            const actualId = userId.replace('temp-', '');
            deduplicationMap.set(actualId, userId);
          }
          userMap.set(userId, user);
        });
        
        // Create the final filtered array with no duplicates
        const uniqueUsers = [];
        const includedActualIds = new Set();
        
        // Process all users in the map
        for (const [id, user] of userMap.entries()) {
          const isTemp = id.startsWith('temp-');
          const actualId = isTemp ? id.replace('temp-', '') : id;
          
          // Skip if we already included this user (either temp or normal version)
          if (includedActualIds.has(actualId)) continue;
          
          // Always include the user once
          uniqueUsers.push(user);
          includedActualIds.add(actualId);
        }
        
        // Sort by registration date (newest first)
        uniqueUsers.sort((a, b) => {
          const dateA = a.registration_date || a.created_at || Date.now();
          const dateB = b.registration_date || b.created_at || Date.now();
          
          try {
            return new Date(dateB).getTime() - new Date(dateA).getTime();
          } catch (e) {
            return 0; // Equal if dates can't be parsed
          }
        });
        
        setUsers(uniqueUsers);
        setLastUpdated(new Date());
      } else {
        throw new Error('Invalid data format received');
      }
      
      setError(null);
    } catch (err) {
      console.error('Failed to fetch users:', err);
      
      // Handle specific error types
      if (err.status === 401) {
        setError('Authentication error. Your session may have expired. Please log in again.');
      } else {
        setError(`Failed to fetch users: ${err.message || 'Unknown error'}`);
      }
    } finally {
      setLoading(false);
    }
  }, [initialFetchUrl, sanitizeUser]);

  // Initial fetch
  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  // Set up polling for real-time updates
  useEffect(() => {
    // Skip if still loading initial data
    if (loading) return;
    
    // Track consecutive errors to implement backoff
    let consecutiveErrors = 0;
    let currentInterval = pollingInterval;

    const intervalId = setInterval(async () => {
      try {
        // Get the auth token from localStorage for each request
        const token = localStorage.getItem('token');
        
        // Check if we have a token before making the request
        if (!token) {
          console.error('Missing auth token for API request');
          setError('Authentication error. Please log in again.');
          clearInterval(intervalId);
          return;
        }
        
        const data = await makeApiCall(initialFetchUrl, {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${token}`
          }
        });
        
        // Reset error state and counter on successful request
        if (error) setError(null);
        consecutiveErrors = 0;
        
        if (Array.isArray(data)) {
          // Check for new or updated users
          const currentIds = new Set(users.map(user => user.id));
          const updatedUsers = [];
          
          // Process all users from the response
          data.forEach(user => {
            let sanitizedUser = sanitizeUser(user);
            
            // Normalize ID to string for comparison
            const userId = String(user.id);
            const tempUserId = `temp-${userId}`;
            
            // Check if this is a new user (neither normal ID nor temp ID exists)
            const isNewUser = !currentIds.has(userId) && !currentIds.has(tempUserId);
            
            if (isNewUser) {
              // Mark new users with the temp prefix
              sanitizedUser = {
                ...sanitizedUser,
                id: tempUserId,
                isNew: true
              };
              updatedUsers.push(sanitizedUser);
            } else {
              // Find the existing user (either by normal ID or temp ID)
              const existingUser = users.find(u => 
                String(u.id) === userId || String(u.id) === tempUserId
              );
              
              // Only update if something changed
              if (existingUser) {
                // Keep the same ID format (temp or normal) as before
                sanitizedUser.id = existingUser.id;
                
                // Compare without considering the ID field
                const existingWithoutId = {...existingUser};
                const newWithoutId = {...sanitizedUser};
                delete existingWithoutId.id;
                delete newWithoutId.id;
                
                const hasChanged = JSON.stringify(newWithoutId) !== JSON.stringify(existingWithoutId);
                
                if (hasChanged) {
                  updatedUsers.push(sanitizedUser);
                }
              }
            }
          });
          
          // If we have new or updated users, update the state
          if (updatedUsers.length > 0 || data.length !== users.length) {
            setUsers(prevUsers => {
              // Create a map to track real IDs that have temp versions
              const deduplicationMap = new Map();
              const userMap = new Map();
              
              // First, process existing users and build our maps
              prevUsers.forEach(user => {
                const userId = String(user.id);
                // If this is a temp ID, record in the deduplication map
                if (userId.startsWith('temp-')) {
                  const actualId = userId.replace('temp-', '');
                  deduplicationMap.set(actualId, userId);
                }
                userMap.set(userId, user);
              });
              
              // Process updated users, ensuring we don't have duplicates
              updatedUsers.forEach(user => {
                const userId = String(user.id);
                // If this is a new user and we're receiving a non-temp ID,
                // check if we already have a temp version of this user
                if (!userId.startsWith('temp-') && deduplicationMap.has(userId)) {
                  // We have a temp version - remove the temp version
                  const tempId = deduplicationMap.get(userId);
                  userMap.delete(tempId);
                  deduplicationMap.delete(userId);
                }
                userMap.set(userId, user);
              });
              
              // Generate a list of unique IDs to keep from the response
              const responseIdSet = new Set();
              data.forEach(user => {
                const id = String(user.id);
                responseIdSet.add(id);
              });
              
              // Create the final filtered array
              const filteredUsers = [];
              const includedActualIds = new Set();
              
              // Process all users in the map
              for (const [id, user] of userMap.entries()) {
                const isTemp = id.startsWith('temp-');
                const actualId = isTemp ? id.replace('temp-', '') : id;
                
                // Skip if we already included this user (either temp or normal version)
                if (includedActualIds.has(actualId)) continue;
                
                // Only include users that are still in the response or temp versions of them
                if (responseIdSet.has(actualId)) {
                  filteredUsers.push(user);
                  includedActualIds.add(actualId);
                }
              }
              
              // Sort by date, with newest first
              return filteredUsers.sort((a, b) => {
                try {
                  const dateA = new Date(a.registration_date || a.created_at || Date.now());
                  const dateB = new Date(b.registration_date || b.created_at || Date.now());
                  return dateB - dateA;
                } catch (e) {
                  return 0;
                }
              });
            });
            
            setLastUpdated(new Date());
          }
        }
      } catch (err) {
        console.error('Failed to poll for users:', err);
        
        // Implement exponential backoff for consecutive errors
        consecutiveErrors++;
        
        // Update error state after multiple consecutive failures
        // but avoid disrupting the UI for temporary network issues
        if (consecutiveErrors >= 3) {
          setError(`Failed to update users: ${err.message || 'Network error'}`);
          
          // Slow down polling after multiple failures
          if (consecutiveErrors >= 5) {
            clearInterval(intervalId);
            
            // Restart polling with increased interval
            currentInterval = Math.min(30000, currentInterval * 2);
            setTimeout(() => {
              // Force a refresh with the current token
              fetchUsers();
            }, currentInterval);
            
            console.warn(`Polling slowed down to ${currentInterval/1000}s due to errors`);
          }
        }
      }
    }, currentInterval);

    return () => clearInterval(intervalId);
  }, [users, loading, initialFetchUrl, sanitizeUser, pollingInterval]);

  // Public methods with permission checks
  const addUser = useCallback((newUser) => {
    if (!authUser || (authUser.role !== 'admin' && authUser.role !== 'super_admin')) {
      console.error('Unauthorized attempt to add user');
      return;
    }
    
    const sanitizedUser = sanitizeUser(newUser);
    
    // Check if the user should be marked as new with a temp ID
    const userId = String(sanitizedUser.id);
    if (!userId.startsWith('temp-') && !sanitizedUser.isNew) {
      // Mark new users with a temp ID
      sanitizedUser.id = `temp-${userId}`;
      sanitizedUser.isNew = true;
    }
    
    setUsers(prevUsers => {
      // Check if user already exists (either with regular or temp ID)
      const actualId = userId.startsWith('temp-') ? userId.replace('temp-', '') : userId;
      const tempId = userId.startsWith('temp-') ? userId : `temp-${userId}`;
      
      // Remove any duplicates before adding
      const filteredUsers = prevUsers.filter(user => {
        const existingId = String(user.id);
        const existingActualId = existingId.startsWith('temp-') ? existingId.replace('temp-', '') : existingId;
        return existingActualId !== actualId;
      });
      
      return [...filteredUsers, sanitizedUser];
    });
    
    setLastUpdated(new Date());
  }, [authUser, sanitizeUser]);
  
  const updateUser = useCallback((id, updatedData) => {
    if (!authUser || (authUser.role !== 'admin' && authUser.role !== 'super_admin')) {
      console.error('Unauthorized attempt to update user');
      return;
    }
    
    setUsers(prevUsers => {
      // Convert ID to string for comparison
      const targetId = String(id);
      const targetIdWithoutPrefix = targetId.startsWith('temp-') ? targetId.replace('temp-', '') : targetId;
      const targetTempId = targetId.startsWith('temp-') ? targetId : `temp-${targetId}`;
      
      return prevUsers.map(user => {
        // Check for both regular ID and temp ID
        const userId = String(user.id);
        if (userId === targetId || 
            userId === targetIdWithoutPrefix || 
            userId === targetTempId) {
          // Keep the same ID format as the user had before
          return { ...user, ...sanitizeUser({id: user.id, ...updatedData}) };
        }
        return user;
      });
    });
    setLastUpdated(new Date());
  }, [authUser, sanitizeUser]);
  
  const removeUser = useCallback((id) => {
    if (!authUser || (authUser.role !== 'admin' && authUser.role !== 'super_admin')) {
      console.error('Unauthorized attempt to remove user');
      return;
    }
    
    setUsers(prevUsers => {
      // Convert ID to string for comparison
      const targetId = String(id);
      const targetIdWithoutPrefix = targetId.startsWith('temp-') ? targetId.replace('temp-', '') : targetId;
      const targetTempId = targetId.startsWith('temp-') ? targetId : `temp-${targetId}`;
      
      // Remove both regular ID and temp ID versions
      return prevUsers.filter(user => {
        const userId = String(user.id);
        return userId !== targetId && 
               userId !== targetIdWithoutPrefix && 
               userId !== targetTempId;
      });
    });
    setLastUpdated(new Date());
  }, [authUser]);

  // Manual refresh function
  const refreshUsers = useCallback(() => {
    // Reset any previous errors when manually refreshing
    setError(null);
    return fetchUsers();
  }, [fetchUsers]);
  
  // Return immutable data
  return { 
    users: Object.freeze([...users]), 
    loading, 
    error, 
    lastUpdated,
    addUser, 
    updateUser, 
    removeUser,
    refreshUsers
  };
}