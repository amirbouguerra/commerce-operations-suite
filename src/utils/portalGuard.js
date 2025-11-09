// portalGuard.js
// A security utility to guard against accessing the wrong portal

/**
 * Checks if the user's stored token and role match the current portal.
 * If not, provides a secure response without exposing role information.
 * @returns {boolean} True if the user is on the wrong portal
 */
export const checkWrongPortalAccess = () => {
  // Get stored user data
  const userString = localStorage.getItem('user');
  if (!userString) return false;
  
  try {
    // Parse user data
    const user = JSON.parse(userString);
    if (!user || !user.role) return false;
    
    // Get current domain
    const host = window.location.host;
    let currentPortal = '';
    
    // Determine current portal
    if (host.startsWith('sa.')) currentPortal = 'super_admin';
    else if (host.startsWith('admin.')) currentPortal = 'admin';
    else currentPortal = 'staff';
    
    // Check if staff roles are on staff portal
    const isStaffRole = ['confirmer', 'seller', 'supervisor'].includes(user.role);
    const isOnCorrectPortal = 
      (isStaffRole && currentPortal === 'staff') ||
      (user.role === 'super_admin' && currentPortal === 'super_admin') ||
      (user.role === 'admin' && currentPortal === 'admin');
    
    return !isOnCorrectPortal;
  } catch (error) {
    console.error('Error checking portal access');
    return false;
  }
};

/**
 * Shows a generic access denied message for wrong portal access
 * without exposing role information
 */
export const showSecureAccessDenied = () => {
  return {
    title: 'Access Denied',
    message: 'You cannot access this portal with your current account.',
    action: 'Please log out and use the correct portal for your account.'
  };
};