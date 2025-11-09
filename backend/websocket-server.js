const WebSocket = require('ws');
const http = require('http');
const url = require('url');
const jwt = require('jsonwebtoken');
const setupHeartbeat = require('./websocket-heartbeat');

/**
 * WebSocket Server handler for realtime communication
 * Provides authenticated WebSocket connections with channel subscriptions
 */
class WebSocketServer {
  constructor(server, options = {}) {
    // Store options with defaults
    this.options = {
      path: '/ws',
      authRequired: true,
      jwtSecret: process.env.JWT_SECRET || 'your-secret-key',
      ...options
    };

    // Initialize WebSocket server attached to the HTTP server
    this.wss = new WebSocket.Server({
      server,
      path: this.options.path,
      clientTracking: true,
    });

    // Track connected clients with their auth info and subscriptions
    this.clients = new Map();
    
    // Channel subscriptions mapping: { channelName: Set(clientIds) }
    this.channels = new Map();
    
    // Set up connection handler
    this.setupConnectionHandler();
    
    // Set up heartbeat mechanism
    this.heartbeatCleanup = setupHeartbeat(this, {
      interval: 30000,  // 30 seconds interval
      timeout: 60000    // 60 seconds timeout
    });
    
    console.log(`WebSocket server initialized at ${this.options.path}`);
  }

  /**
   * Set up the WebSocket connection handler
   */
  setupConnectionHandler() {
    this.wss.on('connection', (ws, req) => {
      // Generate a unique client ID
      const clientId = this.generateClientId();
      
      // Parse URL query parameters
      const queryParams = url.parse(req.url, true).query;
      
      // Extract auth token from query params or headers
      const token = queryParams.token || 
                    req.headers['sec-websocket-protocol'] || 
                    req.headers.authorization?.replace('Bearer ', '');
      
      // Store client information
      const clientInfo = {
        id: clientId,
        ws,
        ip: req.socket.remoteAddress,
        authenticated: false,
        user: null,
        channels: new Set(),
        connectedAt: new Date()
      };
      
      // Store the client in our map
      this.clients.set(clientId, clientInfo);
      
      console.log(`[WebSocket] Client connected: ${clientId}`);
      
      // Authenticate the client
      if (this.options.authRequired && token) {
        try {
          const decoded = jwt.verify(token, this.options.jwtSecret);
          clientInfo.authenticated = true;
          clientInfo.user = decoded;
          
          console.log(`[WebSocket] Client authenticated: ${clientId}, User: ${decoded.id}, Role: ${decoded.role}`);
          
          // Send welcome message with successful authentication
          ws.send(JSON.stringify({
            type: 'connection',
            status: 'authenticated',
            message: `Connected as ${decoded.email || decoded.id}`,
            userId: decoded.id,
            clientId
          }));
          
          // Auto-subscribe to role-specific channels based on user role
          if (decoded.role) {
            this.subscribeToChannel(clientId, `role:${decoded.role}`);
            
            // Admins and super_admins get special channels
            if (['admin', 'super_admin'].includes(decoded.role)) {
              this.subscribeToChannel(clientId, 'admin:notifications');
              this.subscribeToChannel(clientId, 'users:pending');
            }
            
            // User's personal channel
            this.subscribeToChannel(clientId, `user:${decoded.id}`);
          }
        } catch (err) {
          console.error(`[WebSocket] Authentication failed: ${err.message}`);
          
          // Send authentication failure message
          ws.send(JSON.stringify({
            type: 'error',
            code: 'auth_failed',
            message: 'Authentication failed',
            clientId
          }));
          
          // Close connection if auth is required but failed
          if (this.options.strictAuth) {
            ws.close(4001, 'Authentication required');
            return;
          }
        }
      } else if (this.options.authRequired) {
        console.log(`[WebSocket] No auth token provided for client: ${clientId}`);
        
        // Send authentication required message
        ws.send(JSON.stringify({
          type: 'error',
          code: 'auth_required',
          message: 'Authentication token required',
          clientId
        }));
        
        // Close connection if strict auth is enabled
        if (this.options.strictAuth) {
          ws.close(4001, 'Authentication required');
          return;
        }
      } else {
        // No auth required, send welcome message
        ws.send(JSON.stringify({
          type: 'connection',
          status: 'connected',
          message: 'Connected (authentication not required)',
          clientId
        }));
      }
      
      // Set up message handler
      ws.on('message', (message) => {
        // Track last activity for heartbeat monitoring
        clientInfo.lastActivity = Date.now();
        
        this.handleMessage(clientId, message);
      });
      
      // Set up close handler
      ws.on('close', () => {
        this.handleDisconnection(clientId);
      });
      
      // Set up error handler
      ws.on('error', (error) => {
        console.error(`[WebSocket] Client ${clientId} error: ${error.message}`);
        this.handleDisconnection(clientId);
      });
    });
  }
  
