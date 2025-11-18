@echo off
echo Updating order items to link all orders to VitC (SKU: CCFA)...
echo.

:: Find MySQL path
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

IF NOT EXIST %MYSQL_PATH% (
    echo Error: MySQL not found. Please check your MySQL installation.
    pause
    exit /b 1
)

"%MYSQL_PATH%" -u root seller_portal < "C:\Users\dell\Desktop\Freelance Projects\Websites\Authentication\link_all_to_vitc.sql"

if %errorlevel% equ 0 (
    echo.
    echo ✓ Successfully updated all order items to VitC product!
    echo   Product ID: PRD-F4302C
    echo   Product Name: VitC
    echo   SKU: CCFA
    echo   All orders now linked to this product.
) else (
    echo.
    echo ✗ Error updating order items. Please check the SQL script.
)

echo.
pause
