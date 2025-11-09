import { useState, useEffect, useRef, useCallback } from 'react';

/**
 * WebSocket connection states
 */
export const ConnectionState = {
  CONNECTING: 'connecting',
  OPEN: 'open',
  CLOSING: 'closing',
  CLOSED: 'closed',
  RECONNECTING: 'reconnecting'
};

/**
 * WebSocket client for realtime communication with the backend
 */
class WebSocketClient {
  constructor(url, options = {}) {
    this.url = url;
    this.options = {
      reconnectOnClose: true,
      reconnectInterval: 2000,
      maxReconnectAttempts: 10,
      debug: false,
      ...options
    };
    
    // Connection state tracking
    this.connectionState = ConnectionState.CLOSED;
    this.socket = null;
    this.reconnectAttempts = 0;
    this.reconnectTimer = null;
    
    // Message handling
    this.listeners = new Map();
    this.messageQueue = [];
    this.channels = new Set();

    // Debug logging
    this.log = this.options.debug 
      ? (...args) => console.log('[WebSocket]', ...args)
      : () => {};
    
    // Bind methods to prevent 'this' context issues
    this.connect = this.connect.bind(this);
    this.disconnect = this.disconnect.bind(this);
    this.reconnect = this.reconnect.bind(this);
    this.send = this.send.bind(this);
    this.subscribe = this.subscribe.bind(this);
    this.unsubscribe = this.unsubscribe.bind(this);
    this.on = this.on.bind(this);
    this.off = this.off.bind(this);
    
    // Automatic connection if autoConnect option is set
    if (options.autoConnect) {
      this.connect();
    }
  }

  /**
   * Connect to WebSocket server
   */
  connect() {
    if (this.socket && (this.connectionState === ConnectionState.OPEN || 
                         this.connectionState === ConnectionState.CONNECTING)) {
      this.log('Already connected or connecting');
      return;
    }
    
    this.connectionState = ConnectionState.CONNECTING;
    this.dispatchEvent('stateChange', { state: this.connectionState });
    
    try {
      // Build WebSocket URL with auth token if available
      let wsUrl = this.url;
      
      // Try multiple possible token storage locations
      const token = localStorage.getItem('authToken') || 
                    localStorage.getItem('token') || 
                    sessionStorage.getItem('authToken') || 
                    sessionStorage.getItem('token');
      
      if (token) {
        // Log token info (without exposing the actual token)
        console.log(`[WebSocket] Using auth token from storage (length: ${token.length})`);
        
        // Append token to URL
        const separator = wsUrl.includes('?') ? '&' : '?';
        wsUrl = `${wsUrl}${separator}token=${encodeURIComponent(token)}`;
      } else {
        console.warn('[WebSocket] No authentication token found in storage');
      }
      
      this.log(`Connecting to ${wsUrl}`);
      console.log(`[WebSocket] Connecting to: ${wsUrl}`);
      
      this.socket = new WebSocket(wsUrl);
      
      // Setup event handlers
      this.socket.onopen = this.handleOpen.bind(this);
      this.socket.onclose = this.handleClose.bind(this);
      this.socket.onmessage = this.handleMessage.bind(this);
      this.socket.onerror = (error) => {
        console.error(`[WebSocket] Connection error:`, error);
        this.handleError.bind(this)(error);
      };
      
    } catch (error) {
      this.log('Connection error:', error);
      this.connectionState = ConnectionState.CLOSED;
      this.dispatchEvent('error', { error });
      this.dispatchEvent('stateChange', { state: this.connectionState });
      
      // Try to reconnect
      if (this.options.reconnectOnClose) {
        this.scheduleReconnect();
      }
    }
  }
  
  /**
   * Disconnect from WebSocket server
   */
  disconnect(code = 1000, reason = 'Client disconnecting') {
    if (!this.socket || this.connectionState === ConnectionState.CLOSED) {
      this.log('Already disconnected');
      return;
    }
    
    // Clear any reconnect timers
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    
    // Update state
    this.connectionState = ConnectionState.CLOSING;
    this.dispatchEvent('stateChange', { state: this.connectionState });
    
    try {
      this.socket.close(code, reason);
    } catch (error) {
      this.log('Error during disconnect:', error);
    }
  }
  
  /**
   * Reconnect to WebSocket server
   */
  reconnect() {
    this.log(`Attempting to reconnect (attempt ${this.reconnectAttempts + 1}/${this.options.maxReconnectAttempts})`);
    
    // Clear any existing socket
    if (this.socket) {
      // Remove all event handlers to prevent memory leaks
      this.socket.onopen = null;
      this.socket.onclose = null;
      this.socket.onmessage = null;
      this.socket.onerror = null;
      
      try {
        this.socket.close();
      } catch (error) {
        this.log('Error closing socket during reconnect:', error);
      }
      
      this.socket = null;
    }
    
    // Update state
    this.connectionState = ConnectionState.RECONNECTING;
    this.dispatchEvent('stateChange', { state: this.connectionState });
    
    // Try to connect again
    this.connect();
  }
  
