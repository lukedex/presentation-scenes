# Pack a deck into one offline file, for Windows laptops without Python. Same job as build.py.
# Run:  powershell -ExecutionPolicy Bypass -File "<skill folder>\build.ps1" <source.html> <output.html>
# (If scripts are blocked entirely, open the unbuilt source instead: see SKILL.md.)
# Add -Lite for the lighter backup copy: NAME.ext is packed as NAME-lite.ext where that file exists.
param([Parameter(Mandatory)][string]$Source, [Parameter(Mandatory)][string]$Output, [switch]$Lite)
$ErrorActionPreference = 'Stop'
$here = $PSScriptRoot
$src = (Resolve-Path $Source).Path
$srcDir = Split-Path $src
$outFull = if ([IO.Path]::IsPathRooted($Output)) { [IO.Path]::GetFullPath($Output) } else { [IO.Path]::GetFullPath((Join-Path (Get-Location).Path $Output)) }
if ($outFull -eq $src) { throw 'The output must be a different file from the source.' }
$html = [IO.File]::ReadAllText($src)

# 1. Inline <script src="NAME"></script> from next to the source, this folder, or vendor/
$html = [regex]::Replace($html, '<script\b[^>]*?\bsrc\s*=\s*["'']([^"'']+)["''][^>]*>\s*</script>', {
  param($m)
  $name = $m.Groups[1].Value
  if ($name -match '://') { return $m.Value }
  $p = @((Join-Path $srcDir $name), (Join-Path $here $name), (Join-Path $here "vendor\$name")) | Where-Object { Test-Path $_ -PathType Leaf } | Select-Object -First 1
  if (-not $p) { throw "Cannot find $name" }
  $body = [IO.File]::ReadAllText($p).Replace('</script', '<\/script')
  "<script>/* $name */`n$body`n</script>"
}, 'IgnoreCase')

# 2. '@inline:PATH' strings become data: URLs (logos, fonts, small videos)
$types = @{ '.svg'='image/svg+xml'; '.png'='image/png'; '.jpg'='image/jpeg'; '.jpeg'='image/jpeg'; '.webp'='image/webp'; '.gif'='image/gif';
            '.woff2'='font/woff2'; '.woff'='font/woff'; '.ttf'='font/ttf'; '.otf'='font/otf'; '.mp4'='video/mp4'; '.webm'='video/webm'; '.glb'='model/gltf-binary' }
$count = 0
$html = [regex]::Replace($html, '(["''])@inline:([^"'']+)\1', {
  param($m)
  $p = [IO.Path]::GetFullPath((Join-Path $srcDir $m.Groups[2].Value))
  $litePath = [IO.Path]::Combine([IO.Path]::GetDirectoryName($p), [IO.Path]::GetFileNameWithoutExtension($p) + '-lite' + [IO.Path]::GetExtension($p))
  if ($Lite -and (Test-Path $litePath -PathType Leaf)) { $p = $litePath }
  if (-not (Test-Path $p -PathType Leaf)) { Write-Warning "@inline file not found, left as a path: $p"; return $m.Value }
  $kind = $types[[IO.Path]::GetExtension($p).ToLower()]; if (-not $kind) { $kind = 'application/octet-stream' }
  $script:count++
  $m.Groups[1].Value + "data:$kind;base64," + [Convert]::ToBase64String([IO.File]::ReadAllBytes($p)) + $m.Groups[1].Value
})

New-Item -ItemType Directory -Force (Split-Path $outFull) | Out-Null
[IO.File]::WriteAllText($outFull, $html, (New-Object Text.UTF8Encoding $false))
"Built $outFull ($([int]((Get-Item $outFull).Length / 1KB)) KB, $count file(s) packed in). Opens offline by double-click."
