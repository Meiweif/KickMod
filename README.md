# KickMod — Chat & Mod Analytics

A free browser extension (Chrome, Edge, Opera, Firefox) that adds moderation tools, live analytics and chat improvements to [Kick.com](https://kick.com). No account, no Kick login, no tracking.

**[Version 1.2.0](docs/RELEASE_NOTES_1.2.0.md)** · Developer: Meiweif · meiweif@proton.me · https://kickmod.dev

---

## Features

* **Live analytics** — bans, timeouts, chat activity, moderator leaderboard and charts in real time, with a searchable moderation log.
* **Public moderation feed** — bans, timeouts, unbans and untimeouts appear in chat for everyone, not only moderators.
* **Deleted messages** — with the public feed on, shown struck through and listed in the statistics log.
* **7TV emotes** — global and channel emotes in chat, plus an emote and emoji picker.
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

**From a store:** [Chrome Web Store](https://chromewebstore.google.com/detail/kickmod-%E2%80%94-moderator-stats/eadlcgcahiogkkljakemhpencbenlebj) — available now. Microsoft Edge Add-ons and Opera Add-ons — coming soon. Other Chromium-based browsers can install from the Chrome Web Store too.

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
| `website/` | Static site for https://kickmod.dev (not part of the store ZIP) |
| `docs/` | Badge-server testing notes |

### Build

Requirements: Windows PowerShell and [Python 3](https://www.python.org/) on `PATH`. Icon generation also needs Pillow (`pip install pillow`).

All three store packages at once, with syntax and package checks and a checksum file:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/build-release.ps1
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

The ZIPs are written to the project root and are not committed (attach them to a GitHub Release instead).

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

KickMod never reads or sends cookies, passwords or Kick tokens. Settings stay in your browser. Only your public username, the channel, and your badge/colour choices go to `api.kickmod.dev` while those features are on; the text you type never does. While 7TV emotes are on, KickMod asks 7TV for the emote sets of the channel you watch (see the policy). Full text: [PRIVACY_POLICY.md](PRIVACY_POLICY.md) · https://kickmod.dev/privacy/

---

KickMod is an independent project and is not affiliated with or endorsed by Kick.
