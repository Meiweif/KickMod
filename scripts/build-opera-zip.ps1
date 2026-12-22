# Build the Opera Add-ons package: KickMod-Opera-v<version>.zip in the project root.
# Opera checks the raw length of "short_name" without expanding __MSG_...__ placeholders, so the
# manifest is adjusted in memory. All other files are packed directly from source.
param([string]$OutputDirectory)
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$version = (Get-Content -Raw -LiteralPath (Join-Path $root "manifest.json") | ConvertFrom-Json).version
if (!$OutputDirectory) { $OutputDirectory = $root }
$out = Join-Path $OutputDirectory "KickMod-Opera-v$version.zip"

# the same files as the store ZIP: the extension's own folders only (no website/, scripts/, docs/)
$folders = "_locales", "background", "content", "icons", "lib", "pages", "popup"
$include = @("manifest.json") + @(
  $folders | ForEach-Object { Get-ChildItem -LiteralPath (Join-Path $root $_) -Recurse -File } |
    ForEach-Object { $_.FullName.Substring($root.Length + 1).Replace("\", "/") }
)

$py = @"
import os, re, sys, zipfile

root, out = sys.argv[1:3]
files = sys.argv[3:]
with open(os.path.join(root, 'manifest.json'), encoding='utf8', newline='') as f:
    text = f.read()
text, n = re.subn(r'("short_name"\s*:\s*)"__MSG_extShortName__"', r'\1"KickMod"', text)
if n != 1:
    raise SystemExit('short_name placeholder not found in manifest.json: update this script')

with zipfile.ZipFile(out, 'x', zipfile.ZIP_DEFLATED) as zf:
    for rel in files:
        if rel == 'manifest.json':
            zf.writestr(rel, text)
        else:
            zf.write(os.path.join(root, *rel.split('/')), rel)
print(f'Created: {out}')
print(f'Files: {len(files)}')
"@

$py | python - $root $out @include
if ($LASTEXITCODE -ne 0) { throw "Opera ZIP build failed" }

$hash = (Get-FileHash -LiteralPath $out -Algorithm SHA256).Hash.ToLower()
Write-Host "Version:   $version"
Write-Host "Size:      $((Get-Item -LiteralPath $out).Length) bytes"
Write-Host "SHA-256:   $hash"
