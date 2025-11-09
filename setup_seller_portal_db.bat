@echo off
echo Creating seller_portal database...

:: Find MySQL path - try several common locations
SET MYSQL_PATH=C:\xampp\mysql\bin\mysql.exe
IF NOT EXIST %MYSQL_PATH% (
    SET MYSQL_PATH=C:\wamp\bin\mysql\mysql5.7.31\bin\mysql.exe
)
IF NOT EXIST %MYSQL_PATH% (
    SET MYSQL_PATH=C:\wamp64\bin\mysql\mysql5.7.31\bin\mysql.exe
)
IF NOT EXIST %MYSQL_PATH% (
    SET MYSQL_PATH=C:\Program Files\MySQL\MySQL Server 5.7\bin\mysql.exe
)
IF NOT EXIST %MYSQL_PATH% (
    SET MYSQL_PATH=C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql.exe
)

:: Check if MySQL was found
IF NOT EXIST %MYSQL_PATH% (
    echo MySQL executable not found! Please update this script with the correct path.
    echo Looking in these locations:
    echo - C:\xampp\mysql\bin\mysql.exe
    echo - C:\wamp\bin\mysql\mysql5.7.31\bin\mysql.exe
    echo - C:\wamp64\bin\mysql\mysql5.7.31\bin\mysql.exe
    echo - C:\Program Files\MySQL\MySQL Server 5.7\bin\mysql.exe
    echo - C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql.exe
    goto :error
)

echo Found MySQL at: %MYSQL_PATH%
echo.

:: Get the directory of this batch file
SET SCRIPT_DIR=%~dp0
SET SQL_FILE=%SCRIPT_DIR%create_seller_portal_db.sql

:: Check if SQL file exists
IF NOT EXIST "%SQL_FILE%" (
    echo SQL file not found at: %SQL_FILE%
    goto :error
)

echo Using SQL file: %SQL_FILE%
echo.

:: Run the MySQL command
echo Running MySQL script to create database...
"%MYSQL_PATH%" -u root -p < "%SQL_FILE%"

if %ERRORLEVEL% EQU 0 (
    echo.
    echo Database created successfully!
) else (
    echo.
    echo Error running MySQL script. Please check the error messages above.
    goto :error
)

goto :end

:error
echo.
echo Database setup failed.
exit /b 1

:end
echo.
echo Database setup completed.
pause