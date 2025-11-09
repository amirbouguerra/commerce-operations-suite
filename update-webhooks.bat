@echo off
cd backend
echo.
echo ========================================
echo  UPDATING SHOPIFY WEBHOOKS
echo ========================================
echo.
echo This will update your Shopify webhooks to use the current tunnel URL from .env
echo.
pause
echo.
node update-webhooks.cjs
echo.
echo ========================================
echo  DONE!
echo ========================================
echo.
pause
