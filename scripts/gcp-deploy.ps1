# Deploy / update Pharos HR on Cloud Run from source.
# Prerequisites: .\scripts\gcp-setup.ps1 completed; .gcp-deploy.env present.

param(
  [string]$ProjectId = "",
  [string]$Region = "europe-west2"
)

$ErrorActionPreference = "Stop"
$root = Resolve-Path (Join-Path $PSScriptRoot "..")
Set-Location $root

$gcloud = Join-Path $env:LOCALAPPDATA "Google\Cloud SDK\google-cloud-sdk\bin\gcloud.cmd"
if (-not (Test-Path $gcloud)) { $gcloud = "gcloud" }

$cfgPath = Join-Path $root ".gcp-deploy.env"
if (-not (Test-Path $cfgPath)) {
  throw "Missing .gcp-deploy.env - run .\scripts\gcp-setup.ps1 first."
}

$cfg = @{}
Get-Content $cfgPath | ForEach-Object {
  if ($_ -match "^\s*#" -or $_ -notmatch "=") { return }
  $k, $v = $_.Split("=", 2)
  $cfg[$k.Trim()] = $v.Trim()
}

if (-not $ProjectId) { $ProjectId = $cfg.ProjectId }
if ($cfg.Region) { $Region = $cfg.Region }
$connectionName = $cfg.ConnectionName
$saEmail = $cfg.ServiceAccount
$bucket = $cfg.Bucket

if (-not $ProjectId -or -not $connectionName -or -not $saEmail -or -not $bucket) {
  throw ".gcp-deploy.env is incomplete."
}

& $gcloud config set project $ProjectId
if ($LASTEXITCODE -ne 0) { throw "Failed to set project" }

Write-Host "Deploying Cloud Run service pharos-hr..."
& $gcloud run deploy pharos-hr `
  --source . `
  --project $ProjectId `
  --region $Region `
  --platform managed `
  --allow-unauthenticated `
  --service-account $saEmail `
  --add-cloudsql-instances $connectionName `
  --memory 1Gi `
  --cpu 1 `
  --timeout 300 `
  --max-instances 5 `
  --min-instances 0 `
  --port 8080 `
  --set-secrets "DATABASE_URL=pharos-hr-database-url:latest,JWT_SECRET=pharos-hr-jwt:latest" `
  --set-env-vars "NODE_ENV=production,GCS_BUCKET=$bucket,GOOGLE_CLOUD_PROJECT=$ProjectId" `
  --quiet

if ($LASTEXITCODE -ne 0) { throw "Cloud Run deploy failed" }

$url = & $gcloud run services describe pharos-hr --project $ProjectId --region $Region --format="value(status.url)"
& $gcloud run services update pharos-hr `
  --project $ProjectId `
  --region $Region `
  --update-env-vars "NEXT_PUBLIC_APP_URL=$url" `
  --quiet

Write-Host ""
Write-Host "Deployed: $url"
Write-Host "Demo login: admin@pharos.demo / demo1234"
