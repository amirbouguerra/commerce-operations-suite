@echo off
echo ======================================
echo Restarting servers with real-time fixes
echo ======================================

cd "%~dp0"
echo Stopping any running Node.js processes...
taskkill /F /IM node.exe /T 2>nul

echo Setting up environment...
set DEBUG=ws,websocket*
set NODE_ENV=development

echo Clearing browser cache may be needed for WebSocket changes to take effect.
echo.

echo Starting backend server with real-time enhancements...
cd backend
start cmd /k "echo Starting backend server... && npm start"
cd ..

echo Waiting for backend to initialize (5 seconds)...
timeout /t 5 >nul

echo Starting frontend development server...
start cmd /k "echo Starting frontend server... && npm run dev"

echo.
echo Servers started with WebSocket improvements!
echo To test signup events, open a new browser window and register a new user.
echo Real-time notifications should appear instantly in the admin dashboard.
echo.
echo If issues persist:
echo 1. Check browser console for WebSocket connection logs
echo 2. Try clearing browser cache and refreshing
echo 3. See WEBSOCKET-TROUBLESHOOTING.md for more information