  /**
   * Schedule a reconnect attempt
   */
  scheduleReconnect() {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
    }
    
    // Reset reconnect attempts after a longer period of being disconnected
    const now = Date.now();
    if (this.lastReconnectReset === undefined || now - this.lastReconnectReset > 300000) { // 5 minutes
      this.log('Resetting reconnect attempts counter');
      this.reconnectAttempts = 0;
      this.lastReconnectReset = now;
    }
    
    if (this.reconnectAttempts < this.options.maxReconnectAttempts) {
      this.reconnectAttempts++;
      
      // Use exponential backoff with jitter
      const delay = Math.min(
        this.options.reconnectInterval * Math.pow(1.5, this.reconnectAttempts - 1) * (0.9 + Math.random() * 0.2),
        30000 // Cap at 30 seconds
      );
      
      console.log(`[WebSocket] Scheduling reconnect attempt ${this.reconnectAttempts}/${this.options.maxReconnectAttempts} in ${Math.round(delay)}ms`);
      this.dispatchEvent('reconnecting', { 
        attempt: this.reconnectAttempts, 
        maxAttempts: this.options.maxReconnectAttempts,
        delay
      });
      
      this.reconnectTimer = setTimeout(this.reconnect, delay);
    } else {
      this.log('Maximum reconnect attempts reached');
      console.warn(`[WebSocket] Maximum reconnect attempts (${this.options.maxReconnectAttempts}) reached. Giving up.`);
      
      // Schedule a final reset to try again after a longer delay
      setTimeout(() => {
        console.log('[WebSocket] Attempting final reconnection after cooling period');
        this.reconnectAttempts = 0;
        this.lastReconnectReset = Date.now();
        this.connect();
      }, 60000); // Try one more time after a minute
      
      this.dispatchEvent('reconnectFailed', {
        attempts: this.reconnectAttempts
      });
    }
  }
  
  /**
   * Handle WebSocket open event
   */
  handleOpen(event) {
    this.log('Connection established');
    this.connectionState = ConnectionState.OPEN;
    this.reconnectAttempts = 0; // Reset reconnect attempts on successful connection
    
    this.dispatchEvent('open', { event });
    this.dispatchEvent('stateChange', { state: this.connectionState });
    
    // Send any queued messages
    if (this.messageQueue.length > 0) {
      this.log(`Sending ${this.messageQueue.length} queued messages`);
      
      while (this.messageQueue.length > 0) {
        const message = this.messageQueue.shift();
        this.send(message, false); // Don't queue again if sending fails
      }
    }
    
    // Resubscribe to all channels
    if (this.channels.size > 0) {
      this.log(`Resubscribing to ${this.channels.size} channels`);
      
      this.channels.forEach(channel => {
        this.send({
          type: 'subscribe',
          channel
        });
      });
    }
    
    // Send initial ping
    setTimeout(() => {
      this.send({
        type: 'ping',
        timestamp: new Date().toISOString()
      });
    }, 500);
  }
  
  /**
   * Handle WebSocket close event
   */
  handleClose(event) {
    this.log(`Connection closed: ${event.code} ${event.reason}`);
    this.connectionState = ConnectionState.CLOSED;
    
    this.dispatchEvent('close', { 
      code: event.code,
      reason: event.reason,
      wasClean: event.wasClean
    });
    this.dispatchEvent('stateChange', { state: this.connectionState });
    
    // Try to reconnect if enabled and the close wasn't initiated by the client
    if (this.options.reconnectOnClose && event.code !== 1000) {
      this.scheduleReconnect();
    }
  }
  
  /**
   * Handle WebSocket message event
   */
  handleMessage(event) {
    try {
      const data = JSON.parse(event.data);
      this.log('Received message:', data.type || 'unknown', data);
      
      // Enhanced logging for important events
      if (data.type === 'user_registered' || data.action === 'add') {
        console.log('[WebSocket] 🔔 User registration event received:', data);
      }
      
      // Special handling for system messages
      switch (data.type) {
        case 'pong':
          // Handle pong response (optional)
          this.dispatchEvent('pong', { timestamp: data.timestamp });
          break;
          
        default:
          // Dispatch the message to all relevant listeners
          this.dispatchEvent('message', data);
          
          // Also dispatch based on message type
          if (data.type) {
            this.dispatchEvent(data.type, data);
          }
          
          // If the message belongs to a channel, dispatch to channel listeners
          if (data.channel) {
            this.dispatchEvent(`channel:${data.channel}`, data);
          }
      }
    } catch (error) {
      this.log('Error parsing message:', error);
      this.dispatchEvent('error', { 
        error,
        message: 'Failed to parse WebSocket message',
        raw: event.data
      });
    }
  }
  
  /**
   * Handle WebSocket error event
   */
  handleError(event) {
    this.log('WebSocket error:', event);
    
    // Enhanced error logging
    console.error(`[WebSocket] Error:`, event);
    
    // Check if we can determine more about the error
    if (this.connectionState === ConnectionState.CONNECTING) {
      console.error(`[WebSocket] Connection failed. Possible causes:
        - Backend server not running
        - Invalid WebSocket URL
        - CORS issues
        - Network connectivity problems
        - Authentication token invalid
      `);
      
      // Log token state (without exposing the actual token)
      const token = localStorage.getItem('authToken') || localStorage.getItem('token');
      console.info(`[WebSocket] Auth token available: ${!!token}`);
      
      // Log current URL to help with debugging
      console.info(`[WebSocket] Current location: ${window.location.href}`);
    }
    
    this.dispatchEvent('error', { event });
  }
  
  /**
   * Send a message to the WebSocket server
   */
  send(data, queueIfNotConnected = true) {
    // If not an object or already a string, wrap in an object
    const message = typeof data === 'object' ? data : { message: data };
    
    // Add timestamp if not present
    if (!message.timestamp) {
      message.timestamp = new Date().toISOString();
    }
    
    try {
      // Check if connected
      if (this.socket && this.connectionState === ConnectionState.OPEN) {
        this.socket.send(JSON.stringify(message));
        return true;
      } else if (queueIfNotConnected) {
        // Queue the message to be sent when connected
        this.messageQueue.push(message);
        this.log('Message queued:', message.type || 'unknown');
        
        // Try to connect if not connected
        if (this.connectionState === ConnectionState.CLOSED) {
          this.connect();
        }
        
        return false;
      } else {
        this.log('Message not sent, socket not connected:', message.type || 'unknown');
        return false;
      }
    } catch (error) {
      this.log('Error sending message:', error);
      this.dispatchEvent('error', { 
        error,
        message: 'Failed to send WebSocket message',
        data: message
      });
      return false;
    }
  }
  
  /**
   * Subscribe to a channel
   */
  subscribe(channel) {
    if (!channel) return false;
    
    this.channels.add(channel);
    
    // Send subscription request if connected
    if (this.connectionState === ConnectionState.OPEN) {
      this.send({
        type: 'subscribe',
        channel
      });
    }
    
    return true;
  }
  
  /**
   * Unsubscribe from a channel
   */
  unsubscribe(channel) {
    if (!channel) return false;
    
    this.channels.delete(channel);
    
    // Send unsubscription request if connected
    if (this.connectionState === ConnectionState.OPEN) {
      this.send({
        type: 'unsubscribe',
        channel
      });
    }
    
    return true;
  }
  
  /**
   * Register an event listener
   */
  on(event, callback) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    
    this.listeners.get(event).add(callback);
    return this;
  }
  
  /**
   * Remove an event listener
   */
  off(event, callback) {
    if (!this.listeners.has(event)) return this;
    
    if (callback) {
      this.listeners.get(event).delete(callback);
    } else {
      this.listeners.delete(event);
    }
    
    return this;
  }
  
  /**
   * Dispatch an event to all registered listeners
   */
  dispatchEvent(event, data) {
    if (!this.listeners.has(event)) return;
    
    this.listeners.get(event).forEach(callback => {
      try {
        callback(data);
      } catch (error) {
        console.error(`Error in WebSocket ${event} listener:`, error);
      }
    });
  }
  
  /**
   * Get the current connection state
   */
  getState() {
    return this.connectionState;
  }
  
  /**
   * Check if connected to the server
   */
  isConnected() {
    return this.connectionState === ConnectionState.OPEN;
  }
}

