@echo off
echo ========================================
echo XAMPP MySQL Fix Script
echo ========================================
echo.
echo This script will:
echo 1. Backup your current MySQL data
echo 2. Reset MySQL to a fresh state
echo 3. Restore your databases
echo.
echo WARNING: Make sure MySQL is STOPPED in XAMPP before continuing!
echo.
pause

echo.
echo Step 1: Backing up current data folder...
cd C:\xampp\mysql

if exist data_backup_old (
    echo Removing old backup...
    rmdir /s /q data_backup_old
)

if exist data (
    echo Renaming current data folder to data_backup_old...
    ren data data_backup_old
    echo Backup created successfully!
) else (
    echo No data folder found. Skipping backup.
)

echo.
echo Step 2: Creating fresh data folder from backup template...
if exist backup (
    echo Copying backup folder to data...
    xcopy backup data\ /E /I /H /Y
    echo Fresh data folder created!
) else (
    echo ERROR: backup folder not found in C:\xampp\mysql\
    echo Please reinstall XAMPP or restore manually.
    pause
    exit /b 1
)

echo.
echo Step 3: Restoring your databases (if any exist)...
if exist data_backup_old\auth_system (
    echo Restoring auth_system database...
    xcopy data_backup_old\auth_system data\auth_system\ /E /I /H /Y
    echo auth_system restored!
) else (
    echo No auth_system database found to restore.
)

if exist data_backup_old\phpmyadmin (
    echo Restoring phpmyadmin database...
    xcopy data_backup_old\phpmyadmin data\phpmyadmin\ /E /I /H /Y
    echo phpmyadmin restored!
)

echo.
echo ========================================
echo MySQL Reset Complete!
echo ========================================
echo.
echo Next steps:
echo 1. Open XAMPP Control Panel
echo 2. Click "Start" next to MySQL
echo 3. MySQL should start successfully now
echo.
echo If you had the auth_system database, it has been restored.
echo If not, you'll need to create it fresh and import your SQL files.
echo.
echo Your old data is saved in: C:\xampp\mysql\data_backup_old
echo.
pause
