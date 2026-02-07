@echo off
echo Starting Local Web Server...
echo.
echo This will serve your website on http://localhost:8000
echo.
cd /d %~dp0
echo Opening browser in 3 seconds...
timeout /t 3 /nobreak >nul
start http://localhost:8000/admin.html
python -m http.server 8000
if errorlevel 1 (
    echo Python not found. Trying Node.js http-server...
    npx http-server -p 8000
)

