@echo off
echo.
echo ========================================
echo   Starting Backend Server with Webhooks
echo ========================================
echo.

cd /d "%~dp0backend"

echo [1/2] Checking database setup...
node setup-webhook-tables.js
if errorlevel 1 (
    echo.
    echo ERROR: Database setup failed!
    pause
    exit /b 1
)

echo.
echo [2/2] Starting server...
echo.
node server.js
