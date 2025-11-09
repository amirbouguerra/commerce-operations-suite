@echo off
echo Restarting servers with subdomain detection fixes...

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
echo Starting frontend development servers for all subdomains...
echo ---------------------------------------------------
start cmd /k "npm run dev:all"

echo.
echo ---------------------------------------------------
echo Fixes applied:
echo ---------------------------------------------------
echo 1. Enhanced subdomain detection using Origin header
echo 2. Added detailed logging for debugging
echo 3. Improved error messages with diagnostic information
echo 4. Added special development mode handling
echo 5. Created diagnostic endpoint for subdomain testing
echo.
echo Please try the following:
echo.
echo 1. Test the subdomain detection:
echo    - Open http://staff.localhost:5173/api/debug/subdomain
echo.
echo 2. Try logging in:
echo    - http://staff.localhost:5173 (for staff users)
echo    - Use test@example.com / password
echo.
echo If you encounter issues, check the terminal windows for error messages.
echo ---------------------------------------------------

pause