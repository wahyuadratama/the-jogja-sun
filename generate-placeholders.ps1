# generate-placeholders.ps1
# Buat placeholder images sebagai SVG yang di-rename ke .jpg (Next.js Image butuh file nyata)

$heroSvg = @'
<svg width="1200" height="525" xmlns="http://www.w3.org/2000/svg">
  <rect width="1200" height="525" fill="#c8b89a"/>
  <rect x="0" y="350" width="1200" height="175" fill="#a08060"/>
  <circle cx="600" cy="200" r="80" fill="#f2a83b" opacity="0.6"/>
  <text x="600" y="280" font-family="serif" font-size="32" fill="#472b12" text-anchor="middle">Malioboro — Foto Placeholder</text>
  <text x="600" y="320" font-family="serif" font-size="18" fill="#73695e" text-anchor="middle">Ganti dengan foto asli</text>
</svg>
'@

$cardSvg = @'
<svg width="800" height="450" xmlns="http://www.w3.org/2000/svg">
  <rect width="800" height="450" fill="#d4c4b0"/>
  <circle cx="400" cy="180" r="60" fill="#f2a83b" opacity="0.5"/>
  <text x="400" y="260" font-family="serif" font-size="24" fill="#472b12" text-anchor="middle">Foto Placeholder</text>
</svg>
'@

$heroSvg | Out-File -FilePath "D:\Projects\the-jogja-sun\apps\web\public\images\placeholder-hero.svg" -Encoding UTF8
$cardSvg | Out-File -FilePath "D:\Projects\the-jogja-sun\apps\web\public\images\placeholder-card.svg" -Encoding UTF8

Write-Host "SVG placeholders created."