  /**
   * Handle incoming WebSocket messages
   */
  handleMessage(clientId, message) {
    const client = this.clients.get(clientId);
    
    if (!client) {
      console.error(`[WebSocket] Received message from unknown client: ${clientId}`);
      return;
    }
    
    try {
      // Parse message as JSON
      const parsedMessage = JSON.parse(message);
      console.log(`[WebSocket] Message from client ${clientId}:`, parsedMessage.type || 'unknown type');
      
      // Handle message based on type
      switch (parsedMessage.type) {
        case 'ping':
          // Respond to ping with pong
          client.ws.send(JSON.stringify({
            type: 'pong',
            timestamp: new Date().toISOString(),
            clientId
          }));
          break;
          
        case 'subscribe':
          // Subscribe to a channel
          if (parsedMessage.channel) {
            const allowed = this.canSubscribeToChannel(client, parsedMessage.channel);
            
            if (allowed) {
              this.subscribeToChannel(clientId, parsedMessage.channel);
              client.ws.send(JSON.stringify({
                type: 'subscribe',
                status: 'success',
                channel: parsedMessage.channel,
                message: `Subscribed to ${parsedMessage.channel}`
              }));
            } else {
              client.ws.send(JSON.stringify({
                type: 'error',
                code: 'subscription_denied',
                channel: parsedMessage.channel,
                message: 'Not authorized to subscribe to this channel'
              }));
            }
          }
          break;
          
        case 'unsubscribe':
          // Unsubscribe from a channel
          if (parsedMessage.channel) {
            this.unsubscribeFromChannel(clientId, parsedMessage.channel);
            client.ws.send(JSON.stringify({
              type: 'unsubscribe',
              status: 'success',
              channel: parsedMessage.channel,
              message: `Unsubscribed from ${parsedMessage.channel}`
            }));
          }
          break;
          
        default:
          // Forward all other messages to appropriate handlers
          this.routeMessage(client, parsedMessage);
      }
    } catch (error) {
      console.error(`[WebSocket] Error handling message from ${clientId}:`, error);
      
      // Send error response
      client.ws.send(JSON.stringify({
        type: 'error',
        code: 'message_error',
        message: 'Error processing your message'
      }));
    }
  }
  
  /**
   * Route messages to appropriate handlers or channels
   */
  routeMessage(client, message) {
    // Check if message has a target channel
    if (message.channel) {
      // Check if client can publish to channel
      const canPublish = this.canPublishToChannel(client, message.channel);
      
      if (canPublish) {
        // Broadcast to channel (excluding the sender if specified)
        this.broadcastToChannel(message.channel, message, client.id);
      } else {
        client.ws.send(JSON.stringify({
          type: 'error',
          code: 'publish_denied',
          channel: message.channel,
          message: 'Not authorized to publish to this channel'
        }));
      }
    }
  }
  
