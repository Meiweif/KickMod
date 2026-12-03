# Build the Firefox Add-ons (AMO) package: KickMod-Firefox-v<version>.zip in the project root.
# Same files as the other store ZIPs; the ZIP's manifest.json (a temporary copy, the project's own is
# never touched) gets Firefox's background.scripts, browser_specific_settings.gecko and no minimum_chrome_version.
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$version = (Get-Content -Raw -LiteralPath (Join-Path $root "manifest.json") | ConvertFrom-Json).version
$out = Join-Path $root "KickMod-Firefox-v$version.zip"

$folders = "_locales", "background", "content", "icons", "lib", "pages", "popup"
$include = @("manifest.json") + @(
  $folders | ForEach-Object { Get-ChildItem -LiteralPath (Join-Path $root $_) -Recurse -File } |
    ForEach-Object { $_.FullName.Substring($root.Length + 1).Replace("\", "/") }
)

$py = @"
import json, os, sys, zipfile
root, out = sys.argv[1], sys.argv[2]
files = sys.argv[3:]
with open(os.path.join(root, 'manifest.json'), encoding='utf8') as f:
    m = json.load(f)
m.pop('minimum_chrome_version', None)
m['background'] = {
    'service_worker': m['background']['service_worker'],
    'scripts': ['lib/constants.js', 'lib/languages.js', 'lib/net-rules.js', 'lib/kick-api.js',
                'lib/moderation-parser.js', 'background/seventv.js', 'background/background.js'],
}
# What leaves the browser for api.kickmod.dev while "Show my badge" (on by default) works: the public Kick
# username (personallyIdentifyingInfo), the channel being watched (browsingActivity) and, for moderators,
# an "is typing" flag (websiteActivity, while the typing indicator is on). Firefox shows these at install. 140 is the first desktop version
# with data_collection_permissions. No gecko_android: the add-on is offered for desktop Firefox only.
m['browser_specific_settings'] = {'gecko': {
    'id': 'kickmod@kickmod.dev', 'strict_min_version': '140.0',
    'data_collection_permissions': {'required': ['personallyIdentifyingInfo', 'browsingActivity', 'websiteActivity']}}}
if os.path.exists(out):
    os.remove(out)
with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as zf:
    for rel in files:
        path = os.path.join(root, *rel.split('/'))
        if not os.path.isfile(path):
            raise FileNotFoundError(rel)
        if rel == 'manifest.json':
            zf.writestr(rel, json.dumps(m, indent=2, ensure_ascii=False) + '\n')
        else:
            zf.write(path, rel)
print(f'Created: {out}')
print(f'Files: {len(files)}')
"@

$py | python - $root $out @include
if ($LASTEXITCODE -ne 0) { throw "Firefox ZIP build failed" }
$hash = (Get-FileHash -LiteralPath $out -Algorithm SHA256).Hash.ToLower()
Write-Host "Version:   $version"
Write-Host "Size:      $((Get-Item -LiteralPath $out).Length) bytes"
Write-Host "SHA-256:   $hash"
