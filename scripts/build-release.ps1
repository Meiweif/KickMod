# Build every store package for the current manifest version, then check what was packed.
#   KickMod-v<version>.zip          Chrome Web Store / Edge Add-ons
#   KickMod-Opera-v<version>.zip    Opera Add-ons (literal short_name)
#   KickMod-Firefox-v<version>.zip  Firefox Add-ons (gecko settings, background.scripts)
#   SHA256SUMS-v<version>.txt       checksums to paste into the GitHub release
# The code is packed as written: no minifying or bundling, so store reviewers read the same source.
param([string]$OutputDirectory)
$ErrorActionPreference = "Stop"
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$root = Split-Path -Parent $here
$version = (Get-Content -Raw -LiteralPath (Join-Path $root "manifest.json") | ConvertFrom-Json).version
if (!$OutputDirectory) { $OutputDirectory = $root }
$OutputDirectory = [System.IO.Directory]::CreateDirectory($ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($OutputDirectory)).FullName
foreach ($artifact in @("KickMod-v$version.zip", "KickMod-Opera-v$version.zip", "KickMod-Firefox-v$version.zip", "SHA256SUMS-v$version.txt")) {
  if (Test-Path -LiteralPath (Join-Path $OutputDirectory $artifact)) { throw "$artifact exists. Use a new -OutputDirectory." }
}

# 1. every script must at least parse before anything is packed
$scripts = "background", "content", "lib", "pages", "popup" |
  ForEach-Object { Get-ChildItem -LiteralPath (Join-Path $root $_) -Recurse -File -Filter *.js }
foreach ($file in $scripts) {
  node --check $file.FullName
  if ($LASTEXITCODE -ne 0) { throw "syntax error in $($file.FullName)" }
}
Write-Host "Syntax:    $($scripts.Count) scripts parse"
node --test (Join-Path $here "test-privacy.cjs")
if ($LASTEXITCODE -ne 0) { throw "privacy tests failed" }

# 2. the three packages
"build-store-zip.ps1", "build-opera-zip.ps1", "build-firefox-zip.ps1" | ForEach-Object {
  Write-Host "`n== $_"
  & (Join-Path $here $_) -OutputDirectory $OutputDirectory
}

# 3. checks on the finished ZIPs
$py = @'
import json, re, sys, zipfile, hashlib, os
root, version, source = sys.argv[1:]
targets = {
    'chrome':  f'KickMod-v{version}.zip',
    'opera':   f'KickMod-Opera-v{version}.zip',
    'firefox': f'KickMod-Firefox-v{version}.zip',
}
failed = []
sums = []
for target, name in targets.items():
    path = os.path.join(root, name)
    with zipfile.ZipFile(path) as zf:
        names = set(zf.namelist())
        m = json.loads(zf.read('manifest.json'))
        problems = []
        if zf.testzip() or len(names) != len(zf.namelist()):
            problems.append('invalid ZIP or duplicate filenames')
        for item in names - {'manifest.json'}:
            with open(os.path.join(source, item), 'rb') as current:
                if current.read() != zf.read(item):
                    problems.append('stale packaged file: ' + item)
        if m.get('version') != version:
            problems.append(f"manifest version {m.get('version')} != {version}")
        dev = [n for n in names if re.match(r'^(website|scripts|docs|node_modules|github-upload)/', n)
               or re.search(r'\.(md|ps1|py|mjs|zip|log)$', n) or '\\' in n or n.startswith('.')]
        if dev:
            problems.append('dev files: ' + ', '.join(sorted(dev)[:10]))
        # every file the manifest names is in the package
        wanted = set()
        for cs in m.get('content_scripts', []):
            wanted.update(cs.get('js', []) + cs.get('css', []))
        bg = m.get('background', {})
        privacy = ['lib/vendor/noble-sha256.js', 'lib/privacy-filter.js']
        def verify_order(files, consumer):
            required = privacy + [consumer]
            if [f for f in files if f in required] != required:
                problems.append('missing or out-of-order privacy dependency: ' + consumer)
        for consumer, world in [('content/kick-modlog-page.js', 'MAIN'), ('content/kick-user-badge.js', 'ISOLATED'),
                                ('content/kick-typing.js', 'ISOLATED')]:
            groups = [cs for cs in m['content_scripts'] if consumer in cs['js']]
            if len(groups) != 1 or groups[0].get('world', 'ISOLATED') != world:
                problems.append('incorrect content world: ' + consumer)
            else:
                verify_order(groups[0]['js'], consumer)
        page = zf.read('pages/kick-statistics.html').decode('utf8')
        verify_order(re.findall(r'<script src="\.\./([^"]+)"', page), 'lib/moderation-parser.js')
        worker = zf.read('background/background.js').decode('utf8')
        verify_order(re.findall(r'"\.\./(lib/[^"]+)"', worker), 'lib/moderation-parser.js')
        if target == 'firefox':
            verify_order(bg.get('scripts', []), 'lib/moderation-parser.js')
            verify_order(bg.get('scripts', []), 'background/background.js')
        wanted.update(bg.get('scripts', []))
        if bg.get('service_worker'):
            wanted.add(bg['service_worker'])
        wanted.update(m.get('icons', {}).values())
        wanted.update(m.get('action', {}).get('default_icon', {}).values())
        if m.get('action', {}).get('default_popup'):
            wanted.add(m['action']['default_popup'])
        missing = sorted(w for w in wanted if w not in names)
        if missing:
            problems.append('missing: ' + ', '.join(missing))
        locale = m.get('default_locale')
        if locale and f'_locales/{locale}/messages.json' not in names:
            problems.append('default locale messages.json missing')
        if target == 'firefox':
            gecko = m.get('browser_specific_settings', {}).get('gecko', {})
            if not gecko.get('id') or not gecko.get('strict_min_version'):
                problems.append('gecko id / strict_min_version missing')
            if 'data_collection_permissions' not in gecko:
                problems.append('gecko data_collection_permissions missing')
            if not bg.get('scripts'):
                problems.append('background.scripts missing')
            if 'minimum_chrome_version' in m:
                problems.append('minimum_chrome_version left in')
        if target == 'opera' and m.get('short_name', '').startswith('__MSG_'):
            problems.append('short_name still a placeholder')
        if target == 'chrome' and 'browser_specific_settings' in m:
            problems.append('gecko settings in the Chrome manifest')
    digest = hashlib.sha256(open(path, 'rb').read()).hexdigest()
    sums.append(f'{digest}  {name}')
    status = 'OK' if not problems else 'FAIL: ' + '; '.join(problems)
    print(f'{target:8} {name:32} {len(names):4} files  {status}')
    if problems:
        failed.append(target)
if failed:
    sys.exit(1)
with open(os.path.join(root, f'SHA256SUMS-v{version}.txt'), 'x', encoding='utf8', newline='\n') as f:
    f.write('\n'.join(sums) + '\n')
print(f'Checksums: SHA256SUMS-v{version}.txt')
'@
Write-Host "`n== checks"
$py | python - $OutputDirectory $version $root
if ($LASTEXITCODE -ne 0) { throw "package checks failed" }
$notes = Join-Path $root "docs/RELEASE_NOTES_$version.md"
Write-Host "Notes:     $(if (Test-Path -LiteralPath $notes) { "docs/RELEASE_NOTES_$version.md" } else { "docs/RELEASE_NOTES_$version.md NOT FOUND - write it before tagging" })"
