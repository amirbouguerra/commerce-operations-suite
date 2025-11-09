const config = {
  development: {
    api: import.meta.env.VITE_API_URL,
    superAdmin: import.meta.env.VITE_SUPER_ADMIN_URL,
    admin: import.meta.env.VITE_ADMIN_URL,
    staff: import.meta.env.VITE_STAFF_URL
  },
  production: {
    api: import.meta.env.VITE_API_URL,
    superAdmin: import.meta.env.VITE_SUPER_ADMIN_URL,
    admin: import.meta.env.VITE_ADMIN_URL,
    staff: import.meta.env.VITE_STAFF_URL
  }
};

export const urls = config[import.meta.env.VITE_APP_ENV];

export const getCurrentDomain = () => {
  const host = window.location.host;
  if (host.startsWith('sa.')) return 'super_admin';
  if (host.startsWith('admin.')) return 'admin';
  return 'staff';
};

export const getRoleUrl = (role) => {
  switch(role.toLowerCase()) {
    case 'super_admin':
      return urls.superAdmin;
    case 'admin':
      return urls.admin;
    default:
      return urls.staff;
  }
};

export const redirectToRoleDomain = (role) => {
  // Don't redirect if no role is provided
  if (!role) {
    console.warn('redirectToRoleDomain called without a role');
    return false;
  }
  
  const currentHost = window.location.host;
  const currentDomain = getCurrentDomain();
  const correctUrl = getRoleUrl(role);
  
  // Skip URL parsing if correctUrl is undefined
  if (!correctUrl) {
    // Don't log the role in console for security
    console.error('Unable to determine correct URL for user');
    return false;
  }
  
  // Parse the target host
  let targetHost;
  try {
    targetHost = new URL(correctUrl).host;
  } catch (error) {
    // Don't log URLs in console for security
    console.error('Error parsing URL');
    return false;
  }
  
  // Check if staff role is already on staff domain
  const isStaffRole = ['seller', 'confirmer', 'supervisor'].includes(role.toLowerCase());
  if (isStaffRole && currentDomain === 'staff') {
    // Don't log role details in console
    console.log('User already on correct domain - no redirect needed');
    return false;
  }
  
  // Only redirect if we're on a different host
  if (currentHost !== targetHost) {
    // Don't log role or host details in console
    console.log(`Redirecting user to the appropriate portal`);
    
    // Add a timestamp to avoid caching issues
    const redirectUrl = `${correctUrl}${window.location.pathname}?t=${Date.now()}`;
    
    // Add a generic message before redirecting
    alert("You're being redirected to the appropriate portal for your account.");
    
    window.location.href = redirectUrl;
    return null;
  }
  
  return false;
};