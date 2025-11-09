/**
 * WebSocket Connection Debugger
 * Copy and paste this entire script into the browser console
 * to debug WebSocket connection issues.
 */
(function() {
  console.log("========================================");
  console.log("🔍 WebSocket Connection Debugger");
  console.log("========================================");
  
  // Check for auth token
  function checkTokens() {
    const tokens = {
      localStorage: {
        authToken: localStorage.getItem('authToken'),
        token: localStorage.getItem('token')
      },
      sessionStorage: {
        authToken: sessionStorage.getItem('authToken'),
        token: sessionStorage.getItem('token')
      }
    };
    
    console.log("🔑 Auth Tokens:");
    console.log(`   localStorage.authToken: ${tokens.localStorage.authToken ? '✅ Present' : '❌ Missing'}`);
    console.log(`   localStorage.token: ${tokens.localStorage.token ? '✅ Present' : '❌ Missing'}`);
    console.log(`   sessionStorage.authToken: ${tokens.sessionStorage.authToken ? '✅ Present' : '❌ Missing'}`);
    console.log(`   sessionStorage.token: ${tokens.sessionStorage.token ? '✅ Present' : '❌ Missing'}`);
    
    return tokens;
  }
  
  // Check network connectivity
  async function checkConnectivity() {
    console.log("🌐 Checking network connectivity...");
    
    try {
      const start = Date.now();
      const response = await fetch('/api/ping', { 
        method: 'GET',
        headers: { 'Content-Type': 'application/json' }
      });
      const elapsed = Date.now() - start;
      
      console.log(`   API Ping: ${response.ok ? '✅ Success' : '❌ Failed'} (${elapsed}ms)`);
      return response.ok;
    } catch (error) {
      console.log(`   API Ping: ❌ Error - ${error.message}`);
      return false;
    }
  }
  
  // Test WebSocket connection
  async function testWebSocket() {
    console.log("🔌 Testing WebSocket connection...");
    
    const tokens = checkTokens();
    const token = tokens.localStorage.authToken || 
                  tokens.localStorage.token || 
                  tokens.sessionStorage.authToken || 
                  tokens.sessionStorage.token;
    
    if (!token) {
      console.error("❌ No authentication token found. Please login first.");
      return;
    }
    
    // Get WebSocket URL
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const host = window.location.host.includes('localhost') ? 'localhost:5000' : window.location.host;
    const wsUrl = `${protocol}//${host}/ws?token=${encodeURIComponent(token)}`;
    
    console.log(`   Connecting to: ${wsUrl}`);
    
    // Create WebSocket
    const ws = new WebSocket(wsUrl);
    
    ws.onopen = () => {
      console.log("   WebSocket: ✅ Connection established!");
      
      // Send test message
      const testMsg = { 
        type: 'ping', 
        timestamp: new Date().toISOString() 
      };
      ws.send(JSON.stringify(testMsg));
      console.log("   WebSocket: 📤 Sent ping message");
    };
    
    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        console.log("   WebSocket: 📥 Received message:", data);
      } catch (e) {
        console.log("   WebSocket: 📥 Received raw message:", event.data);
      }
    };
    
    ws.onerror = (error) => {
      console.error("   WebSocket: ❌ Connection error:", error);
    };
    
    ws.onclose = (event) => {
      console.log(`   WebSocket: ⚠️ Connection closed (Code: ${event.code}, Reason: ${event.reason || 'None provided'})`);
    };
    
    // Return cleanup function
    return () => {
      console.log("   WebSocket: Closing test connection");
      ws.close();
    };
  }
  
  // Check current environment
  function checkEnvironment() {
    console.log("🔧 Environment:");
    console.log(`   URL: ${window.location.href}`);
    console.log(`   Protocol: ${window.location.protocol}`);
    console.log(`   Host: ${window.location.host}`);
    console.log(`   Origin: ${window.location.origin}`);
    console.log(`   User Agent: ${navigator.userAgent}`);
    
    // Check for environment variables
    const envVars = [
      'VITE_API_URL',
      'VITE_WS_URL',
      'VITE_APP_ENV'
    ];
    
    console.log("📊 Environment Variables:");
    envVars.forEach(varName => {
      try {
        const value = import.meta?.env?.[varName];
        console.log(`   ${varName}: ${value ? `"${value}"` : '❌ Not set'}`);
      } catch (error) {
        console.log(`   ${varName}: ❓ Cannot access (${error.message})`);
      }
    });
  }
  
  // Run all checks
  async function runDiagnostics() {
    console.log("🚀 Starting WebSocket diagnostics...");
    
    checkEnvironment();
    checkTokens();
    await checkConnectivity();
    
    console.log("\n📋 WebSocket Connection Test:");
    const cleanup = await testWebSocket();
    
    console.log("\n🔍 Diagnostics complete!");
    console.log("To close the test WebSocket connection, run:");
    console.log("   window.closeWsTest()");
    
    // Add cleanup function to window
    window.closeWsTest = () => {
      if (cleanup) {
        cleanup();
        console.log("Test WebSocket connection closed");
      }
    };
  }
  
  // Run the diagnostics
  runDiagnostics();
})();