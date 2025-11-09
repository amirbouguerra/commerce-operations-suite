/**
 * WebSocket Integration Test Script
 * 
 * This script tests the WebSocket server implementation by:
 * 1. Connecting to the WebSocket server
 * 2. Authenticating with a valid JWT token
 * 3. Subscribing to various channels
 * 4. Sending and receiving test messages
 * 5. Testing reconnection functionality
 * 
 * Run with: node test-websocket.js
 */

const WebSocket = require('ws');
const jwt = require('jsonwebtoken');
const readline = require('readline');

// Configuration
const config = {
  wsUrl: 'ws://localhost:5000/ws',
  jwtSecret: process.env.JWT_SECRET || 'your-secret-key',
  testUsers: [
    { id: 1, email: 'admin@example.com', role: 'admin' },
    { id: 2, email: 'super@example.com', role: 'super_admin' }
  ]
};

// Create readline interface for console input
const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

// Global state
let ws = null;
let testUser = config.testUsers[0];
let connected = false;
let authenticated = false;

/**
 * Generate a test JWT token
 */
function generateToken(user) {
  return jwt.sign(
    { 
      userId: user.id, 
      email: user.email,
      role: user.role,
      id: user.id  // Include id directly in token for compatibility
    }, 
    config.jwtSecret, 
    { expiresIn: '1h' }
  );
}

/**
 * Connect to WebSocket server
 */
function connect() {
  console.log(`\n[TEST] Connecting to ${config.wsUrl}...`);
  
  // Generate token
  const token = generateToken(testUser);
  const wsUrlWithToken = `${config.wsUrl}?token=${token}`;
  
  // Create WebSocket connection
  ws = new WebSocket(wsUrlWithToken);
  
  // Setup event handlers
  ws.on('open', () => {
    console.log('[TEST] Connected to WebSocket server');
    connected = true;
    showMenu();
  });
  
  ws.on('message', (data) => {
    try {
      const message = JSON.parse(data);
      console.log('\n[RECEIVED]', JSON.stringify(message, null, 2));
      
      if (message.type === 'connection' && message.status === 'authenticated') {
        authenticated = true;
        console.log('[TEST] Successfully authenticated as', message.userId);
      }
      
      showPrompt();
    } catch (error) {
      console.error('[TEST] Error parsing message:', error);
    }
  });
  
  ws.on('close', (code, reason) => {
    console.log(`[TEST] Disconnected: ${code} ${reason}`);
    connected = false;
    authenticated = false;
    showPrompt();
  });
  
  ws.on('error', (error) => {
    console.error('[TEST] WebSocket error:', error);
  });
}

/**
 * Send a message to the WebSocket server
 */
function sendMessage(message) {
  if (!connected) {
    console.log('[TEST] Not connected. Connect first.');
    return;
  }
  
  try {
    const messageJson = typeof message === 'string' ? JSON.parse(message) : message;
    ws.send(JSON.stringify(messageJson));
    console.log('[SENT]', JSON.stringify(messageJson, null, 2));
  } catch (error) {
    console.error('[TEST] Error sending message:', error);
  }
}

/**
 * Subscribe to a channel
 */
function subscribe(channel) {
  sendMessage({
    type: 'subscribe',
    channel
  });
}

/**
 * Unsubscribe from a channel
 */
function unsubscribe(channel) {
  sendMessage({
    type: 'unsubscribe',
    channel
  });
}

/**
 * Simulate a user registration event
 */
function simulateRegistration() {
  const userId = Date.now();
  const userData = {
    id: userId,
    first_name: 'Test',
    last_name: 'User',
    email: `test${userId}@example.com`,
    role: 'seller',
    role_name: 'Seller',
    status: 'pending',
    registration_date: new Date().toISOString()
  };
  
  sendMessage({
    type: 'user_registered',
    channel: 'admin:notifications',
    title: 'New Registration',
    message: `${userData.first_name} ${userData.last_name} registered as ${userData.role_name}`,
    data: userData,
    timestamp: new Date().toISOString()
  });
  
  sendMessage({
    type: 'user_registered',
    channel: 'users:pending',
    action: 'add',
    data: userData,
    timestamp: new Date().toISOString()
  });
}

/**
 * Show command menu
 */
