param([string]$OutputDirectory = (Join-Path $PSScriptRoot '..\evaluation\samples'))

# Render fictional lines in a script font for a reproducible simulation.
# These images are not examples of real handwriting.
Add-Type -AssemblyName System.Drawing
$sampleRoot = [System.IO.Path]::GetFullPath($OutputDirectory)
[System.IO.Directory]::CreateDirectory($sampleRoot) | Out-Null
$rows = Import-Csv (Join-Path $PSScriptRoot '..\..\data\drugs.source.csv')
$fontPath = Join-Path $env:WINDIR 'Fonts\segoesc.ttf'
if (-not (Test-Path -LiteralPath $fontPath)) { throw 'Segoe Script is required to render these samples.' }
$fonts = New-Object System.Drawing.Text.PrivateFontCollection
$fonts.AddFontFile($fontPath)
$labels = @()
$frequencies = @('OD', 'BD', 'TDS')
try {
  for ($variant = 0; $variant -lt 3; $variant++) {
    foreach ($row in $rows) {
      $index = $labels.Count + 1
      $frequency = $frequencies[$variant]
      $strength = [double]$row.strength1Mg
      $brand = $row.brand -replace ("\s+" + [regex]::Escape([string]$strength) + '$'), ''
      $text = "Tab $brand $strength mg $frequency"
      $filename = 'sample-{0:D2}.png' -f $index
      $bitmap = New-Object System.Drawing.Bitmap 1300, 220
      $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
      $font = New-Object System.Drawing.Font ($fonts.Families[0], (30 + $variant * 3), [System.Drawing.FontStyle]::Regular, [System.Drawing.GraphicsUnit]::Pixel)
      try {
        $graphics.Clear([System.Drawing.Color]::White)
        $graphics.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit
        $graphics.TranslateTransform(35, (48 + $variant * 5))
        $graphics.RotateTransform((@(-1.5, 0.5, 2.0))[$variant])
        $graphics.DrawString($text, $font, [System.Drawing.Brushes]::Navy, 0, 0)
        $bitmap.Save((Join-Path $sampleRoot $filename), [System.Drawing.Imaging.ImageFormat]::Png)
      } finally { $font.Dispose(); $graphics.Dispose(); $bitmap.Dispose() }
      $labels += @{ file = $filename; text = $text; drugId = $row.drugId; strengthMg = $strength; frequency = $frequency }
    }
  }
  $json = ConvertTo-Json -InputObject $labels -Depth 5
  [System.IO.File]::WriteAllText((Join-Path $sampleRoot 'labels.json'), $json, (New-Object System.Text.UTF8Encoding $false))
} finally { $fonts.Dispose() }