  /**
   * Handle client disconnection
   */
  handleDisconnection(clientId) {
    const client = this.clients.get(clientId);
    
    if (client) {
      console.log(`[WebSocket] Client disconnected: ${clientId}`);
      
      // Clean up channel subscriptions
      client.channels.forEach(channel => {
        this.unsubscribeFromChannel(clientId, channel);
      });
      
      // Remove client from our map
      this.clients.delete(clientId);
    }
  }

  /**
   * Generate a unique client ID
   */
  generateClientId() {
    return `client-${Date.now()}-${Math.floor(Math.random() * 1000000)}`;
  }
  
  /**
   * Subscribe a client to a channel
   */
  subscribeToChannel(clientId, channel) {
    const client = this.clients.get(clientId);
    
    if (!client) {
      console.error(`[WebSocket] Cannot subscribe unknown client ${clientId} to channel ${channel}`);
      return false;
    }
    
    // Add channel to client's subscriptions
    client.channels.add(channel);
    
    // Add client to channel's subscribers
    if (!this.channels.has(channel)) {
      this.channels.set(channel, new Set());
    }
    
    this.channels.get(channel).add(clientId);
    
    console.log(`[WebSocket] Client ${clientId} subscribed to channel: ${channel}`);
    return true;
  }
  
  /**
   * Unsubscribe a client from a channel
   */
  unsubscribeFromChannel(clientId, channel) {
    const client = this.clients.get(clientId);
    
    if (!client) {
      console.error(`[WebSocket] Cannot unsubscribe unknown client ${clientId} from channel ${channel}`);
      return false;
    }
    
    // Remove channel from client's subscriptions
    client.channels.delete(channel);
    
    // Remove client from channel's subscribers
    if (this.channels.has(channel)) {
      this.channels.get(channel).delete(clientId);
      
      // Clean up empty channels
      if (this.channels.get(channel).size === 0) {
        this.channels.delete(channel);
      }
    }
    
    console.log(`[WebSocket] Client ${clientId} unsubscribed from channel: ${channel}`);
    return true;
  }
  
  /**
   * Broadcast a message to all subscribers of a channel
   */
  broadcastToChannel(channel, message, excludeClientId = null) {
    if (!this.channels.has(channel)) {
      console.log(`[WebSocket] No subscribers for channel: ${channel}`);
      return 0;
    }
    
    let sentCount = 0;
    const subscribers = this.channels.get(channel);
    
    // Debug info for important messages
    if (message.type === 'user_registered' || message.action === 'add') {
      console.log(`[WebSocket] Broadcasting registration event to ${subscribers.size} subscribers on channel: ${channel}`);
    }
    
    // Add channel to message if not already there
    const messageToSend = { 
      ...message, 
      channel,
      timestamp: message.timestamp || new Date().toISOString()
    };
    
    // For new user registrations, ensure both action and type are set
    if (message.type === 'user_registered' || message.action === 'add') {
      messageToSend.type = messageToSend.type || 'user_registered';
      messageToSend.action = messageToSend.action || 'add';
      console.log(`[WebSocket] Enhanced user registration message:`, messageToSend);
    }
    
    // Convert to string once for efficiency
    const messageString = JSON.stringify(messageToSend);
    
    // Send to all subscribers
    for (const clientId of subscribers) {
      // Skip excluded client
      if (clientId === excludeClientId) continue;
      
      const client = this.clients.get(clientId);
      if (client && client.ws.readyState === WebSocket.OPEN) {
        client.ws.send(messageString);
        sentCount++;
      }
    }
    
    console.log(`[WebSocket] Broadcast to ${channel}: ${sentCount} clients received message`);
    return sentCount;
  }
  
