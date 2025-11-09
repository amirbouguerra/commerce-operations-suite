@echo off
echo Starting Cloudflare Tunnel...
echo.
echo IMPORTANT: Keep this window open! Do not close it.
echo The tunnel URL will appear below - copy it for your .env file
echo.
cloudflared.exe tunnel --url http://localhost:5000
