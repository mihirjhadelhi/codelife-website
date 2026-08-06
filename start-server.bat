@echo off
echo Starting Blog Backend Server...
echo.
echo Make sure you have run: npm install
echo.
cd /d %~dp0
start "Blog Backend Server" cmd /k "npm start"
timeout /t 2 /nobreak >nul
echo.
echo Server should be starting...
echo Open admin.html in your browser after a few seconds.
echo.
pause

