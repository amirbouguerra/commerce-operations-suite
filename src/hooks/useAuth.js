import { useState, useEffect, useCallback } from 'react';
import { redirectToRoleDomain } from '../config/urls';

export function useAuth() {
  // Get initial auth state from localStorage
  const [isAuthenticated, setIsAuthenticated] = useState(() => {
    return !!localStorage.getItem('token');
  });
  
  const [userRole, setUserRole] = useState(() => {
    const user = localStorage.getItem('user');
    return user ? JSON.parse(user).role : null;
  });
  
  const [userData, setUserData] = useState(() => {
    const userDataString = localStorage.getItem('user');
    return userDataString ? JSON.parse(userDataString) : null;
  });
  
  // Create authUser object
  const authUser = userData && userRole ? {
    id: userData.id,
    role: userRole
  } : null;
  
  // Function to log in user
  const login = useCallback((token, user) => {
    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify(user));
    setIsAuthenticated(true);
    setUserRole(user.role);
    setUserData(user);
    
    // Handle subdomain redirection
    const isLocalhost = window.location.hostname === 'localhost';
    if (!isLocalhost) {
      const isStaffRole = ['confirmer', 'seller', 'supervisor'].includes(user.role);
      const currentDomain = window.location.host.split('.')[0];
      const isOnCorrectDomain = (isStaffRole && currentDomain === 'staff') || 
                                (user.role === 'super_admin' && currentDomain === 'sa') ||
                                (user.role === 'admin' && currentDomain === 'admin');
      
      if (!isOnCorrectDomain) {
        redirectToRoleDomain(user.role);
      }
    }
  }, []);
  
  // Function to log out user
  const logout = useCallback(() => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setIsAuthenticated(false);
    setUserRole(null);
    setUserData(null);
  }, []);
  
  // Check if JWT token is expired
  const isTokenExpired = (token) => {
    if (!token) return true;
    
    try {
      // Parse the JWT token
      const parts = token.split('.');
      if (parts.length !== 3) return true;
      
      const payload = JSON.parse(atob(parts[1]));
      if (!payload.exp) return false; // No expiration
      
      const expiryTime = payload.exp * 1000; // Convert to milliseconds
      return Date.now() >= expiryTime;
    } catch (e) {
      console.error('Error checking token expiration:', e);
      return true; // If we can't check, consider it expired
    }
  };
  
  // Listen for storage events (e.g. logout in another tab)
  useEffect(() => {
    const handleStorageChange = () => {
      const token = localStorage.getItem('token');
      
      if (!token && isAuthenticated) {
        // Token removed, logout
        setIsAuthenticated(false);
        setUserRole(null);
        setUserData(null);
      } else if (token && !isAuthenticated) {
        // Token added, login
        const user = JSON.parse(localStorage.getItem('user') || '{}');
        setIsAuthenticated(true);
        setUserRole(user.role || null);
        setUserData(user);
      } else if (token && isTokenExpired(token)) {
        // Token expired, logout
        console.log('Token expired, logging out');
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        setIsAuthenticated(false);
        setUserRole(null);
        setUserData(null);
      }
    };
    
    // Check token expiration on initial load
    const initialToken = localStorage.getItem('token');
    if (initialToken && isTokenExpired(initialToken)) {
      console.log('Initial token is expired, clearing auth state');
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      setIsAuthenticated(false);
      setUserRole(null);
      setUserData(null);
    }
    
    window.addEventListener('storage', handleStorageChange);
    
    // Custom event for auth changes
    window.addEventListener('authChange', handleStorageChange);
    
    // Set up interval to check token expiration
    const checkInterval = setInterval(() => {
      const token = localStorage.getItem('token');
      if (token && isTokenExpired(token)) {
        console.log('Token expired during session, logging out');
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        setIsAuthenticated(false);
        setUserRole(null);
        setUserData(null);
      }
    }, 60000); // Check every minute
    
    return () => {
      window.removeEventListener('storage', handleStorageChange);
      window.removeEventListener('authChange', handleStorageChange);
      clearInterval(checkInterval);
    };
  }, [isAuthenticated]);
  
  return {
    isAuthenticated,
    userRole,
    authUser,
    userData,
    login,
    logout
  };
}