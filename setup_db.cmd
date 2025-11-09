@echo off
echo Creating and setting up seller_portal database...
echo.
echo Step 1: Create the database
D:\xampp\mysql\bin\mysql.exe -u root -p -e "CREATE DATABASE IF NOT EXISTS seller_portal CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"

echo.
echo Step 2: Create schema tables
D:\xampp\mysql\bin\mysql.exe -u root -p seller_portal < "C:\Users\dell\Desktop\Freelance Projects\Websites\Authentication\seller_portal_schema.sql"

echo.
echo Step 3: Create triggers and sample data
D:\xampp\mysql\bin\mysql.exe -u root -p seller_portal < "C:\Users\dell\Desktop\Freelance Projects\Websites\Authentication\seller_portal_triggers.sql"

echo.
echo Database setup complete!
pause