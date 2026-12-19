Add-Type -AssemblyName System.Drawing

$outDir = Join-Path (Get-Location) "public\demo-strips"
New-Item -ItemType Directory -Force -Path $outDir | Out-Null

function Draw-StripLabel {
  param (
    [string]$FileName,
    [string]$AccentHex,
    [string]$ProductName,
    [string]$Subtitle,
    [string]$Manufacturer,
    [string]$BatchNo,
    [string]$MfgDate,
    [string]$ExpDate,
    [string]$Price,
    [string]$PackLabel = "10 Tablets"
  )

  $w = 960
  $h = 560
  $bmp = New-Object System.Drawing.Bitmap($w, $h)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit

  # Background metallic-like light foil
  $bgBrush = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
    (New-Object System.Drawing.Point(0, 0)),
    (New-Object System.Drawing.Point($w, $h)),
    [System.Drawing.Color]::FromArgb(245, 248, 252),
    [System.Drawing.Color]::FromArgb(228, 235, 244)
  )
  $g.FillRectangle($bgBrush, 0, 0, $w, $h)

  # Subtle blister dots on left/right edges
  $dotBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(30, 120, 140, 165))
  for ($y = 28; $y -lt $h; $y += 28) {
    $g.FillEllipse($dotBrush, 16, $y, 6, 6)
    $g.FillEllipse($dotBrush, $w - 22, $y, 6, 6)
  }

  # Main white printed card panel
  $cardRect = New-Object System.Drawing.Rectangle(44, 36, ($w - 88), ($h - 72))
  $cardBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::White)
  $cardPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(180, 195, 212), 2)
  $g.FillRectangle($cardBrush, $cardRect)
  $g.DrawRectangle($cardPen, $cardRect)

  # Top color accent bar
  $accentColor = [System.Drawing.ColorTranslator]::FromHtml($AccentHex)
  $accentBrush = New-Object System.Drawing.SolidBrush($accentColor)
  $g.FillRectangle($accentBrush, 44, 36, $w - 88, 18)

  # Subtle Demo strip watermark pill (top right, clear of OCR block)
  $pillBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(251, 241, 227))
  $pillPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(225, 185, 130), 1.5)
  $g.FillRectangle($pillBrush, 680, 74, 210, 32)
  $g.DrawRectangle($pillPen, 680, 74, 210, 32)
  $fontBadge = New-Object System.Drawing.Font("Arial", 12, [System.Drawing.FontStyle]::Bold)
  $badgeBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(146, 64, 14))
  $g.DrawString("DEMO / SAMPLE STRIP", $fontBadge, $badgeBrush, 694, 81)

  # Fonts
  $fontRx = New-Object System.Drawing.Font("Arial", 16, [System.Drawing.FontStyle]::Bold)
  $fontTitle = New-Object System.Drawing.Font("Arial", 28, [System.Drawing.FontStyle]::Bold)
  $fontSub = New-Object System.Drawing.Font("Arial", 17, [System.Drawing.FontStyle]::Regular)
  $fontMfg = New-Object System.Drawing.Font("Arial", 18, [System.Drawing.FontStyle]::Bold)
  $fontFieldLabel = New-Object System.Drawing.Font("Arial", 21, [System.Drawing.FontStyle]::Bold)
  $fontFieldVal = New-Object System.Drawing.Font("Consolas", 28, [System.Drawing.FontStyle]::Bold)
  $fontSmall = New-Object System.Drawing.Font("Arial", 14, [System.Drawing.FontStyle]::Regular)

  $darkBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(15, 34, 56))
  $mutedBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(64, 82, 102))

  # Header content
  $g.DrawString("Rx  IP  $PackLabel", $fontRx, $accentBrush, 78, 76)
  $g.DrawString($ProductName, $fontTitle, $darkBrush, 78, 118)
  $g.DrawString($Subtitle, $fontSub, $mutedBrush, 78, 168)

  # Divider line
  $divPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(205, 215, 228), 2)
  $g.DrawLine($divPen, 78, 214, $w - 78, 214)

  # Manufacturer line
  $g.DrawString("Mfg. by: $Manufacturer", $fontMfg, $darkBrush, 78, 232)

  # High-contrast OCR target box (very clean for Tesseract!)
  $ocrRect = New-Object System.Drawing.Rectangle(78, 286, ($w - 156), 178)
  $ocrBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(250, 252, 255))
  $ocrPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(140, 160, 185), 2)
  $g.FillRectangle($ocrBrush, $ocrRect)
  $g.DrawRectangle($ocrPen, $ocrRect)

  $blackBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(10, 14, 22))
  $g.DrawString("B.No.   $BatchNo", $fontFieldVal, $blackBrush, 110, 312)
  $g.DrawString("Mfg.    $MfgDate", $fontFieldVal, $blackBrush, 110, 362)
  $g.DrawString("Exp.    $ExpDate", $fontFieldVal, $blackBrush, 110, 410)

  # Right side price info
  $g.DrawString("MRP Rs. $Price", $fontFieldLabel, $mutedBrush, 610, 366)
  $g.DrawString("(Incl. of all taxes)", $fontSmall, $mutedBrush, 610, 404)

  # Bottom strip note
  $g.DrawString("Fictional sample label for BatchGuard hackathon demo. Not a real medicine strip.", $fontSmall, $mutedBrush, 78, 480)

  $outPath = Join-Path $outDir $FileName
  $bmp.Save($outPath, [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose()
  $bmp.Dispose()
  Write-Output "Generated $outPath"
}

Draw-StripLabel `
  -FileName "pcm24117.png" `
  -AccentHex "#1D5FE0" `
  -ProductName "Paracetamol Tablets IP 500 mg" `
  -Subtitle "Each uncoated tablet contains Paracetamol IP 500 mg" `
  -Manufacturer "Apexa Healthcare Pvt. Ltd." `
  -BatchNo "PCM24117" `
  -MfgDate "04/2024" `
  -ExpDate "03/2027" `
  -Price "28.50"

Draw-StripLabel `
  -FileName "amx25009.png" `
  -AccentHex "#0B7F85" `
  -ProductName "Amoxicillin Capsules IP 500 mg" `
  -Subtitle "Each hard gelatin capsule contains Amoxicillin IP 500 mg" `
  -Manufacturer "Vervain BioLabs Ltd." `
  -BatchNo "AMX25009" `
  -MfgDate "01/2025" `
  -ExpDate "12/2027" `
  -Price "112.00" `
  -PackLabel "10 Capsules"

Draw-StripLabel `
  -FileName "met24088.png" `
  -AccentHex "#7C6FF0" `
  -ProductName "Metformin Hydrochloride Tablets IP 500 mg" `
  -Subtitle "Each film-coated tablet contains Metformin HCl IP 500 mg" `
  -Manufacturer "Novacure Formulations Pvt. Ltd." `
  -BatchNo "MET24088" `
  -MfgDate "08/2024" `
  -ExpDate "07/2027" `
  -Price "46.00"

# Also generate PWA icons pwa-192.png and pwa-512.png
function Draw-AppIcon {
  param ([int]$Size, [string]$OutFile)
  $bmp = New-Object System.Drawing.Bitmap($Size, $Size)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $bg = New-Object System.Drawing.SolidBrush([System.Drawing.ColorTranslator]::FromHtml("#0A1B33"))
  $g.FillRectangle($bg, 0, 0, $Size, $Size)
  $s = $Size / 64.0
  $points = @(
    (New-Object System.Drawing.PointF((32 * $s), (8 * $s))),
    (New-Object System.Drawing.PointF((12 * $s), (16 * $s))),
    (New-Object System.Drawing.PointF((12 * $s), (31 * $s))),
    (New-Object System.Drawing.PointF((20 * $s), (46 * $s))),
    (New-Object System.Drawing.PointF((32 * $s), (57 * $s))),
    (New-Object System.Drawing.PointF((44 * $s), (46 * $s))),
    (New-Object System.Drawing.PointF((52 * $s), (31 * $s))),
    (New-Object System.Drawing.PointF((52 * $s), (16 * $s)))
  )
  $shieldBrush = New-Object System.Drawing.SolidBrush([System.Drawing.ColorTranslator]::FromHtml("#12315C"))
  $shieldPen = New-Object System.Drawing.Pen([System.Drawing.ColorTranslator]::FromHtml("#22D3EE"), (2.6 * $s))
  $g.FillPolygon($shieldBrush, $points)
  $g.DrawPolygon($shieldPen, $points)

  $g.TranslateTransform((32 * $s), (32 * $s))
  $g.RotateTransform(-38)
  $capBrush1 = New-Object System.Drawing.SolidBrush([System.Drawing.ColorTranslator]::FromHtml("#1D5FE0"))
  $capBrush2 = New-Object System.Drawing.SolidBrush([System.Drawing.ColorTranslator]::FromHtml("#22D3EE"))
  $g.FillRectangle($capBrush1, (-7 * $s), (-12 * $s), (14 * $s), (12 * $s))
  $g.FillRectangle($capBrush2, (-7 * $s), 0, (14 * $s), (12 * $s))
  $g.FillEllipse($capBrush1, (-7 * $s), (-19 * $s), (14 * $s), (14 * $s))
  $g.FillEllipse($capBrush2, (-7 * $s), (5 * $s), (14 * $s), (14 * $s))
  $g.ResetTransform()

  $bmp.Save($OutFile, [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose()
  $bmp.Dispose()
  Write-Output "Generated $OutFile"
}

Draw-AppIcon -Size 192 -OutFile (Join-Path (Get-Location) "public\pwa-192.png")
Draw-AppIcon -Size 512 -OutFile (Join-Path (Get-Location) "public\pwa-512.png")
