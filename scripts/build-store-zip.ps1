# Build the shared Chrome and Edge ZIP with forward slashes and extension files only.
# Never included: website/, scripts/, docs/, *.md and other dev files.
param([string]$OutputDirectory)
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$version = (Get-Content -Raw -LiteralPath (Join-Path $root "manifest.json") | ConvertFrom-Json).version
if (!$OutputDirectory) { $OutputDirectory = $root }
$out = Join-Path $OutputDirectory "KickMod-v$version.zip"

# every file in the extension's own folders, so a new one is never left out
$folders = "_locales", "background", "content", "icons", "lib", "pages", "popup"
$include = @("manifest.json") + @(
  $folders | ForEach-Object { Get-ChildItem -LiteralPath (Join-Path $root $_) -Recurse -File } |
    ForEach-Object { $_.FullName.Substring($root.Length + 1).Replace("\", "/") }
)

$py = @"
import zipfile, os, sys
root = sys.argv[1]
out = sys.argv[2]
files = sys.argv[3:]
with zipfile.ZipFile(out, 'x', zipfile.ZIP_DEFLATED) as zf:
    for rel in files:
        path = os.path.join(root, *rel.split('/'))
        if not os.path.isfile(path):
            raise FileNotFoundError(rel)
        zf.write(path, rel)
print(f'Created: {out}')
print(f'Files: {len(files)}')
"@

$py | python - $root $out @include
if ($LASTEXITCODE -ne 0) { throw "ZIP build failed" }

# report: checksum, size and a few sanity checks of what was packed
$hash = (Get-FileHash -LiteralPath $out -Algorithm SHA256).Hash.ToLower()
$size = (Get-Item -LiteralPath $out).Length
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip = [System.IO.Compression.ZipFile]::OpenRead($out)
try {
  $names = $zip.Entries | ForEach-Object { $_.FullName }
} finally { $zip.Dispose() }
$bad = $names | Where-Object { $_ -match '^(website|scripts|docs)/' -or $_ -match '\.(md|ps1|py)$' -or $_.Contains('\') }
$localeCount = ($names | Where-Object { $_ -match '^_locales/[^/]+/messages\.json$' }).Count
Write-Host "Version:   $version"
Write-Host "Size:      $size bytes"
Write-Host "Entries:   $($names.Count)  (manifest at root: $($names -contains 'manifest.json'), locales: $localeCount)"
Write-Host "Dev files: $(if ($bad) { 'FOUND -> ' + ($bad -join ', ') } else { 'none' })"
Write-Host "SHA-256:   $hash"
if ($bad) { throw "dev files found in the ZIP" }
