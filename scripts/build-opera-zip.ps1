# Build the Opera Add-ons package: KickMod-Opera-v<version>.zip in the project root.
# Opera checks the raw length of "short_name" without expanding __MSG_...__ placeholders, so the
# temporary copy of manifest.json gets the literal name. The project's own manifest.json (Chrome /
# Edge) is never touched: files are copied to a temporary folder, patched, zipped, and the folder is deleted.
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$version = (Get-Content -Raw -LiteralPath (Join-Path $root "manifest.json") | ConvertFrom-Json).version
$out = Join-Path $root "KickMod-Opera-v$version.zip"
$build = Join-Path $root ".build-opera"

# the same files as the store ZIP: the extension's own folders only (no website/, scripts/, docs/)
$folders = "_locales", "background", "content", "icons", "lib", "pages", "popup"
$include = @("manifest.json") + @(
  $folders | ForEach-Object { Get-ChildItem -LiteralPath (Join-Path $root $_) -Recurse -File } |
    ForEach-Object { $_.FullName.Substring($root.Length + 1).Replace("\", "/") }
)

if (Test-Path -LiteralPath $build) { Remove-Item -LiteralPath $build -Recurse -Force }
New-Item -ItemType Directory -Path $build | Out-Null

$py = @"
import os, re, shutil, sys, zipfile

root, build, out = sys.argv[1], sys.argv[2], sys.argv[3]
files = sys.argv[4:]

for rel in files:
    src = os.path.join(root, *rel.split('/'))
    if not os.path.isfile(src):
        raise FileNotFoundError(rel)
    dst = os.path.join(build, *rel.split('/'))
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    shutil.copyfile(src, dst)

# literal short_name in the temporary manifest (text edit: everything else stays byte for byte)
path = os.path.join(build, 'manifest.json')
with open(path, encoding='utf8', newline='') as f:
    text = f.read()
text, n = re.subn(r'("short_name"\s*:\s*)"__MSG_extShortName__"', r'\1"KickMod"', text)
if n != 1:
    raise SystemExit('short_name placeholder not found in manifest.json: update this script')
with open(path, 'w', encoding='utf8', newline='') as f:
    f.write(text)

if os.path.exists(out):
    os.remove(out)
count = 0
with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as zf:
    for rel in files:
        zf.write(os.path.join(build, *rel.split('/')), rel)
        count += 1
print(f'Created: {out}')
print(f'Files: {count}')
"@

try {
  $py | python - $root $build $out @include
  if ($LASTEXITCODE -ne 0) { throw "Opera ZIP build failed" }
}
finally {
  if (Test-Path -LiteralPath $build) { Remove-Item -LiteralPath $build -Recurse -Force }
}

$hash = (Get-FileHash -LiteralPath $out -Algorithm SHA256).Hash.ToLower()
Write-Host "Version:   $version"
Write-Host "Size:      $((Get-Item -LiteralPath $out).Length) bytes"
Write-Host "Temp dir:  removed"
Write-Host "SHA-256:   $hash"