// Singleton instance
let wsClient = null;

/**
 * Get or create the WebSocket client instance
 */
export function getWebSocketClient(options = {}) {
  if (!wsClient) {
    // Get WebSocket URL from environment or dynamically construct based on current origin
    let wsUrl = import.meta.env.VITE_WS_URL;
    
    // If no URL is configured in env, dynamically determine based on current origin
    if (!wsUrl) {
      const location = window.location;
      const protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
      const host = location.host.includes('localhost:') ? 'localhost:5000' : location.host;
      
      // Use the same domain as the API but with WebSocket protocol
      wsUrl = `${protocol}//${host}/ws`;
      console.log(`Using dynamically generated WebSocket URL: ${wsUrl}`);
    }
    
    wsClient = new WebSocketClient(wsUrl, {
      reconnectOnClose: true,
      reconnectInterval: 2000,
      maxReconnectAttempts: 10,
      debug: import.meta.env.DEV || options.debug,
      autoConnect: options.autoConnect !== false,
      ...options
    });
  }
  
  return wsClient;
}

/**
 * React hook for using WebSocket connections
 * 
 * @param {Object} options - WebSocket connection options
 * @returns {Object} WebSocket client and connection state
 */
export function useWebSocket(options = {}) {
  const [connectionState, setConnectionState] = useState(ConnectionState.CLOSED);
  const [lastMessage, setLastMessage] = useState(null);
  const [error, setError] = useState(null);
  
  // Get or create the WebSocket client
  const wsRef = useRef(null);
  
  useEffect(() => {
    const client = getWebSocketClient({
      ...options,
      autoConnect: options.autoConnect !== false
    });
    
    wsRef.current = client;
    
    // Update state to match current client state
    setConnectionState(client.getState());
    
    // Set up event listeners
    const onStateChange = ({ state }) => setConnectionState(state);
    const onMessage = (message) => setLastMessage(message);
    const onError = (err) => setError(err);
    
    client.on('stateChange', onStateChange);
    client.on('message', onMessage);
    client.on('error', onError);
    
    // Clean up event listeners
    return () => {
      client.off('stateChange', onStateChange);
      client.off('message', onMessage);
      client.off('error', onError);
    };
  }, []); // Empty deps array ensures this only runs once

  // Helper methods
  const connect = useCallback(() => wsRef.current?.connect(), []);
  const disconnect = useCallback((code, reason) => wsRef.current?.disconnect(code, reason), []);
  const send = useCallback((message) => wsRef.current?.send(message), []);
  
  // Channel subscription helpers
  const subscribe = useCallback((channel) => wsRef.current?.subscribe(channel), []);
  const unsubscribe = useCallback((channel) => wsRef.current?.unsubscribe(channel), []);
  
  // Event registration helper
  const on = useCallback((event, callback) => {
    wsRef.current?.on(event, callback);
    return () => wsRef.current?.off(event, callback);
  }, []);
  
  return {
    connectionState,
    lastMessage,
    error,
    isConnected: connectionState === ConnectionState.OPEN,
    ws: wsRef.current,
    connect,
    disconnect,
    send,
    subscribe,
    unsubscribe,
    on
  };
}

