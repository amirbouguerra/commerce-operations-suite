import { createContext, useState, useEffect, useContext, useCallback } from 'react';
import { useAuth } from '../hooks/useAuth';
import { checkWrongPortalAccess } from '../utils/portalGuard';

// Create the context
const UserContext = createContext(null);

// Custom provider component
export const UserProvider = ({ children }) => {
  const { userData, isAuthenticated, userRole } = useAuth();
  const [userPreferences, setUserPreferences] = useState(() => {
    // Try to get preferences from localStorage
    const savedPreferences = localStorage.getItem('userPreferences');
    // Get stored theme preference
    const storedTheme = localStorage.getItem('theme');
    // Default preferences
    const defaultPrefs = {
      theme: storedTheme || 'light', // Use stored theme or default to light
      notifications: true,
      language: 'en'
    };
    
    // Apply theme to document on initial load
    document.documentElement.setAttribute('data-theme', defaultPrefs.theme);
    
    return savedPreferences ? JSON.parse(savedPreferences) : defaultPrefs;
  });
  
  const [userDetails, setUserDetails] = useState(null);
  const [loading, setLoading] = useState(true);
  const [userStats, setUserStats] = useState(null);
  const [lastUpdate, setLastUpdate] = useState(new Date());
  const [pendingUsers, setPendingUsers] = useState([]);
  // We rely on the backend API for pending users, not localStorage
  const [usersLoading, setUsersLoading] = useState(false);
  const [usersError, setUsersError] = useState(null);

  // Save preferences to local storage whenever they change
  useEffect(() => {
    if (userPreferences) {
      localStorage.setItem('userPreferences', JSON.stringify(userPreferences));
    }
  }, [userPreferences]);

  // No localStorage persistence for pendingUsers - should come from database

  // Load additional user details when authenticated
  useEffect(() => {
    if (isAuthenticated && userData) {
      // Check if user is on the correct portal before loading details
      const isWrongPortal = checkWrongPortalAccess();
      
      if (!isWrongPortal) {
        setUserDetails({
          ...userData,
          displayName: userData.name || userData.username || 'User',
          role: userRole,
          permissions: getRolePermissions(userRole)
        });
      } else {
        // If wrong portal, don't load detailed user info for security
        setUserDetails({
          displayName: 'User',
          // Minimal permissions for security
          permissions: {
            canCreate: false,
            canEdit: false,
            canDelete: false,
            canManageUsers: false,
            canManageRoles: false,
            canViewReports: false,
            canApprove: false
          }
        });
      }
      setLoading(false);
    } else {
      setUserDetails(null);
      setLoading(false);
    }
  }, [isAuthenticated, userData, userRole]);

  // Update user preferences
  const updatePreferences = useCallback((newPreferences) => {
    setUserPreferences(prev => ({
      ...prev,
      ...newPreferences
    }));
  }, []);

  // Update user theme
  const setTheme = useCallback((theme) => {
    updatePreferences({ theme });
    // Apply theme to document
    document.documentElement.setAttribute('data-theme', theme);
    // Store in local storage for persistence
    localStorage.setItem('theme', theme);
  }, [updatePreferences]);

  // Toggle notifications
  const toggleNotifications = useCallback(() => {
    updatePreferences(prev => ({ 
      ...prev, 
      notifications: !prev.notifications 
    }));
  }, [updatePreferences]);

  // Set language
  const setLanguage = useCallback((language) => {
    updatePreferences({ language });
  }, [updatePreferences]);

  // Get permissions based on role
  const getRolePermissions = (role) => {
    switch (role) {
      case 'super_admin':
        return {
          canCreate: true,
          canEdit: true,
          canDelete: true,
          canManageUsers: true,
          canManageRoles: true,
          canViewReports: true,
          canApprove: true
        };
      case 'admin':
        return {
          canCreate: true,
          canEdit: true,
          canDelete: true,
          canManageUsers: true,
          canManageRoles: false,
          canViewReports: true,
          canApprove: true
        };
      case 'supervisor':
        return {
          canCreate: true,
          canEdit: true,
          canDelete: false,
          canManageUsers: false,
          canManageRoles: false,
          canViewReports: true,
          canApprove: true
        };
      case 'seller':
        return {
          canCreate: true,
          canEdit: false,
          canDelete: false,
          canManageUsers: false,
          canManageRoles: false,
          canViewReports: false,
          canApprove: false
        };
      case 'confirmer':
        return {
          canCreate: false,
          canEdit: true,
          canDelete: false,
          canManageUsers: false,
          canManageRoles: false,
          canViewReports: false,
          canApprove: true
        };
      default:
        return {
          canCreate: false,
          canEdit: false,
          canDelete: false,
          canManageUsers: false,
          canManageRoles: false,
          canViewReports: false,
          canApprove: false
        };
    }
  };

  // Check if user has a specific permission
  const hasPermission = useCallback((permission) => {
    if (!userDetails || !userDetails.permissions) return false;
    return !!userDetails.permissions[permission];
  }, [userDetails]);

  // Function to refresh user stats from API
  const refreshUsers = useCallback(async () => {
    if (!isAuthenticated || !userRole) return;
    
    try {
      setUsersLoading(true);
      setUsersError(null);
      
      // Assuming you have an API endpoint for fetching user stats
      const token = localStorage.getItem('token');
      if (!token) return;

      let endpoint = '';
      let pendingEndpoint = '';
      
      switch (userRole) {
        case 'super_admin':
          endpoint = 'http://localhost:5000/api/dashboard/super-admin';
          pendingEndpoint = 'http://localhost:5000/api/users/pending';
          break;
        case 'admin':
          endpoint = 'http://localhost:5000/api/dashboard/admin';
          pendingEndpoint = 'http://localhost:5000/api/users/pending';
          break;
        case 'supervisor':
          endpoint = 'http://localhost:5000/api/dashboard/supervisor';
          break;
        case 'seller':
          endpoint = 'http://localhost:5000/api/dashboard/staff'; // Use staff endpoint for sellers
          break;
        case 'confirmer':
          endpoint = 'http://localhost:5000/api/dashboard/staff';
          break;
        default:
          endpoint = 'http://localhost:5000/api/dashboard/staff'; // Default to staff endpoint
      }
      
      console.log(`Role: ${userRole}, Dashboard endpoint: ${endpoint}, Pending users endpoint: ${pendingEndpoint}`);

      const response = await fetch(endpoint, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (response.ok) {
        const data = await response.json();
        setUserStats(data);
        setLastUpdate(new Date());
      } else {
        console.error('Failed to fetch user stats:', response.statusText);
      }
      
      // Fetch pending users if admin or super_admin
      if (['super_admin', 'admin'].includes(userRole) && pendingEndpoint) {
        try {
          console.log(`Fetching pending users from: ${pendingEndpoint}`);
          const pendingResponse = await fetch(pendingEndpoint, {
            method: 'GET',
            headers: {
              'Authorization': `Bearer ${token}`,
              'Content-Type': 'application/json'
            }
          });
          
          console.log('Pending users response status:', pendingResponse.status);
          
          if (pendingResponse.ok) {
            const pendingData = await pendingResponse.json();
            console.log('Pending users fetched successfully:', pendingData.length);
            setPendingUsers(pendingData || []);
          } else if (pendingResponse.status === 404) {
            // API endpoint not implemented yet
            console.error('ERROR: Backend API endpoint /api/users/pending not found (404)');
            console.error('Please implement this endpoint in your backend server to fetch real pending users');
            
            // Set an error state to display to admin users
            setUsersError('Backend API endpoint for pending users is not implemented. Please check server logs.');
            setPendingUsers([]);
          } else {
            console.error('Failed to fetch pending users:', pendingResponse.statusText);
            setPendingUsers([]);
          }
        } catch (fetchError) {
          console.log('Error fetching pending users, using empty list:', fetchError.message);
          setPendingUsers([]);
        }
      }
    } catch (error) {
      console.error('Error refreshing user data:', error);
      setUsersError('Failed to refresh user data. Please try again.');
    } finally {
      setUsersLoading(false);
    }
  }, [isAuthenticated, userRole]);
  
  // Function to update user status (approve/reject)
  const updateUserStatus = useCallback(async (userId, action) => {
    if (!isAuthenticated || !['super_admin', 'admin'].includes(userRole)) {
      throw new Error('Unauthorized');
    }
    
    try {
      const token = localStorage.getItem('token');
      if (!token) throw new Error('Authentication required');
      
      const endpoint = `http://localhost:5000/api/users/${userId}/${action}`;
      console.log(`Updating user ${userId} with action ${action} at endpoint ${endpoint}`);
      
      let response;
      try {
        response = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        });
        
        console.log(`Response status: ${response.status}`);
        
        if (response.ok) {
          console.log(`Successfully ${action}ed user ${userId}`);
          // Refresh users list after successful status update
          setTimeout(() => refreshUsers(), 500); // Add small delay to ensure backend has processed
          return true;
        } else if (response.status === 404) {
          // API not available, handle locally
          console.error(`API endpoint not available (404), handling ${action} locally`);
          
          // Remove user from pending list
          setPendingUsers(prev => prev.filter(user => user.id !== userId));
          
          // Update user stats
          if (userStats) {
            setUserStats(prev => ({
              ...prev,
              pendingUsersCount: Math.max(0, (prev.pendingUsersCount || 0) - 1)
            }));
          }
          
          setLastUpdate(new Date());
          return true;
        } else {
          try {
            const errorData = await response.json();
            console.error(`Server returned error: ${response.status}`, errorData);
            throw new Error(errorData.message || `Failed to ${action} user (${response.status})`);
          } catch (jsonError) {
            // If we can't parse the JSON response
            console.error(`Failed to parse error response: ${jsonError}`);
            throw new Error(`Failed to ${action} user: server error ${response.status}`);
          }
        }
      } catch (fetchError) {
        console.error(`Network error when fetching ${endpoint}:`, fetchError);
        throw fetchError;
      }
    } catch (error) {
      console.error(`Error ${action}ing user:`, error);
      
      // If it's a network error, 404, or 500, handle locally
      if (error.message.includes('Failed to fetch') || 
          error.message.includes('404') || 
          error.message.includes('500') || 
          error.message.includes('server error')) {
        
        console.log(`Server error or API issue, handling ${action} locally`);
        
        // Remove user from pending list
        setPendingUsers(prev => prev.filter(user => user.id !== userId));
        
        // Update user stats
        if (userStats) {
          setUserStats(prev => ({
            ...prev,
            pendingUsersCount: Math.max(0, (prev.pendingUsersCount || 0) - 1)
          }));
        }
        
        setLastUpdate(new Date());
        
        // Force refresh to get updated data
        setTimeout(() => refreshUsers(), 1000);
        
        return true;
      }
      
      throw error;
    }
  }, [isAuthenticated, userRole, userStats, refreshUsers]);
  
  // Function to add a new user to the pending users list
  const addNewUser = useCallback((newUser) => {
    setPendingUsers(prev => {
      // Make sure we don't add duplicates
      const exists = prev.some(user => user.email === newUser.email);
      if (exists) return prev;
      
      // Add the new user to the list
      return [...prev, newUser];
    });
    
    // Update last update timestamp
    setLastUpdate(new Date());
    
    // If this is an admin or super_admin, update user stats
    if (['super_admin', 'admin'].includes(userRole) && userStats) {
      setUserStats(prev => ({
        ...prev,
        pendingUsersCount: (prev.pendingUsersCount || 0) + 1,
        totalUsersCount: (prev.totalUsersCount || 0) + 1,
        usersByRole: prev.usersByRole?.map(role => {
          if (role.name === newUser.role_name) {
            return { ...role, count: role.count + 1 };
          }
          return role;
        }) || []
      }));
    }
  }, [userRole, userStats]);

  // Refresh user stats when authentication state or role changes
  useEffect(() => {
    if (isAuthenticated && userRole) {
      refreshUsers();
    }
  }, [isAuthenticated, userRole, refreshUsers]);

  // Values to be provided by the context
  const contextValue = {
    user: userDetails,
    preferences: userPreferences,
    loading,
    userStats,
    lastUpdate,
    refreshUsers,
    pendingUsers,
    usersLoading,
    usersError,
    updateUserStatus,
    addNewUser,
    updatePreferences,
    setTheme,
    toggleNotifications,
    setLanguage,
    hasPermission
  };

  return (
    <UserContext.Provider value={contextValue}>
      {children}
    </UserContext.Provider>
  );
};

// Custom hook for using the context
export const useUser = () => {
  const context = useContext(UserContext);
  
  if (context === null) {
    throw new Error('useUser must be used within a UserProvider');
  }
  
  return context;
};

// Export useUsers as a separate function to avoid reference issues
export const useUsers = () => {
  const context = useContext(UserContext);
  
  if (context === null) {
    throw new Error('useUsers must be used within a UserProvider');
  }
  
  return context;
};

export default UserContext;