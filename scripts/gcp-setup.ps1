# One-time GCP setup for Pharos HR (Cloud Run + Cloud SQL + GCS + secrets).
# Requires: gcloud authenticated with billing permission.
#
# Usage:
#   .\scripts\gcp-setup.ps1
#   .\scripts\gcp-setup.ps1 -ProjectId "pharos-hr-123456" -BillingAccount "XXXXXX-XXXXXX-XXXXXX"

param(
  [string]$ProjectId = "pharos-hr",
  [string]$Region = "europe-west2",
  [string]$BillingAccount = ""
)

$gcloud = Join-Path $env:LOCALAPPDATA "Google\Cloud SDK\google-cloud-sdk\bin\gcloud.cmd"
if (-not (Test-Path $gcloud)) {
  $gcloud = "gcloud"
}

function Invoke-GCloud {
  param([Parameter(ValueFromRemainingArguments = $true)][string[]]$GCloudArgs)
  & $gcloud @GCloudArgs
  if ($LASTEXITCODE -ne 0) { throw "gcloud $($GCloudArgs -join ' ') failed ($LASTEXITCODE)" }
}

$ErrorActionPreference = "Continue"
Write-Host "Using gcloud: $gcloud"

& $gcloud projects describe $ProjectId 2>&1 | Out-Null
$projectExists = ($LASTEXITCODE -eq 0)
$ErrorActionPreference = "Stop"

if (-not $projectExists) {
  Write-Host "Creating project $ProjectId…"
  Invoke-GCloud projects create $ProjectId --name="Pharos HR"
} else {
  Write-Host "Project $ProjectId already exists."
}

if (-not $BillingAccount) {
  Write-Host "Listing billing accounts…"
  & $gcloud billing accounts list
  throw "Pass -BillingAccount (see list above), e.g. -BillingAccount XXXXXX-XXXXXX-XXXXXX"
}

Invoke-GCloud billing projects link $ProjectId --billing-account=$BillingAccount
Invoke-GCloud config set project $ProjectId

Write-Host "Enabling APIs…"
Invoke-GCloud services enable `
  run.googleapis.com `
  sqladmin.googleapis.com `
  secretmanager.googleapis.com `
  artifactregistry.googleapis.com `
  cloudbuild.googleapis.com `
  storage.googleapis.com `
  iam.googleapis.com `
  compute.googleapis.com

$saName = "pharos-hr-run"
$saEmail = "$saName@$ProjectId.iam.gserviceaccount.com"
$ErrorActionPreference = "Continue"
$saCheck = & $gcloud iam service-accounts describe $saEmail --project=$ProjectId 2>&1
$saExists = ($LASTEXITCODE -eq 0)
$ErrorActionPreference = "Stop"
if (-not $saExists) {
  Invoke-GCloud iam service-accounts create $saName `
    --display-name="Pharos HR Cloud Run" `
    --project=$ProjectId
}

$instance = "pharos-hr-pg"
$ErrorActionPreference = "Continue"
$instCheck = & $gcloud sql instances describe $instance --project=$ProjectId 2>&1
$instExists = ($LASTEXITCODE -eq 0)
$ErrorActionPreference = "Stop"
$dbPassword = -join ((48..57 + 65..90 + 97..122 | Get-Random -Count 32 | ForEach-Object { [char]$_ }))

if (-not $instExists) {
  Write-Host "Creating Cloud SQL Postgres (this can take several minutes)…"
  # Public IP enabled but with no authorized networks — Cloud Run connects only via
  # the Cloud SQL Auth connector (Unix socket), not open internet Postgres access.
  Invoke-GCloud sql instances create $instance `
    --project=$ProjectId `
    --database-version=POSTGRES_16 `
    --edition=ENTERPRISE `
    --tier=db-f1-micro `
    --region=$Region `
    --storage-size=10GB `
    --storage-auto-increase `
    --availability-type=ZONAL `
    --root-password=$dbPassword `
    --backup `
    --backup-start-time=02:00 `
    --assign-ip
} else {
  Write-Host "Cloud SQL instance $instance already exists."
}

$ErrorActionPreference = "Continue"
& $gcloud sql databases describe pharos_hr --instance=$instance --project=$ProjectId 2>&1 | Out-Null
$dbExists = ($LASTEXITCODE -eq 0)
$ErrorActionPreference = "Stop"
if (-not $dbExists) {
  Invoke-GCloud sql databases create pharos_hr --instance=$instance --project=$ProjectId
}

$ErrorActionPreference = "Continue"
$userCheck = & $gcloud sql users list --instance=$instance --project=$ProjectId --format="value(name)" 2>&1
$ErrorActionPreference = "Stop"
if ($userCheck -notmatch "(?m)^pharos_app$") {
  $appPassword = -join ((48..57 + 65..90 + 97..122 | Get-Random -Count 32 | ForEach-Object { [char]$_ }))
  Invoke-GCloud sql users create pharos_app --instance=$instance --project=$ProjectId --password=$appPassword
} else {
  $appPassword = -join ((48..57 + 65..90 + 97..122 | Get-Random -Count 32 | ForEach-Object { [char]$_ }))
  Invoke-GCloud sql users set-password pharos_app --instance=$instance --project=$ProjectId --password=$appPassword
  Write-Host "Rotated pharos_app password."
}

