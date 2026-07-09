@echo off
set PATH=C:\Program Files\nodejs;%PATH%
set TERM=xterm-256color
cd /d "%~dp0"

echo.
echo Starting Pharos mobile (Expo SDK 54)...
echo.

start "Pharos Expo" cmd /k "cd /d %~dp0 && set PATH=C:\Program Files\nodejs;%PATH% && set TERM=xterm-256color && npm run dev:mobile"

echo Waiting for Metro to start...
ping -n 9 127.0.0.1 >nul

npm run show-qr

echo.
echo Expo is running in the other terminal window.
echo If the QR code did not appear there, use the browser link above.
echo.
pause