  /**
   * Broadcast a message to all connected clients
   */
  broadcastToAll(message, excludeClientId = null) {
    let sentCount = 0;
    const messageString = JSON.stringify({
      ...message,
      timestamp: message.timestamp || new Date().toISOString()
    });
    
    // Send to all clients
    for (const [clientId, client] of this.clients.entries()) {
      // Skip excluded client
      if (clientId === excludeClientId) continue;
      
      if (client.ws.readyState === WebSocket.OPEN) {
        client.ws.send(messageString);
        sentCount++;
      }
    }
    
    console.log(`[WebSocket] Broadcast to all: ${sentCount} clients received message`);
    return sentCount;
  }
  
  /**
   * Send a message to a specific client
   */
  sendToClient(clientId, message) {
    const client = this.clients.get(clientId);
    
    if (!client || client.ws.readyState !== WebSocket.OPEN) {
      console.error(`[WebSocket] Cannot send to client ${clientId}: not connected`);
      return false;
    }
    
    client.ws.send(JSON.stringify({
      ...message,
      timestamp: message.timestamp || new Date().toISOString()
    }));
    
    return true;
  }
  
  /**
   * Check if a client can subscribe to a specific channel
   */
  canSubscribeToChannel(client, channel) {
    // Log authorization attempt for debugging
    console.log(`[WebSocketServer] Authorization check for channel ${channel} by user ${client.user?.id || 'unauthenticated'} (${client.user?.role || 'no role'})`);
    
    // Public channels are accessible to all
    if (channel.startsWith('public:')) {
      return true;
    }
    
    // If not authenticated, only allow public channels
    if (!client.authenticated || !client.user) {
      console.log(`[WebSocketServer] Rejecting unauthenticated subscription to ${channel}`);
      return false;
    }
    
    // User's personal channel
    if (channel.startsWith('user:')) {
      const channelUserId = channel.split(':')[1];
      const userIdMatch = String(client.user.id) === String(channelUserId);
      console.log(`[WebSocketServer] User channel check: ${channelUserId} vs ${client.user.id}, match: ${userIdMatch}`);
      if (userIdMatch) {
        return true;
      }
    }
    
    // Role-based channels
    if (channel === `role:${client.user.role}`) {
      return true;
    }
    
    // Admin channels for admin roles only
    if ((channel.startsWith('admin:') || channel === 'users:pending') && 
        ['admin', 'super_admin'].includes(client.user.role)) {
      return true;
    }
    
    // Super admin channels and all users channel for super admins only
    if ((channel.startsWith('super_admin:') || channel === 'users:all') && 
        client.user.role === 'super_admin') {
      return true;
    }
    
    // Inventory channels for sellers (allow sellers to subscribe to their shop's inventory)
    if (channel.startsWith('inventory:')) {
      // Sellers can subscribe to inventory channels for their shops
      // Admins and super_admins can subscribe to any inventory channel
      if (['seller', 'admin', 'super_admin'].includes(client.user.role)) {
        return true;
      }
    }
    
    // By default, deny access
    return false;
  }
  
  /**
   * Check if a client can publish to a specific channel
   */
  canPublishToChannel(client, channel) {
    // Must be authenticated to publish
    if (!client.authenticated || !client.user) {
      return false;
    }
    
    // User's personal channel
    if (channel === `user:${client.user.id}`) {
      return true;
    }
    
    // Admin channels for admin roles only
    if ((channel.startsWith('admin:') || channel.startsWith('users:')) && 
        ['admin', 'super_admin'].includes(client.user.role)) {
      return true;
    }
    
    // Super admin channels for super admins only
    if (channel.startsWith('super_admin:') && client.user.role === 'super_admin') {
      return true;
    }
    
    // By default, deny publishing
    return false;
  }
  
  /**
   * Get connection statistics
   */
  getStats() {
    return {
      clients: this.clients.size,
      channels: Array.from(this.channels.keys()).map(channel => ({
        name: channel,
        subscribers: this.channels.get(channel).size
      })),
      timestamp: new Date().toISOString()
    };
  }
}

module.exports = WebSocketServer;