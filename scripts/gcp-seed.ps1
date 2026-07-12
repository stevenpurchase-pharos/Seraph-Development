# Seed Cloud SQL after gcp-setup.ps1. Starts Cloud SQL Auth Proxy if needed.
# Usage: .\scripts\gcp-seed.ps1

$ErrorActionPreference = "Stop"
$root = Resolve-Path (Join-Path $PSScriptRoot "..")
Set-Location $root

$gcloud = Join-Path $env:LOCALAPPDATA "Google\Cloud SDK\google-cloud-sdk\bin\gcloud.cmd"
if (-not (Test-Path $gcloud)) { $gcloud = "gcloud" }

$cfgPath = Join-Path $root ".gcp-deploy.env"
if (-not (Test-Path $cfgPath)) {
  throw "Missing .gcp-deploy.env - run gcp-setup.ps1 first."
}

$cfg = @{}
Get-Content $cfgPath | ForEach-Object {
  if ($_ -match "^\s*#" -or $_ -notmatch "=") { return }
  $k, $v = $_.Split("=", 2)
  $cfg[$k.Trim()] = $v.Trim()
}

$proxyDir = Join-Path $env:LOCALAPPDATA "cloud-sql-proxy"
$proxyExe = Join-Path $proxyDir "cloud-sql-proxy.exe"
if (-not (Test-Path $proxyExe)) {
  New-Item -ItemType Directory -Force -Path $proxyDir | Out-Null
  Write-Host "Downloading Cloud SQL Auth Proxy..."
  $url = "https://storage.googleapis.com/cloud-sql-connectors/cloud-sql-proxy/v2.14.3/cloud-sql-proxy.x64.exe"
  Invoke-WebRequest -Uri $url -OutFile $proxyExe
}

$port = 5433
$proxy = Start-Process -FilePath $proxyExe -ArgumentList @(
  $cfg.ConnectionName,
  "--port", "$port",
  "--gcloud-auth"
) -PassThru -WindowStyle Hidden

Start-Sleep -Seconds 5

try {
  $env:DATABASE_URL = "postgresql://$($cfg.AppDbUser):$($cfg.AppDbPassword)@127.0.0.1:$port/pharos_hr?schema=public"
  Write-Host "Running migrations..."
  npm run db:migrate --workspace=@pharos-hr/web
  if ($LASTEXITCODE -ne 0) { throw "migrate failed" }
  Write-Host "Seeding..."
  npm run db:seed --workspace=@pharos-hr/web
  if ($LASTEXITCODE -ne 0) { throw "seed failed" }
  Write-Host "Seed complete."
} finally {
  if ($proxy -and -not $proxy.HasExited) {
    Stop-Process -Id $proxy.Id -Force -ErrorAction SilentlyContinue
  }
}
