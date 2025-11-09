# WebSocket Connection Troubleshooting

This document helps resolve issues with the real-time WebSocket connections in the Authentication System.

## Recent Fixes

1. **WebSocket URL Configuration**
   - Added `VITE_WS_URL=ws://localhost:5000/ws` to environment files
   - Enhanced WebSocket client to dynamically determine URL based on current domain

2. **Connection Status Handling**
   - Fixed issues with `connectionState` variable in dashboard components
   - Improved error reporting for WebSocket connection failures

## Testing WebSocket Connections

### Browser Test

1. Login to your portal (Admin or SuperAdmin)
2. Open browser Developer Tools (F12)
3. Navigate to Console tab
4. Copy and paste the contents of `test-websocket.js` into the console
5. Press Enter to run the test
6. Check the console for connection status and messages

### Server Test

Run `test-websocket.bat` from the command line to test the WebSocket server directly:

```
> test-websocket.bat
```

## Common Issues and Solutions

### 1. "WebSocket connection failed" Error

**Possible causes:**
- Backend server not running
- CORS issues
- Authentication token invalid or expired

**Solutions:**
- Ensure backend server is running with `npm start` in the backend folder
- Check that your authentication token is valid (try logging out and back in)
- Verify the WebSocket URL in `.env` matches your backend server configuration

### 2. "connectionState is not defined" Error

**Possible causes:**
- Incorrect component destructuring
- Hook return values mismatch

**Solution:**
- This has been fixed by ensuring the `connectionState` variable is properly returned from all WebSocket hooks

### 3. Connection Instability

**Possible causes:**
- Network issues
- Server timeouts
- Client reconnection issues

**Solutions:**
- The WebSocket client has automatic reconnection enabled
- If connections are unstable, check the network tab for specific error codes
- Try refreshing the page to reestablish the WebSocket connection

## WebSocket Channel Reference

This system uses the following WebSocket channels:

1. `users:all` - All user events (creation, updates, deletions)
2. `users:pending` - Events for pending users only
3. `notifications` - System-wide notifications
4. `notifications:user:{userId}` - User-specific notifications

## Debugging Tips

1. Enable debug mode by adding `debug: true` to WebSocketClient options
2. Monitor connection state changes in the browser console
3. Look for WebSocket frames in Network tab (filter by WS)
4. Check server logs for WebSocket connection events

If issues persist, please contact the system administrator.