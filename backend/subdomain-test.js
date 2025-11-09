// Subdomain Detection Test Utility
// This file is created to help troubleshoot subdomain detection issues

const express = require('express');
const cors = require('cors');

const app = express();

// Enable CORS
app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Client-Host', 'Origin']
}));

app.use(express.json());

// Request logging middleware
app.use((req, res, next) => {
  const requestInfo = {
    time: new Date().toISOString(),
    method: req.method,
    path: req.path,
    host: req.get('host'),
    headers: {
      origin: req.get('origin'),
      referer: req.get('referer'),
      'x-client-host': req.get('x-client-host'),
      'user-agent': req.get('user-agent')
    }
  };
  
  console.log('Incoming request:', JSON.stringify(requestInfo, null, 2));
  next();
});

// Subdomain extraction middleware
app.use((req, res, next) => {
  const host = req.get('host') || '';
  console.log('Original host:', host);
  
  // Remove port if present
  const hostWithoutPort = host.split(':')[0];
  console.log('Host without port:', hostWithoutPort);
  
  // Extract subdomain
  let subdomain = null;
  if (hostWithoutPort.includes('.')) {
    const parts = hostWithoutPort.split('.');
    subdomain = parts[0];
  }
  
  console.log('Extracted subdomain:', subdomain);
  req.subdomain = subdomain;
  
  // Also check X-Client-Host header (our custom header)
  const clientHost = req.get('x-client-host');
  let clientSubdomain = null;
  
  if (clientHost && clientHost.includes('.')) {
    const clientHostWithoutPort = clientHost.split(':')[0];
    const parts = clientHostWithoutPort.split('.');
    clientSubdomain = parts[0];
  }
  
  console.log('Client header subdomain:', clientSubdomain);
  req.clientSubdomain = clientSubdomain;
  
  next();
});

// Test endpoint
app.get('/test/subdomain', (req, res) => {
  res.json({
    server: {
      host: req.get('host'),
      subdomain: req.subdomain
    },
    client: {
      origin: req.get('origin'),
      host: req.get('x-client-host'),
      subdomain: req.clientSubdomain
    },
    headers: req.headers
  });
});

// Login test endpoint
app.post('/api/login', (req, res) => {
  console.log('Login request body:', req.body);
  
  res.json({
    message: 'Login test endpoint',
    subdomain: req.subdomain,
    clientSubdomain: req.clientSubdomain,
    requestedRole: req.body.role
  });
});

// Start the server
const PORT = 5001;
app.listen(PORT, () => {
  console.log(`Subdomain test server running on port ${PORT}`);
  console.log(`Test URL: http://localhost:${PORT}/test/subdomain`);
  console.log(`Test URLs for subdomains:`);
  console.log(`- http://sa.localhost:${PORT}/test/subdomain`);
  console.log(`- http://admin.localhost:${PORT}/test/subdomain`);
  console.log(`- http://staff.localhost:${PORT}/test/subdomain`);
});