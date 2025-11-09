@echo off
echo Restarting servers with CORS fixes...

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
echo Starting frontend development server...
echo ---------------------------------------------------
start cmd /k "npm run dev"

echo.
echo ---------------------------------------------------
echo CORS fixes applied:
echo ---------------------------------------------------
echo 1. Updated CORS configuration in the backend to allow custom headers
echo 2. Simplified API client headers in the frontend
echo.
echo Please try logging in from:
echo    - http://staff.localhost:5173 (for staff)
echo    - http://admin.localhost:5173 (for admins)
echo    - http://sa.localhost:5173 (for super admins)
echo.
echo If you encounter issues, check the terminal windows for error messages.
echo ---------------------------------------------------

pause