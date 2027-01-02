# Starts LiteRT-LM (MedGemma 2 E4B) on port 9379 with GPU + non-thinking speed config and launches Rosetta Rx.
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

$litertProc = $null
if (-not $portOpen) {
  $serveArgs = @("serve", "--host", "127.0.0.1", "--port", "9379")
  if (Test-Path $litertConfig) {
    $serveArgs += @("--config", $litertConfig)
    Write-Host "Starting LiteRT-LM server on 127.0.0.1:9379 with fast GPU/non-thinking config..."
  } else {
    Write-Host "Starting LiteRT-LM server on 127.0.0.1:9379..."
  }
  $litertProc = Start-Process -FilePath $litertExe -ArgumentList $serveArgs -PassThru -NoNewWindow
  Start-Sleep -Seconds 2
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
