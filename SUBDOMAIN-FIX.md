# Subdomain Authentication Fix - Documentation

This document explains the fixes applied to resolve the subdomain authentication issues in the application.

## Summary of Issues

1. **Subdomain Extraction Problem**: The server was not correctly extracting subdomains from hostnames with port numbers (e.g., `staff.localhost:5173`)
2. **CORS Configuration**: The CORS configuration needed enhancements to properly handle subdomain requests
3. **Missing Headers**: The API client needed to send proper headers for subdomain detection

## Changes Made

### 1. Subdomain Extraction Middleware Fix

Updated the middleware to properly handle hostnames with port numbers:

```javascript
// Extract subdomain middleware with improved hostname handling
app.use((req, res, next) => {
  const host = req.get('host') || '';
  console.log('Request host:', host);
  
  // Better subdomain extraction that properly handles hostname with ports
  if (host.includes('.')) {
    // First remove any port number that might be present
    const hostWithoutPort = host.split(':')[0];
    const parts = hostWithoutPort.split('.');
    
    // Handle cases like sa.localhost or sa.example.com
    req.subdomain = parts[0];
    console.log('Extracted subdomain from host with port:', req.subdomain);
  } else if (host === 'localhost' || host.startsWith('localhost:')) {
    // Direct localhost request
    req.subdomain = 'localhost';
  } else {
    // No subdomain found or unrecognized format
    req.subdomain = host === 'localhost' ? 'localhost' : null;
  }
  
  console.log('Extracted subdomain:', req.subdomain);
  next();
});
```

### 2. Enhanced Logging in Login Endpoint

Added better logging to help diagnose issues:

```javascript
console.log('Login validation:', {
  userRole: userRole,
  subdomain: subdomain,
  host: req.get('host'),
  origin: req.get('origin')
});
```

### 3. Updated API Client for Subdomain Support

Modified the frontend API client to include subdomain information:

```javascript
// Add current origin as Referer for CORS debugging
const currentOrigin = window.location.origin;
const currentHost = window.location.host;
const currentSubdomain = currentHost.split('.')[0];
  
// Log the API request for debugging with enhanced subdomain information
console.log('API Request:', { 
  url, 
  method: options.method || 'GET', 
  origin: currentOrigin,
  host: currentHost,
  subdomain: currentSubdomain,
  options 
});
```

### 4. Added Custom Headers for Subdomain Detection

Updated the request configuration to include custom headers:

```javascript
headers: {
  ...defaultHeaders,
  ...options.headers,
  // Add Origin header explicitly for clarity in debugging
  'Origin': window.location.origin,
  // Add hostname information for subdomain detection
  'X-Client-Host': window.location.host,
},
credentials: 'include', // Use 'include' for cross-subdomain requests with cookies
```

### 5. Created Subdomain Testing Utility

Added a dedicated test server (`subdomain-test.js`) to help diagnose subdomain issues:

- Test endpoint: http://localhost:5001/test/subdomain
- Shows detailed information about how the server sees the request
- Helps verify subdomain detection is working correctly

## How to Test

1. Run the `restart-servers.bat` script to restart all servers with the fixes
2. Test the subdomain detection: http://staff.localhost:5001/test/subdomain
3. Try logging in from each subdomain:
   - http://sa.localhost:5173 (for super_admin users)
   - http://admin.localhost:5173 (for admin users)
   - http://staff.localhost:5173 (for staff users)

## Troubleshooting

If issues persist:

1. Check the server logs for detailed error messages
2. Verify your hosts file includes all subdomains
3. Make sure both the frontend and backend servers are running
4. Try disabling browser extensions that might interfere with requests
5. Clear browser cookies and cache