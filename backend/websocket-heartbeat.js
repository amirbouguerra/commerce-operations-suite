/**
 * WebSocket Heartbeat Middleware
 * 
 * This module adds heartbeat functionality to the WebSocket server
 * to keep connections alive and detect stale connections.
 */

// Set up periodic heartbeat to keep WebSocket connections alive
function setupHeartbeat(wss, options = {}) {
  const interval = options.interval || 30000; // Default 30 seconds
  const timeoutInterval = options.timeout || 60000; // Default 60 seconds
  
  console.log(`[WebSocket] Setting up heartbeat mechanism (interval: ${interval}ms, timeout: ${timeoutInterval}ms)`);
  
  // Set up server-side interval to check client connections
  const heartbeatInterval = setInterval(() => {
    if (!wss || !wss.clients || typeof wss.clients.forEach !== 'function') {
      console.log('[WebSocket] Heartbeat: WebSocket server not initialized');
      return;
    }
    
    // Send heartbeat to all connected clients
    let activeCount = 0;
    let terminatedCount = 0;
    
    // Check each client in the clients Map
    for (const [clientId, client] of wss.clients.entries()) {
      if (!client || !client.ws) continue;
      
      const ws = client.ws;
      
      // Check if this connection is stale
      if (client.lastPing && Date.now() - client.lastPing > timeoutInterval) {
        console.log(`[WebSocket] Client ${clientId} timed out (no pong) - terminating connection`);
        try {
          ws.terminate();
          terminatedCount++;
        } catch (e) {
          console.error(`[WebSocket] Error terminating client ${clientId}:`, e);
        }
        continue;
      }
      
      // Check if socket is still open
      if (ws.readyState === 1) { // WebSocket.OPEN
        try {
          // Send a ping message
          client.lastPing = Date.now();
          ws.send(JSON.stringify({
            type: 'ping',
            timestamp: new Date().toISOString()
          }));
          activeCount++;
        } catch (e) {
          console.error(`[WebSocket] Error sending ping to client ${clientId}:`, e);
        }
      }
    }
    
    console.log(`[WebSocket] Heartbeat: ${activeCount} active connections, ${terminatedCount} terminated`);
  }, interval);
  
  // Return cleanup function
  return () => {
    clearInterval(heartbeatInterval);
    console.log('[WebSocket] Heartbeat mechanism stopped');
  };
}

module.exports = setupHeartbeat;