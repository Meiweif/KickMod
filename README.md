# KickMod — Chat & Mod Analytics

KickMod is a free browser extension that upgrades [Kick.com](https://kick.com) with chat controls, video player tools, live analytics, and moderation features.

Pick a **Viewer** or **Moderator** profile on first launch and adjust any setting to fit your setup.

**Version 1.3.0** 

---

## Features

### Chat & Customization

- **7TV Emotes** — Global and channel emotes, searchable picker, recent history, autocomplete, and live typing previews.
- **Chat Search & Highlights** — Search messages from your session, highlight words or usernames, and tint messages by role.
- **Smooth Chat & Hold-Alt Pause** — Adjust scroll smoothness (`1–10`) and hold `Alt` to pause live chat scrolling without jumps.
- **Badges & Nickname Effects** — Unlock progression badges (`Scout → Hyper → Mod → Godmode`) and customize nickname colors and glow effects.
- **Quick Controls** — Draggable settings panel on Kick, instant search, custom hotkeys, and language switching.

### Moderation & Analytics

- **Live Channel Analytics** — Track bans, timeouts, unique chatters, and moderator activity with charts, rankings, and a session log.
- **Local Moderation Notices** — See ban, timeout, and reversal notices locally in chat, even as a viewer, when Kick sends the events.
- **Readable Deleted Messages** — Keep available deleted messages visible with strikethrough styling and optional dimming.
- **Moderator Tools** — Custom timeout presets, default ban reasons, bulk ban/unban actions, and public user profile cards.
- **Quick Buttons & Auto-Responder** — Send saved message templates in one click and set up automatic command replies.
- **Typing Indicator** — See when participating moderators and broadcasters are typing in chat.

### Video Player & Interface

- **Player Controls** — Playback speeds (`0.5×–2×`), `±5s` and `±10s` seeking where supported, and Catch Up to Live.
- **Audio Controls** — Built-in audio compressor and `Shift + Mouse Wheel` volume adjustment.
- **VOD Downloader** — Save supported recordings with quality selection. Only download content you have permission to save.
- **Optional Ad Blocking** — Off by default; adjusts playback responses and mutes detected ads without external filter lists.
- **Events, Drops & Rewards** — View live category stats, estimated Drops progress, and reward countdown timers.
- **Following & Cleaner UI** — Sort and pin followed channels, optionally auto-accept chat rules, and hide selected page clutter.

### Supported Languages

English · Русский · Türkçe · 简体中文 · 日本語 · Español · العربية · Polski

---

## Install

- [Chrome Web Store](https://chromewebstore.google.com/detail/kickmod-%E2%80%94-chat-mod-analyt/eadlcgcahiogkkljakemhpencbenlebj)
- [Firefox Add-ons](https://addons.mozilla.org/en-US/firefox/addon/kickmod/)
- [Official Website](https://kickmod.dev)

### Manual Installation

For Chrome, Edge, and Opera:

1. Download or clone this repository.
2. Extract the archive if needed.
3. Open `chrome://extensions`, `edge://extensions`, or `opera://extensions`.
4. Enable **Developer mode**.
5. Click **Load unpacked** and select the folder containing `manifest.json`.
6. Open [Kick.com](https://kick.com) and choose your profile.

For Firefox:

1. Open `about:debugging#/runtime/this-firefox`.
2. Click **Load Temporary Add-on...** and select `manifest.json` from this folder.

---

## Privacy

KickMod processes chat and moderation events locally in your browser. Preferences, recent channels, and counters remain on your device—chat text, moderation history, and rankings are never uploaded to KickMod servers.

Optional online features (badges, custom nickname colors, and typing indicators) start off by default in both new installation profiles. When enabled, they use `api.kickmod.dev` to share public usernames, channel names, appearance choices, and typing status without sending draft message text.

7TV emotes are enabled by default and can be turned off in settings.

No KickMod account is required. Sending messages and moderating use your signed-in Kick session and permissions.

Read the full [Privacy Policy](https://kickmod.dev/privacy)

---

## Support

Questions, feedback, or bug reports?

- **Developer:** Meiweif
- **Email:** [meiweif@proton.me](mailto:meiweif@proton.me)
- **Website:** [kickmod.dev](https://kickmod.dev)
- **GitHub:** [Issues](https://github.com/Meiweif/KickMod/issues)

---

*KickMod is an independent project and is not affiliated with or endorsed by Kick or 7TV.*