$connectionName = & $gcloud sql instances describe $instance --project=$ProjectId --format="value(connectionName)"
$databaseUrl = "postgresql://pharos_app:$appPassword@localhost/pharos_hr?host=/cloudsql/$connectionName"

$jwt = -join ((48..57 + 65..90 + 97..122 | Get-Random -Count 48 | ForEach-Object { [char]$_ }))

function Set-Secret([string]$name, [string]$value) {
  $tmp = Join-Path $env:TEMP "pharos-hr-secret-$name.txt"
  try {
    [System.IO.File]::WriteAllText($tmp, $value, (New-Object System.Text.UTF8Encoding $false))
    $ErrorActionPreference = "Continue"
    & $gcloud secrets describe $name --project=$ProjectId 2>&1 | Out-Null
    $secretExists = ($LASTEXITCODE -eq 0)
    $ErrorActionPreference = "Stop"
    if (-not $secretExists) {
      & $gcloud secrets create $name --project=$ProjectId --data-file=$tmp
      if ($LASTEXITCODE -ne 0) { throw "Failed to create secret $name" }
    } else {
      & $gcloud secrets versions add $name --project=$ProjectId --data-file=$tmp
      if ($LASTEXITCODE -ne 0) { throw "Failed to add secret version $name" }
    }
  } finally {
    Remove-Item $tmp -Force -ErrorAction SilentlyContinue
  }
}

Write-Host "Writing secrets…"
Set-Secret "pharos-hr-jwt" $jwt
Set-Secret "pharos-hr-database-url" $databaseUrl

$bucket = "pharos-hr-uploads-$ProjectId"
$ErrorActionPreference = "Continue"
& $gcloud storage buckets describe "gs://$bucket" --project=$ProjectId 2>&1 | Out-Null
$bucketExists = ($LASTEXITCODE -eq 0)
$ErrorActionPreference = "Stop"
if (-not $bucketExists) {
  Invoke-GCloud storage buckets create "gs://$bucket" `
    --project=$ProjectId `
    --location=$Region `
    --uniform-bucket-level-access
}
Invoke-GCloud storage buckets update "gs://$bucket" --public-access-prevention

# IAM bindings
Invoke-GCloud projects add-iam-policy-binding $ProjectId `
  --member="serviceAccount:$saEmail" `
  --role="roles/cloudsql.client" `
  --condition=None | Out-Null

Invoke-GCloud secrets add-iam-policy-binding pharos-hr-jwt `
  --project=$ProjectId `
  --member="serviceAccount:$saEmail" `
  --role="roles/secretmanager.secretAccessor" | Out-Null

Invoke-GCloud secrets add-iam-policy-binding pharos-hr-database-url `
  --project=$ProjectId `
  --member="serviceAccount:$saEmail" `
  --role="roles/secretmanager.secretAccessor" | Out-Null

Invoke-GCloud storage buckets add-iam-policy-binding "gs://$bucket" `
  --member="serviceAccount:$saEmail" `
  --role="roles/storage.objectAdmin" | Out-Null

# Allow Cloud Build to deploy as this SA
$projectNumber = & $gcloud projects describe $ProjectId --format="value(projectNumber)"
$cbSa = "$projectNumber@cloudbuild.gserviceaccount.com"
Invoke-GCloud projects add-iam-policy-binding $ProjectId `
  --member="serviceAccount:$cbSa" `
  --role="roles/run.admin" `
  --condition=None | Out-Null
Invoke-GCloud iam service-accounts add-iam-policy-binding $saEmail `
  --project=$ProjectId `
  --member="serviceAccount:$cbSa" `
  --role="roles/iam.serviceAccountUser" | Out-Null

@"
ProjectId=$ProjectId
Region=$Region
ConnectionName=$connectionName
ServiceAccount=$saEmail
Bucket=$bucket
DatabaseUrlSecret=pharos-hr-database-url
JwtSecret=pharos-hr-jwt
AppDbUser=pharos_app
AppDbPassword=$appPassword
"@ | Set-Content -Encoding utf8 (Join-Path $PSScriptRoot "..\.gcp-deploy.env")

Write-Host ""
Write-Host "Setup complete. Wrote .gcp-deploy.env (do not commit; contains DB password for seeding)."
Write-Host "Next: .\scripts\gcp-deploy.ps1"
Write-Host ""
Write-Host "To seed once with Cloud SQL Auth Proxy on port 5433:"
Write-Host "  `$env:DATABASE_URL='postgresql://pharos_app:$appPassword@127.0.0.1:5433/pharos_hr?schema=public'"
Write-Host "  npm run db:migrate; npm run db:seed"
