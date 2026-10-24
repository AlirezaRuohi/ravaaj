$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot

if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
  throw 'Docker CLI is missing. Install and start Docker Desktop.'
}

if (-not (Test-Path '.env.rawag.docker')) {
  Copy-Item '.env.rawag.docker.example' '.env.rawag.docker'
  $random = [System.Security.Cryptography.RandomNumberGenerator]::Create()
  try {
    foreach ($key in @('RAWAG_LOCAL_DB_PASSWORD', 'RAWAG_LOCAL_REDIS_PASSWORD', 'RAWAG_LOCAL_SESSION_SECRET', 'RAWAG_LOCAL_CRON_SECRET', 'RAWAG_LOCAL_HEALTHCHECK_SECRET')) {
      $bytes = New-Object byte[] 32
      $random.GetBytes($bytes)
      $value = -join ($bytes | ForEach-Object { $_.ToString('x2') })
      $contents = Get-Content '.env.rawag.docker'
      $contents -replace "^$key=.*$", "$key=$value" | Set-Content '.env.rawag.docker' -Encoding utf8
    }
  } finally {
    $random.Dispose()
  }
  Write-Host 'Generated an isolated local Docker environment file.'
}

& docker compose --env-file .env.rawag.docker -f compose.rawag.local.yml up -d --build
if ($LASTEXITCODE -ne 0) { throw "Docker Compose returned exit code $LASTEXITCODE. Inspect logs for the failing service." }
Write-Host 'Rawag Docker stack launched. Open http://localhost:3005 after the app reports healthy.'
& docker compose --env-file .env.rawag.docker -f compose.rawag.local.yml ps
