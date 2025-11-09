@echo off
echo Starting Authentication System Servers...

echo.
echo ---------------------------------------------------
echo Starting backend API server...
echo ---------------------------------------------------
start cmd /k "cd backend && npm install && node server.js"

echo.
echo ---------------------------------------------------
echo Starting frontend development server...
echo ---------------------------------------------------
start cmd /k "npm install && npm run dev"

echo.
echo ---------------------------------------------------
echo Server startup instructions:
echo ---------------------------------------------------
echo 1. Wait until both servers have started
echo 2. The backend API should be running at: http://localhost:5000
echo 3. The frontend is accessible at these URLs:
echo    - Main: http://localhost:5173
echo    - Super Admin Portal: http://sa.localhost:5173
echo    - Admin Portal: http://admin.localhost:5173
echo    - Staff Portal: http://staff.localhost:5173
echo.
echo 4. For CORS testing, open: http://localhost:5173/cors-test.html
echo.
echo If you encounter issues, check the terminal windows for error messages.
echo ---------------------------------------------------

pause