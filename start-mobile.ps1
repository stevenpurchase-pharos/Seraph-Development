# Start Pharos mobile app (Expo) with Node.js on PATH
$env:PATH = "C:\Program Files\nodejs;" + $env:PATH
$env:TERM = "xterm-256color"
Set-Location $PSScriptRoot

Write-Host ""
Write-Host "Starting Expo in a new window..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "`$env:PATH='C:\Program Files\nodejs;' + `$env:PATH; `$env:TERM='xterm-256color'; Set-Location '$PSScriptRoot'; npm run dev:mobile"

Start-Sleep -Seconds 8
npm run show-qr
