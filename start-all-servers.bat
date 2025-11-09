@echo off
echo Starting Authentication System...

echo.
echo ---------------------------------------------------
echo Step 1: Starting backend API server
echo ---------------------------------------------------
echo Opening a new command prompt window for the backend server...
start cmd /k "cd %~dp0backend && node server.js"

echo.
echo ---------------------------------------------------
echo Step 2: Starting frontend servers for all subdomains
echo ---------------------------------------------------
echo This will start three frontend servers:
echo - Super Admin: http://sa.localhost:5173
echo - Admin: http://admin.localhost:5174
echo - Staff: http://staff.localhost:5175
echo.
echo Opening a new command prompt window for the frontend servers...
start cmd /k "cd %~dp0 && npm run dev:all"

echo.
echo ---------------------------------------------------
echo All servers should be starting now!
echo.
echo You can access the application at:
echo - http://sa.localhost:5173 (for super admins)
echo - http://admin.localhost:5174 (for admins)
echo - http://staff.localhost:5175 (for staff)
echo.
echo For testing, use:
echo - Super Admin: superadmin@example.com / password
echo - Admin: admin@example.com / password
echo - Staff: test@example.com / password
echo ---------------------------------------------------
echo.

pause