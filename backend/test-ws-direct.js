// WebSocket Connection Test
const WebSocket = require('ws');
const jwt = require('jsonwebtoken');

// Function to create a test token
function createTestToken() {
  const payload = {
    id: 1,
    email: 'test@example.com',
    role: 'admin',
    iat: Math.floor(Date.now() / 1000)
  };
  
  const secret = process.env.JWT_SECRET || 'your_jwt_secret_key';
  return jwt.sign(payload, secret, { expiresIn: '1h' });
}

// Extract the token from command line args or create a test token
let token = process.argv[2];
if (!token) {
  console.log('No token provided, generating a test token...');
  token = createTestToken();
}

// Connect to the WebSocket server
const wsUrl = `ws://localhost:5000/ws?token=${token}`;
console.log(`Connecting to ${wsUrl}`);

const ws = new WebSocket(wsUrl);

ws.on('open', () => {
  console.log('✅ Connection established!');
  
  // Send a ping message
  const pingMessage = {
    type: 'ping',
    timestamp: new Date().toISOString()
  };
  
  ws.send(JSON.stringify(pingMessage));
  console.log('Sent ping message');
  
  // Subscribe to a test channel
  const subscribeMessage = {
    type: 'subscribe',
    channel: 'users:all',
    timestamp: new Date().toISOString()
  };
  
  ws.send(JSON.stringify(subscribeMessage));
  console.log('Sent subscription request to users:all channel');
});

ws.on('message', (data) => {
  try {
    const message = JSON.parse(data.toString());
    console.log('📩 Message received:', message);
  } catch (error) {
    console.log('📩 Raw message received:', data.toString());
  }
});

ws.on('error', (error) => {
  console.error('❌ Connection error:', error.message);
});

ws.on('close', (code, reason) => {
  console.log(`❌ Connection closed: ${code} ${reason || ''}`);
  process.exit(1);
});

// Handle process termination
process.on('SIGINT', () => {
  console.log('Closing connection...');
  ws.close();
  process.exit(0);
});

// Set a timeout to close the connection after 10 seconds
setTimeout(() => {
  console.log('Test complete - closing connection');
  ws.close();
  process.exit(0);
}, 10000);