function showMenu() {
  console.log('\n------ WebSocket Test Commands ------');
  console.log('1. Connect (with current user)');
  console.log('2. Switch user (current: ' + testUser.email + ')');
  console.log('3. Subscribe to channel');
  console.log('4. Unsubscribe from channel');
  console.log('5. Send ping');
  console.log('6. Simulate user registration');
  console.log('7. Simulate user approval');
  console.log('8. Simulate user rejection');
  console.log('9. Close connection');
  console.log('0. Exit');
  
  showPrompt();
}

/**
 * Show command prompt
 */
function showPrompt() {
  rl.question('\nCommand> ', handleCommand);
}

/**
 * Handle user command input
 */
function handleCommand(input) {
  switch (input.trim()) {
    case '1': // Connect
      if (connected) {
        console.log('[TEST] Already connected. Close connection first.');
      } else {
        connect();
      }
      break;
      
    case '2': // Switch user
      rl.question('Select user (1: admin, 2: super_admin): ', (userIndex) => {
        const index = parseInt(userIndex) - 1;
        if (index >= 0 && index < config.testUsers.length) {
          testUser = config.testUsers[index];
          console.log(`[TEST] Switched to user: ${testUser.email} (${testUser.role})`);
          
          if (connected) {
            console.log('[TEST] Please reconnect to use new user');
          }
        } else {
          console.log('[TEST] Invalid user selection');
        }
        showPrompt();
      });
      return;
      
    case '3': // Subscribe to channel
      rl.question('Enter channel name: ', (channel) => {
        subscribe(channel);
        showPrompt();
      });
      return;
      
    case '4': // Unsubscribe from channel
      rl.question('Enter channel name: ', (channel) => {
        unsubscribe(channel);
        showPrompt();
      });
      return;
      
    case '5': // Send ping
      sendMessage({
        type: 'ping',
        timestamp: new Date().toISOString()
      });
      break;
      
    case '6': // Simulate registration
      simulateRegistration();
      break;
      
    case '7': // Simulate approval
      rl.question('Enter user ID to approve: ', (userId) => {
        const userData = {
          id: userId,
          first_name: 'Test',
          last_name: 'User',
          email: `test${userId}@example.com`,
          role: 'seller',
          role_name: 'Seller',
          status: 'active'
        };
        
        sendMessage({
          type: 'user_approved',
          channel: 'admin:notifications',
          title: 'User Approved',
          message: `${userData.first_name} ${userData.last_name} was approved`,
          data: userData,
          timestamp: new Date().toISOString()
        });
        
        sendMessage({
          type: 'user_approved',
          channel: 'users:pending',
          action: 'remove',
          data: userData,
          timestamp: new Date().toISOString()
        });
        
        showPrompt();
      });
      return;
      
    case '8': // Simulate rejection
      rl.question('Enter user ID to reject: ', (userId) => {
        const userData = {
          id: userId,
          first_name: 'Test',
          last_name: 'User',
          email: `test${userId}@example.com`,
          role: 'seller',
          role_name: 'Seller',
          status: 'rejected'
        };
        
        sendMessage({
          type: 'user_rejected',
          channel: 'admin:notifications',
          title: 'User Rejected',
          message: `${userData.first_name} ${userData.last_name} was rejected`,
          data: userData,
          timestamp: new Date().toISOString()
        });
        
        sendMessage({
          type: 'user_rejected',
          channel: 'users:pending',
          action: 'remove',
          data: userData,
          timestamp: new Date().toISOString()
        });
        
        showPrompt();
      });
      return;
      
    case '9': // Close connection
      if (connected && ws) {
        ws.close();
        connected = false;
        authenticated = false;
        console.log('[TEST] Connection closed');
      } else {
        console.log('[TEST] Not connected');
      }
      break;
      
    case '0': // Exit
      console.log('[TEST] Exiting...');
      if (ws) ws.close();
      rl.close();
      process.exit(0);
      return;
      
    default:
      console.log('[TEST] Invalid command');
      break;
  }
  
  showPrompt();
}

// Start the test script
console.log('WebSocket Integration Test');
console.log(`Server URL: ${config.wsUrl}`);
console.log(`Current user: ${testUser.email} (${testUser.role})`);
showMenu();