@echo off
echo Running Authentication System Tests...

echo.
echo ---------------------------------------------------
echo IMPORTANT: Make sure both servers are running
echo Before running this script, start:
echo 1. Backend server (node server.js)
echo 2. Frontend development server (npm run dev)
echo ---------------------------------------------------

echo.
echo Choose a test to run:
echo 1. Test subdomain detection only
echo 2. Test staff login only
echo 3. Test admin login only
echo 4. Test super admin login only
echo 5. Run all tests
echo.

set /p choice="Enter your choice (1-5): "

echo.
cd backend

if "%choice%"=="1" (
    node test-auth-system.js subdomain
) else if "%choice%"=="2" (
    node test-auth-system.js staff
) else if "%choice%"=="3" (
    node test-auth-system.js admin
) else if "%choice%"=="4" (
    node test-auth-system.js sa
) else if "%choice%"=="5" (
    node test-auth-system.js
) else (
    echo Invalid choice!
)

echo.
echo Tests completed.
pause