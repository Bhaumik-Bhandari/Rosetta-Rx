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

function Test-Port9379 {
  try {
    $uri = "http://$($env:MEDGEMMA_HOST):$($env:MEDGEMMA_PORT)/v1/models"
    $null = Invoke-RestMethod -Uri $uri -TimeoutSec 1
    return $true
  } catch {
    return $false
  }
}

$litertProc = $null
if (-not (Test-Port9379)) {
  $serveArgs = @("serve", "--host", "127.0.0.1", "--port", "9379")
  if (Test-Path $litertConfig) {
    $serveArgs += @("--config", $litertConfig)
  }
  Write-Host "Starting LiteRT-LM server on 127.0.0.1:9379 (CPU + non-thinking config)..."
  $litertProc = Start-Process -FilePath $litertExe -ArgumentList $serveArgs -PassThru -NoNewWindow
  $ready = $false
  for ($i = 0; $i -lt 10; $i++) {
    if ($litertProc.HasExited) {
      Write-Error "litert-lm serve exited immediately with code $($litertProc.ExitCode)."
      exit 1
    }
    if (Test-Port9379) {
      $ready = $true
      break
    }
    Start-Sleep -Milliseconds 500
  }
  if ($ready) {
    Write-Host "LiteRT-LM server is listening on 127.0.0.1:9379."
  } else {
    Write-Warning "LiteRT-LM server has not opened port 9379 yet; continuing startup..."
  }
} else {
  Write-Host "Reusing running LiteRT-LM server on 127.0.0.1:9379."
}

try {
  Push-Location $repoRoot
  npm run dev:full
} finally {
  Pop-Location
  if ($litertProc -and -not $litertProc.HasExited) {
    Stop-Process -Id $litertProc.Id -Force -ErrorAction SilentlyContinue
  }
}
