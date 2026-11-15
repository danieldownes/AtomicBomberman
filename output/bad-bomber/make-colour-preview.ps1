# Art-only preview: applies web/js/gfx.js's existing green-chroma formula.
# Does not edit the generated masters or any runtime files.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$colours = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'player-colours.json') -Raw | ConvertFrom-Json
$styles = @(
    @{ name = 'Original'; file = 'bad-bomber-hover-original-v1.png' },
    @{ name = 'HD'; file = 'bad-bomber-hover-hd-v1.png' },
    @{ name = '8-bit'; file = 'bad-bomber-hover-8bit-v1.png' }
)
$preview = [System.Drawing.Bitmap]::new(1400, 650)
$graphics = [System.Drawing.Graphics]::FromImage($preview)
$graphics.Clear([System.Drawing.Color]::FromArgb(38, 40, 45))
$font = [System.Drawing.Font]::new('Arial', 12)
$titleFont = [System.Drawing.Font]::new('Arial', 17)
$graphics.DrawString('Bad Bomber hover carts - existing game recolouring', $titleFont, [System.Drawing.Brushes]::White, 16, 10)
for ($column = 0; $column -lt $colours.Count; $column++) {
    $graphics.DrawString($colours[$column].name, $font, [System.Drawing.Brushes]::White, 110 + $column * 128, 52)
}
$inspection = @()
for ($row = 0; $row -lt $styles.Count; $row++) {
    $style = $styles[$row]
    $source = [System.Drawing.Bitmap]::new((Join-Path $PSScriptRoot $style.file))
    $cell = [System.Drawing.Bitmap]::new(128, 160)
    $cellGraphics = [System.Drawing.Graphics]::FromImage($cell)
    $cellGraphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::NearestNeighbor
    $cellGraphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::Half
    # Approximate south/idle cell, solely for visual review; not atlas metadata.
    $crop = [System.Drawing.RectangleF]::new(0, $source.Height / 2, $source.Width / 4, $source.Height / 4)
    $cellGraphics.DrawImage($source, [System.Drawing.RectangleF]::new(0, 0, 128, 160), $crop, [System.Drawing.GraphicsUnit]::Pixel)
    $cellGraphics.Dispose()
    $region = [System.Drawing.Rectangle]::new(0, 0, 128, 160)
    $locked = $cell.LockBits($region, [System.Drawing.Imaging.ImageLockMode]::ReadOnly, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $basePixels = [byte[]]::new([Math]::Abs($locked.Stride) * 160)
    [System.Runtime.InteropServices.Marshal]::Copy($locked.Scan0, $basePixels, 0, $basePixels.Length)
    $cell.UnlockBits($locked)
    $tintPixels = 0
    for ($column = 0; $column -lt $colours.Count; $column++) {
        $pixels = [byte[]]$basePixels.Clone()
        $rgb = $colours[$column].rgb
        $changed = 0
        for ($i = 0; $i -lt $pixels.Length; $i += 4) {
            if ($pixels[$i + 3] -eq 0) { continue }
            $b = [int]$pixels[$i]; $g = [int]$pixels[$i + 1]; $r = [int]$pixels[$i + 2]
            if ($g -gt $r -and $g -gt $b) {
                $m = [Math]::Max($r, $b); $k = $g - $m
                # Uint8ClampedArray uses round-to-nearest, ties-to-even.
                $pixels[$i + 2] = [byte][Math]::Round([Math]::Min(255, $m + $k * $rgb[0] / 100))
                $pixels[$i + 1] = [byte][Math]::Round([Math]::Min(255, $m + $k * $rgb[1] / 100))
                $pixels[$i] = [byte][Math]::Round([Math]::Min(255, $m + $k * $rgb[2] / 100))
                $changed++
            }
        }
        $tintPixels = $changed
        $tinted = [System.Drawing.Bitmap]::new(128, 160)
        $target = $tinted.LockBits($region, [System.Drawing.Imaging.ImageLockMode]::WriteOnly, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
        [System.Runtime.InteropServices.Marshal]::Copy($pixels, 0, $target.Scan0, $pixels.Length)
        $tinted.UnlockBits($target)
        $graphics.DrawImageUnscaled($tinted, 110 + $column * 128, 82 + $row * 180)
        $tinted.Dispose()
    }
    $graphics.DrawString($style.name, $font, [System.Drawing.Brushes]::White, 12, 145 + $row * 180)
    $inspection += [pscustomobject]@{ file = $style.file; width = $source.Width; height = $source.Height; sampleTintablePixels = $tintPixels; playerColours = $colours.Count; status = 'draft; frame registration and edge cleanup pending' }
    $cell.Dispose(); $source.Dispose()
}
$graphics.DrawString('South idle samples; neutral cart and violet pods stay fixed. Source art remains unmodified.', $font, [System.Drawing.Brushes]::LightGray, 16, 623)
$preview.Save((Join-Path $PSScriptRoot 'hover-player-colours.png'), [System.Drawing.Imaging.ImageFormat]::Png)
$inspection | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $PSScriptRoot 'hover-inspection.json') -Encoding utf8
$graphics.Dispose(); $preview.Dispose(); $font.Dispose(); $titleFont.Dispose()
$inspection | ConvertTo-Json
