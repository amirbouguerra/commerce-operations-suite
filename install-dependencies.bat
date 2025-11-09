@echo off
echo Installing dependencies for Authentication System...

echo.
echo ---------------------------------------------------
echo Installing frontend dependencies
echo ---------------------------------------------------
echo Running: npm install
npm install

echo.
echo ---------------------------------------------------
echo Installing backend dependencies
echo ---------------------------------------------------
echo Running: cd backend && npm install
cd backend
npm install
cd ..

echo.
echo ---------------------------------------------------
echo Dependencies installation complete!
echo.
echo To start the servers, run: start-all-servers.bat
echo ---------------------------------------------------
echo.

pause