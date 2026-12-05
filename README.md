# KickMod — Chat & Mod Analytics

A free browser extension (Chrome, Edge, Opera, Firefox) that adds moderation tools, live analytics, silent ad-skipping, and chat improvements to [Kick.com](https://kick.com). No account, no Kick login, no tracking.

**Version 1.1.3** · Developer: Meiweif · meiweif@proton.me · https://kickmod.dev

---

## Features

* **Live analytics** — bans, timeouts, chat activity, active moderators, unique chatters, and charts in real time, with a session moderation log and a live counter.
* **Silent ad-skipping** — network-layer manifest filtering to bypass video advertisements on both Live streams and VODs seamlessly without player freezes, audio spikes, or black screens.
* **Dynamic dashboards** — hover over the sidebar "Events" navigation link to view live viewer/streamer statistics per category, and monitor local estimated progress tracking bars for active reward Drops.
* **Public moderation feed** — bans, timeouts, unbans, and untimeouts appear in chat for everyone, not only moderators.
* **Readable deleted messages** — moderated messages remain readable (semi-translucent & struck through) in chat and appear in the statistics log to preserve context.
* **7TV emotes** — global and channel emotes rendered natively in chat, plus a fast searchable emote and emoji picker with recently used history.
* **Settings search** — find any feature switch instantly in the extension popup menu.
* **Moderator typing indicator** — see when fellow moderators or the broadcaster are actively writing in chat without transmitting message drafts.
* **Keyword alerts & smart filtering** — get visually highlighted notifications for specific keywords and automatically accept chatroom rules when entering new channels.
* **Hold Alt to pause chat** — freeze chat scrolling instantly while holding Alt with pixel-locked positioning (zero scroll jumps) and an auto-repair engine to prevent line overlapping.
* **Chat smoothness 1–10** — soft message flow customization, even in high-speed chats.
* **Custom hotkeys** — bind keyboard shortcuts to toggle any extension feature.
* **Shift + Wheel volume** — change the player volume over the video frame instantly.
* **Badges and effects** — a KickMod progression badge that grows with your time on Kick, nickname colours and glow effects, and custom role highlighting visible to other users.
* **Cleaner Kick** — hide Home page clutter, recommended banners, native quick-emote bars, and “Connecting to chatroom…” notices.
* **Performance guard** — an automatic listener that dynamically shuts down background extension loops and script intervals upon hitting regional HTTP 403 Forbidden pages to save CPU load.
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
| `scripts/build-release.ps1` | Unified automated build script that generates the final store production packages for Chrome, Firefox, and Opera |
| `scripts/badge-server.js` | Presence API behind `https://api.kickmod.dev` (not part of the store ZIP) |
| `scripts/generate_icons.py` | Regenerates the icons in `icons/` (needs Pillow) |
| `scripts/store-banners.html` | Source for the store promo banners (open in Chrome / Edge) |
| `website/` | Static site for https://kickmod.dev (not part of the store ZIP) |
| `docs/` | Release notes, deployment testing logs, and reviewer verification notes |

### Build

Requirements: Windows PowerShell and [Python 3](https://www.python.org/) on `PATH`. Icon generation also needs Pillow (`pip install pillow`).

To automatically compile and pack all browser-specific deployment distributions simultaneously, execute the unified compiler script:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/build-release.ps1
```

The compiled ZIPs (`KickMod-v1.1.3.zip`, `KickMod-Opera-v1.1.3.zip`, and `KickMod-Firefox-v1.1.3.zip`) are written directly to the project root and are not committed (attach them to a GitHub Release instead).

### Run the presence API

Requires [Node.js](https://nodejs.org/). Windows PowerShell:

```powershell
env:PORT = 3847; env:HOST = "127.0.0.1"; node scripts/badge-server.js
```

Linux / macOS:

```bash
PORT=3847 HOST=127.0.0.1 node scripts/badge-server.js
```

It listens on localhost, expects a reverse proxy (Nginx) that sets `X-Real-IP` / `CF-Connecting-IP`, rate-limits to 45 requests per minute per IP, and keeps everything in memory.

---

## Privacy

KickMod never reads, stores, or transmits your cookies, passwords, session tokens, or any Kick authentication data. All settings stay locally in your browser. Only your public username, the channel slug, and your badge/colour choices go to `api.kickmod.dev` while those features are on; the text you type never does. While 7TV emotes are on, KickMod asks 7TV for the emote sets of the channel you watch. Full text: [PRIVACY_POLICY.md](PRIVACY_POLICY.md) · https://kickmod.dev/privacy/

---

KickMod is an independent project and is not affiliated with or endorsed by Kick.
