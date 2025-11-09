@echo off
echo Restarting Authentication System Servers with Fixes...

echo.
echo ---------------------------------------------------
echo Stopping any running Node.js processes (if any)...
echo ---------------------------------------------------
taskkill /f /im node.exe >nul 2>&1

echo.
echo ---------------------------------------------------
echo Starting backend API server...
echo ---------------------------------------------------
start cmd /k "cd backend && node server.js"

echo.
echo ---------------------------------------------------
echo Starting subdomain test server (optional)...
echo ---------------------------------------------------
start cmd /k "cd backend && node subdomain-test.js"

echo.
echo ---------------------------------------------------
echo Starting frontend development server...
echo ---------------------------------------------------
start cmd /k "npm run dev"

echo.
echo ---------------------------------------------------
echo Server startup instructions:
echo ---------------------------------------------------
echo 1. Wait until both servers have started
echo 2. The backend API should be running at: http://localhost:5000
echo 3. The subdomain test server should be running at: http://localhost:5001
echo 4. The frontend is accessible at these URLs:
echo    - Main: http://localhost:5173
echo    - Super Admin Portal: http://sa.localhost:5173
echo    - Admin Portal: http://admin.localhost:5173
echo    - Staff Portal: http://staff.localhost:5173
echo.
echo 5. You can test subdomain detection at: http://staff.localhost:5001/test/subdomain
echo.
echo If you encounter issues, check the terminal windows for error messages.
echo ---------------------------------------------------

pause