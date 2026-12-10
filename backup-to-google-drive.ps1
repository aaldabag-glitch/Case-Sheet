<#
.SYNOPSIS
  Safe, fast mirror backup of Emtihanati (Case-Sheet-main) + Play Store Keystore to Google Drive (My Drive).
  Excludes heavy/regenerable cache folders (.netlify, node_modules, android/app/build, android/.gradle)
  so syncing to Google Drive is fast (~25 MB) and never causes .git corruption or sync hangs.
#>
param(
  [string]$DriveTarget = ""
)

$Source = Split-Path -Parent $MyInvocation.MyCommand.Path

# Auto-detect Google Drive for Desktop My Drive path if not specified
if (-not $DriveTarget) {
  $candidates = @(
    "G:\My Drive\Emtihanati-Case-Sheet-Sync",
    "G:\ملفاتي\Emtihanati-Case-Sheet-Sync",
    "H:\My Drive\Emtihanati-Case-Sheet-Sync",
    "$env:USERPROFILE\Google Drive\Emtihanati-Case-Sheet-Sync"
  )
  foreach ($c in $candidates) {
    $parent = Split-Path -Parent $c
    if (Test-Path $parent) {
      $DriveTarget = $c
      break
    }
  }
}

if (-not $DriveTarget) {
  Write-Host "❌ Google Drive Desktop is not mounted yet!" -ForegroundColor Red
  Write-Host "👉 Step 1: Open 'Google Drive' from Start Menu (or run C:\Program Files\Google\Drive File Stream\launch.bat)" -ForegroundColor Yellow
  Write-Host "👉 Step 2: Sign in with aaldabag@gmail.com so drive G:\ appears." -ForegroundColor Yellow
  Write-Host "👉 Step 3: Re-run this script: .\backup-to-google-drive.ps1" -ForegroundColor Green
  exit 1
}

New-Item -ItemType Directory -Force -Path $DriveTarget | Out-Null
Write-Host "🔄 Syncing clean project + Play Store Keystore to: $DriveTarget" -ForegroundColor Cyan

# Mirror project excluding heavy/temp caches that break Google Drive sync
robocopy $Source $DriveTarget /MIR /R:2 /W:2 /NP /NDL /NJH `
  /XD "node_modules" ".netlify" ".git" ".gradle" "build"

# Robocopy exit codes 0-7 indicate success
if ($LASTEXITCODE -le 7) {
  Write-Host "✅ Sync completed cleanly! Google Drive is now uploading changes to My Drive (aaldabag@gmail.com)." -ForegroundColor Green
  exit 0
} else {
  Write-Host "⚠️ Robocopy returned exit code $LASTEXITCODE" -ForegroundColor Yellow
  exit $LASTEXITCODE
}
