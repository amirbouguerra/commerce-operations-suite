@echo off
echo ===================================
echo Restarting servers with debug mode
echo ===================================

cd "%~dp0"
echo Stopping any running Node.js processes...
taskkill /F /IM node.exe /T

echo Setting up environment...
set DEBUG=ws,websocket*
set NODE_ENV=development

echo Starting backend server with WebSocket debugging...
cd backend
start cmd /k "echo Starting backend server with WebSocket debugging... && npm start"
cd ..

echo Starting frontend development server...
start cmd /k "echo Starting frontend server... && npm run dev"

echo Servers started with WebSocket debugging enabled
echo To test WebSocket connections, use test-websocket.bat
echo.
echo Check WEBSOCKET-TROUBLESHOOTING.md for more information