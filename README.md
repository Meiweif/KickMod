# KickMod — Chat & Mod Analytics

A free browser extension (Chrome, Edge, Opera, Firefox) that adds moderation tools, live analytics and chat improvements to [Kick.com](https://kick.com). Public statistics work without a KickMod account. Posting and moderation use your permissions on Kick.

**[Version 1.3.0](docs/RELEASE_NOTES_1.3.0.md)** · Developer: Meiweif · meiweif@proton.me · https://kickmod.dev

---

## Features

* **Live analytics** — bans, timeouts, chat activity, moderator leaderboard and charts in real time, with a searchable moderation log.
* **Public moderation feed** — adds local ban, timeout and reversal notices for viewers who enable it. These notices are never posted to public chat.
* **Deleted messages** — with the public feed on, shown struck through and listed in the statistics log.
* **7TV emotes** — global and channel emotes in chat, plus an emote and emoji picker.
* **First setup** — choose Viewer or Moderator. Closing setup without a selection applies Viewer.
* **Timeout presets** — in Moderation → Slider, select an existing duration to edit it in minutes. Enter or leaving the field saves, and Escape cancels.
* **Settings search** — open KickMod beside Replay or from the extension popup, then search for a switch.
* **Moderator typing indicator** — see when a moderator is writing.
* **Hold Alt to pause chat** — messages stay put while you moderate.
* **Chat smoothness 1–10** — soft message flow, even in a fast chat.
* **Custom hotkeys** — bind a key to any KickMod switch.
* **Shift + Wheel volume** — change the player volume over the video.
* **Badges and effects** — a KickMod badge that grows with your time on Kick, nickname colours and effects, role highlighting.
* **Cleaner Kick** — hide Kick elements one by one, including “Connecting to chatroom…”.
* **Player controls** (speed, ±5/10 s), quick timeout button, follower counter.
* **Interface in 8 languages** — English, Русский, Türkçe, 中文, 日本語, Español, العربية, Polski.

---

## Install

**Distribution targets.** The site links to the [Chrome Web Store](https://chromewebstore.google.com/detail/kickmod-%E2%80%94-moderator-stats/eadlcgcahiogkkljakemhpencbenlebj) and [Firefox Add-ons](https://addons.mozilla.org/en-US/firefox/addon/kickmod/). The release pipeline also builds for Edge (shared Chrome ZIP) and Opera (separate manifest). Their store links are pending. A local build does not establish which version is live.

**Manually (testing):** open `chrome://extensions` (`edge://extensions`, `opera://extensions`), enable *Developer mode*, choose *Load unpacked* and select this folder.

---

## Repository layout

| Path | What it is |
|------|------------|
| `manifest.json`, `background/`, `content/`, `lib/`, `pages/`, `popup/`, `_locales/`, `icons/` | The extension (Manifest V3) |
| `scripts/build-release.ps1` | Builds all three store ZIPs, checks them and writes `SHA256SUMS-v<version>.txt` |
| `scripts/build-firefox-zip.ps1` | Builds `KickMod-Firefox-v<version>.zip` for Firefox Add-ons |
| `scripts/badge-server.js` | Presence API behind `https://api.kickmod.dev` (not part of the store ZIP) |
| `scripts/build-store-zip.ps1` | Builds `KickMod-v<version>.zip` for Chrome Web Store / Edge |
| `scripts/build-opera-zip.ps1` | Builds `KickMod-Opera-v<version>.zip` for Opera Add-ons (literal `short_name`) |
| `scripts/generate_icons.py` | Regenerates the icons in `icons/` (needs Pillow) |
| `scripts/store-banners.html` | Source for the store promo banners (open in Chrome / Edge) |
| `website/` | Production site for https://kickmod.dev. See [build, preview and Chrome checks](docs/WEBSITE.md). |
| `scripts/showcase/` | Shared components, English and Russian copy and policy used by the static site build |
| `docs/` | Badge-server testing notes |

### Build

Building and checking a release requires PowerShell, Node.js and [Python 3](https://www.python.org/) on `PATH`. Icon generation also needs Pillow (`pip install pillow`).

All three store packages at once, with syntax and package checks and a checksum file:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/build-release.ps1 -OutputDirectory releases/v1.3.0-privacy
```

Or one at a time:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/build-store-zip.ps1
```

```powershell
powershell -ExecutionPolicy Bypass -File scripts/build-opera-zip.ps1
```

```powershell
powershell -ExecutionPolicy Bypass -File scripts/build-firefox-zip.ps1
```

Use a new output directory for each build. The release script creates it and runs the privacy tests before packaging. Individual scripts also accept `-OutputDirectory` for an existing directory. The default destination is the project root. Existing ZIPs are never replaced.

### Run the presence API

Requires [Node.js](https://nodejs.org/). Windows PowerShell:

```powershell
$env:PORT = 3847; $env:HOST = "127.0.0.1"; node scripts/badge-server.js
```

Linux / macOS:

```bash
PORT=3847 HOST=127.0.0.1 node scripts/badge-server.js
```

It listens on localhost, expects a reverse proxy (Nginx) that sets `X-Real-IP` / `CF-Connecting-IP`, rate-limits to 45 requests per minute per IP, and keeps everything in memory.

---

## Privacy

The statistics tab processes moderation history locally. Counters, recent channels, bulk tasks and user exports have separate storage rules. Optional presence and typing requests use `api.kickmod.dev`. Both fresh-install profiles start with badges, custom name color and typing off. The opt-out uses hashed identifiers to withhold matching moderator attribution. See [PRIVACY_POLICY.md](PRIVACY_POLICY.md) and the [website policy](https://kickmod.dev/privacy/).

---

KickMod is an independent project and is not affiliated with or endorsed by Kick.
