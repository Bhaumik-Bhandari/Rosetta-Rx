# Starts LiteRT-LM (MedGemma 2 E4B) on port 9379 with stable CPU + non-thinking config and launches Rosetta Rx.
$ErrorActionPreference = "Stop"

$repoRoot = Split-Path -Parent $PSScriptRoot
$litertExe = Join-Path $repoRoot "ai-service\.venv\Scripts\litert-lm.exe"
$litertConfig = Join-Path $repoRoot "scripts\litert-medgemma-config.json"

if (-not (Test-Path $litertExe)) {
  Write-Error "litert-lm.exe not found in ai-service\.venv\Scripts. Run: .\ai-service\.venv\Scripts\python.exe -m pip install --upgrade litert-lm"
  exit 1
}

$env:ROSETTA_OCR_ENGINE = "medgemma2"
$env:MEDGEMMA_HOST = "127.0.0.1"
$env:MEDGEMMA_PORT = "9379"
$env:MEDGEMMA_MODEL = "medgemma-2-e4b"
$env:ROSETTA_OCR_FALLBACK = "0"
$env:AI_PROXY_TIMEOUT_MS = "180000"

# Check if an older non-MedGemma ai-service is already occupying port 8000.
try {
  $health = Invoke-RestMethod -Uri "http://127.0.0.1:8000/health" -TimeoutSec 2
  if ($health.models.ocr -ne "medgemma2") {
    Write-Warning "Port 8000 is already running ai-service with ocr='$($health.models.ocr)' instead of 'medgemma2'."
    Write-Warning "Stop the older terminal running ai-service (or free port 8000) and re-run 'npm run dev:medgemma'."
    exit 1
  }
} catch {
  # Port 8000 is not yet running; dev-full will start it with ROSETTA_OCR_ENGINE=medgemma2.
}

$portOpen = $false
try {
  $tcp = New-Object System.Net.Sockets.TcpClient
  $tcp.Connect("127.0.0.1", 9379)
  $tcp.Close()
  $portOpen = $true
} catch {
  $portOpen = $false
}

$watchdogJob = $null
if (-not $portOpen) {
  Write-Host "Starting LiteRT-LM server on 127.0.0.1:9379 (stable 8-thread CPU + non-thinking config, auto-restart enabled)..."
  $watchdogJob = Start-Job -ScriptBlock {
    param($exe, $cfg)
    $argsList = @("serve", "--host", "127.0.0.1", "--port", "9379")
    if (Test-Path $cfg) {
      $argsList += @("--config", $cfg)
    }
    while ($true) {
      $p = Start-Process -FilePath $exe -ArgumentList $argsList -PassThru -NoNewWindow
      $p.WaitForExit()
      Start-Sleep -Seconds 1
    }
  } -ArgumentList $litertExe, $litertConfig
  Start-Sleep -Seconds 2
} else {
  Write-Host "Reusing running LiteRT-LM server on 127.0.0.1:9379."
}

try {
  Push-Location $repoRoot
  npm run dev:full
} finally {
  Pop-Location
  if ($watchdogJob) {
    Stop-Job -Job $watchdogJob -ErrorAction SilentlyContinue
    Remove-Job -Job $watchdogJob -Force -ErrorAction SilentlyContinue
    Get-Process -Name "litert-lm" -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
  }
}
