@echo off
set PATH=C:\Program Files\nodejs;%PATH%
cd /d "%~dp0"

echo.
echo Freeing port 3000 if needed...
call npx --yes kill-port 3000 >nul 2>&1

echo Starting Pharos web app in a new window...
echo.

start "Pharos Web" cmd /k "cd /d %~dp0 && set PATH=C:\Program Files\nodejs;%PATH% && echo. && echo Open http://localhost:3000 when you see Ready. && echo Press Ctrl+C here to stop the server. && echo. && npm run dev:web"

echo.
echo A window titled "Pharos Web" should have opened.
echo If localhost still fails, wait until you see Ready in that window.
echo.
pause
