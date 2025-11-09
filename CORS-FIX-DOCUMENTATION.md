# Authentication System CORS Fix - Documentation

This document explains the changes made to fix CORS issues in the Authentication System, particularly related to subdomain access.

## Changes Made

### 1. Backend CORS Configuration (`server.js`)

The CORS configuration was updated to allow all origins in development mode:

```javascript
app.use(cors({
  origin: function(origin, callback) {
    console.log('CORS request from origin:', origin);
    // Allow all origins in development mode
    callback(null, true);
  },
  credentials: true,
  allowedHeaders: ['Content-Type', 'Authorization', 'Accept', 'Origin', 'X-Requested-With'],
  exposedHeaders: ['Content-Length', 'X-Content-Type-Options'],
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH'],
  preflightContinue: false,
  maxAge: 86400, // Cache preflight response for 24 hours
  optionsSuccessStatus: 200 // Use 200 for OPTIONS responses
}));
```

### 2. Frontend API Client (`src/utils/api.js`)

1. Changed credentials mode from 'omit' to 'include' to properly handle cookies across subdomains:

```javascript
credentials: 'include', // Use 'include' for cross-subdomain requests with cookies
```

2. Enhanced error logging for CORS issues:

```javascript
// Enhanced error logging with CORS-specific information
if (error.name === 'TypeError' && error.message.includes('Failed to fetch')) {
  console.error('Network error. Check if the API server is running at:', baseUrl);
  
  // Get the current origin for debugging
  const currentOrigin = window.location.origin;
  console.error('Current origin:', currentOrigin);
  
  // Check if this might be caused by CORS issues
  console.error('This may be a CORS issue. Make sure your backend allows requests from:', currentOrigin);
  console.error('Check browser console network tab for specific CORS errors');
  
  // Additional error checks...
}
```

### 3. Vite Configuration (`vite.config.js`)

Updated CORS settings to allow all origins in development:

```javascript
server: {
  cors: {
    // Allow all origins in development
    origin: '*',
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With']
  },
},
```

### 4. Testing Tools

1. Added a CORS testing page (`cors-test.html`) to diagnose CORS issues
2. Created a server startup script (`start-servers.bat`) to start both backend and frontend servers

## How to Use

1. Run the `start-servers.bat` script to start both the backend and frontend servers
2. Access the application through the following URLs:
   - Main: http://localhost:5173
   - Super Admin Portal: http://sa.localhost:5173
   - Admin Portal: http://admin.localhost:5173
   - Staff Portal: http://staff.localhost:5173
3. For CORS testing, open: http://localhost:5173/cors-test.html

## Troubleshooting

If you still experience CORS issues:

1. Check that both servers are running (backend on port 5000, frontend on port 5173)
2. Verify that your hosts file includes entries for subdomains:
   ```
   127.0.0.1   localhost
   127.0.0.1   sa.localhost
   127.0.0.1   admin.localhost
   127.0.0.1   staff.localhost
   ```
3. Try accessing the API directly in the browser: http://localhost:5000/api/roles
4. Use the CORS testing tool to identify specific issues
5. Check browser console for detailed error messages
6. Disable any ad blockers or privacy extensions that might interfere with requests

## Additional Notes

- The current configuration is optimized for development and should be adjusted for production
- In a production environment, you should restrict CORS to specific origins rather than allowing all origins
- Remember to keep the JWT_SECRET in your .env file secure and unique