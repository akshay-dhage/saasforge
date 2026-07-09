$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $MyInvocation.MyCommand.Path

$apiCmd  = "npm run dev --workspace=apps/api"
$webCmd  = "npm run dev --workspace=apps/web"

Write-Host "Starting API ($apiCmd) on port 3001..." -ForegroundColor Cyan
$apiProc = Start-Process -FilePath "cmd.exe" -ArgumentList "/c $apiCmd" -WorkingDirectory $root -PassThru -WindowStyle Hidden

Write-Host "Starting Web ($webCmd) on port 3000..." -ForegroundColor Cyan
$webProc = Start-Process -FilePath "cmd.exe" -ArgumentList "/c $webCmd" -WorkingDirectory $root -PassThru -WindowStyle Hidden

Write-Host "Both processes started. Streaming logs..." -ForegroundColor Green

# Basic log tailing: poll process status and write heartbeat.
while ($true) {
  $apiAlive = -not $apiProc.HasExited
  $webAlive = -not $webProc.HasExited

  $ts = (Get-Date).ToString('HH:mm:ss')
  if (-not $apiAlive) { Write-Host "[$ts] API process exited." -ForegroundColor Red; break }
  if (-not $webAlive) { Write-Host "[$ts] Web process exited." -ForegroundColor Red; break }

  Write-Host "[$ts] API running | Web running" -ForegroundColor DarkGray
  Start-Sleep -Seconds 10
}

# If one exits, stop the other
try { if (-not $apiProc.HasExited) { Stop-Process -Id $apiProc.Id -Force } } catch {}
try { if (-not $webProc.HasExited) { Stop-Process -Id $webProc.Id -Force } } catch {}

