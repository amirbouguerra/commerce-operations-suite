@echo off
echo ========================================
echo Fixing webhook_event_logs table
echo Making connection_id nullable
echo ========================================

cd /d "%~dp0backend\db"

mysql -u root -p seller_portal < fix_webhook_event_logs_nullable.sql

if %errorlevel% equ 0 (
    echo.
    echo ========================================
    echo ✅ Migration completed successfully!
    echo ========================================
) else (
    echo.
    echo ========================================
    echo ❌ Migration failed!
    echo ========================================
)

pause
