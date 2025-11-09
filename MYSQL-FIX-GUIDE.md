# XAMPP MySQL "Shutdown Unexpectedly" Fix

## Problem Identified

Your MySQL error log shows that MySQL starts but gets stuck at "Waiting for purge to start" and never completes initialization. This prevents it from binding to the port and accepting connections.

## Quick Fix (Automated)

1. **Stop MySQL** in XAMPP Control Panel (if it's trying to run)
2. Run the script: `fix-mysql.bat`
3. Start MySQL again in XAMPP

## Manual Fix (If you prefer to do it yourself)

### Step 1: Stop MySQL
- Open XAMPP Control Panel
- Make sure MySQL is stopped (red status)

### Step 2: Backup Current Data
1. Open File Explorer
2. Navigate to: `C:\xampp\mysql`
3. Find the `data` folder
4. Rename it to: `data_old` (Right-click → Rename)

### Step 3: Create Fresh Data Folder
1. In the same location (`C:\xampp\mysql`)
2. Find the `backup` folder
3. Copy it (Ctrl+C)
4. Paste it (Ctrl+V) in the same location
5. Rename the copied `backup - Copy` folder to: `data`

### Step 4: Restore Your Database (If you had one)
1. Open the `data_old` folder
2. Look for a folder named `auth_system` (your database)
3. If it exists, copy it
4. Paste it into the new `data` folder

Also copy the `phpmyadmin` folder from `data_old` to `data` if you want to keep phpMyAdmin settings.

**DO NOT copy these folders:**
- `mysql`
- `performance_schema` 
- `test`
- Any `ibdata`, `ib_logfile`, or `aria_log` files

### Step 5: Start MySQL
1. Open XAMPP Control Panel
2. Click "Start" next to MySQL
3. It should start successfully now!

## After MySQL Starts Successfully

### Option A: If you restored the auth_system database
1. Open phpMyAdmin: http://localhost/phpmyadmin
2. Check if the `auth_system` database exists with all tables
3. If yes, you're done!

### Option B: If you're starting fresh
1. Open phpMyAdmin: http://localhost/phpmyadmin
2. Click "New" to create a database
3. Name it: `auth_system`
4. Click "Create"
5. Select the `auth_system` database
6. Click "Import" tab
7. Choose file: Browse to your project's `fix_database.sql`
8. Click "Go" to import

## Verify Everything Works

Run this in your project terminal:
```powershell
node backend/test-db.js
```

This will test if your Node.js app can connect to MySQL.

## If You Still Have Issues

### Check MySQL is actually running:
1. Open XAMPP Control Panel
2. MySQL should show "Running" with green background
3. Port should show: 3306

### Check the error log again:
1. XAMPP Control Panel
2. Click "Logs" next to MySQL
3. Look for any new ERROR messages
4. The last line should say something like: "ready for connections"

### Common Issues After Reset:

**"Access denied for user 'root'@'localhost'"**
- The root password might have been reset
- Edit your `.env` file in the backend folder
- Make sure `DB_PASSWORD=` is empty (no password)

**"Database 'auth_system' doesn't exist"**
- You need to create it (see Option B above)
- Or restore from your old data

**Port 3306 still in use**
- Another MySQL service might have started
- Check Windows Services (services.msc)
- Stop any MySQL or MariaDB services

## Troubleshooting Commands

Open PowerShell and run:

```powershell
# Check if port 3306 is in use
netstat -ano | findstr :3306

# Check for MySQL processes
tasklist | findstr mysqld
```

## Keep Your Backup Safe

Don't delete the `data_old` folder until you're sure everything works!
It contains your original database.

## Prevention

To avoid this issue in the future:
1. Always stop MySQL properly through XAMPP (don't force-close)
2. Don't shut down your computer while MySQL is running
3. Keep regular SQL exports of your databases
4. Use the "Backup" feature in phpMyAdmin weekly
