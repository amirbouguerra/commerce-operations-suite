# Authentication System - User Guide

## Overview

This authentication system uses subdomains to provide different portals for different user roles:

- **Super Admin Portal**: http://sa.localhost:5173
- **Admin Portal**: http://admin.localhost:5174
- **Staff Portal**: http://staff.localhost:5175

## Test Accounts

For testing purposes, you can use the following accounts:

| Role        | Email                   | Password | Portal URL                |
|-------------|-------------------------|----------|---------------------------|
| Super Admin | superadmin@example.com  | password | http://sa.localhost:5173  |
| Admin       | admin@example.com       | password | http://admin.localhost:5174 |
| Staff       | test@example.com        | password | http://staff.localhost:5175 |

## Common Issues & Troubleshooting

### Browser Blocking Issues

If you see any of these errors:
- "Your browser extension is blocking the login request"
- "ERR_BLOCKED_BY_CLIENT"
- "Network error. Please try again."

**Solution**:
1. Disable ad blockers or privacy extensions for localhost domains
2. Add localhost domains to your extension's allowlist
3. Try using a different browser

### Role Access Issues

If you see: "This account belongs to [role] portal. Please use the correct portal to login."

**Solution**:
Make sure you're using the correct subdomain URL for your account role:
- Super Admins must use: http://sa.localhost:5173
- Admins must use: http://admin.localhost:5174
- Staff (confirmer, seller, supervisor roles) must use: http://staff.localhost:5175

### Starting the Application

To start all servers at once:
1. Open a terminal/command prompt
2. Navigate to the project root directory
3. Run the start script: `.\start-all-servers.bat` (Windows) or `bash start-all-servers.sh` (Linux/Mac)

## Staff Role Notes

The staff portal (http://staff.localhost:5175) supports multiple staff sub-roles:
- confirmer
- seller
- supervisor

All of these roles should log in through the staff portal.