/**
 * React hook for subscribing to a specific WebSocket channel
 * 
 * @param {string} channel - Channel to subscribe to
 * @param {Object} options - WebSocket connection options
 * @returns {Object} Channel state and messages
 */
export function useWebSocketChannel(channel, options = {}) {
  const { 
    ws, connectionState, isConnected, error, 
    subscribe, unsubscribe, on
  } = useWebSocket(options);
  
  const [channelMessages, setChannelMessages] = useState([]);
  const [lastChannelMessage, setLastChannelMessage] = useState(null);
  
  // Subscribe to channel when connection is established
  useEffect(() => {
    if (!channel) return;
    
    // Handler for channel messages
    const handleChannelMessage = (message) => {
      // Enhanced logging for important channels
      if (channel === 'users:pending' || channel === 'users:all') {
        console.log(`[WebSocketChannel:${channel}] Received message:`, message);
      }
      
      // For user_registered events, log more details
      if (message.type === 'user_registered' || message.action === 'add') {
        console.log(`[WebSocketChannel:${channel}] 🔔 User registration event:`, message);
      }
      
      // Always update the last message
      setLastChannelMessage(message);
      
      // Add message to history if keepHistory is true
      if (options.keepHistory) {
        setChannelMessages(prevMessages => {
          // Only keep the last N messages
          const maxMessages = options.maxMessages || 50;
          const newMessages = [...prevMessages, message];
          return newMessages.slice(-maxMessages);
        });
      }
    };
    
    // Subscribe to the channel and set up message handler
    if (isConnected) {
      subscribe(channel);
      
      // Listen for channel-specific messages
      const cleanupFn = on(`channel:${channel}`, handleChannelMessage);
      
      return () => {
        // Clean up subscription and event listener
        unsubscribe(channel);
        cleanupFn();
      };
    }
  }, [channel, isConnected, subscribe, unsubscribe, on, options.keepHistory, options.maxMessages]);

  // Helper to send a message to this specific channel
  const sendToChannel = useCallback((message) => {
    if (!channel || !ws) return false;
    
    const fullMessage = typeof message === 'object' 
      ? { ...message, channel } 
      : { type: 'message', content: message, channel };
      
    return ws.send(fullMessage);
  }, [channel, ws]);
  
  return {
    channelMessages,
    lastChannelMessage,
    sendToChannel,
    isConnected,
    connectionState,
    error
  };
}

export default useWebSocket;