# KickMod — Chat & Mod Analytics

KickMod is a free, independent browser extension that enhances [Kick.com](https://kick.com) with chat improvements, video player controls, live statistics, and moderation tools.

Choose a **Viewer** or **Moderator** profile and customize the features you need.

**[Version 1.3.0](docs/RELEASE_NOTES_1.3.0.md)** · **[Website](https://kickmod.dev)** · Meiweif · [meiweif@proton.me](mailto:meiweif@proton.me)

---

## Features

### Chat & Customization

- **7TV Emotes** — Global and channel emotes, searchable picker, recently used emotes, autocomplete, and input previews.
- **Chat Search & Alerts** — Search messages, highlight keywords and usernames, and customize message colors by role.
- **Smooth Chat** — Adjust scroll smoothness from 1 to 10 and hold Alt to pause live chat scrolling.
- **Badges & Nickname Effects** — Unlock progression badges (Scout → Hyper → Mod → Godmode) and customize nickname colors and glow effects.
- **Quick Controls** — Draggable in-page settings, instant search, custom hotkeys, and language switching.

### Moderation & Analytics

- **Live Statistics** — Track bans, timeouts, unique chatters, and moderator activity with charts, rankings, and a session log.
- **Moderation Notices** — View local ban, timeout, and reversal notifications, even as a viewer, when Kick provides the events.
- **Deleted Messages** — Keep available deleted messages readable with strikethrough and optional dimming.
- **Moderator Tools** — Configurable timeout presets, default ban reasons, bulk bans and unbans, and public user profile cards.
- **Quick Buttons & Auto-Responder** — Send saved messages and configure automatic replies to chat commands.
- **Typing Indicator** — See when participating moderators and broadcasters are typing.

### Video Player & Interface

- **Player Controls** — Playback speeds from 0.5× to 2×, ±5s and ±10s seeking where available, and Catch Up to Live.
- **Audio Controls** — Built-in audio compressor and Shift + Mouse Wheel volume adjustment.
- **VOD Downloader** — Download supported recordings with quality selection. Only download content you have permission to save.
- **Optional Ad Blocking** — Try to load ad-free playback and mute detected ads. Disabled by default.
- **Events, Drops & Rewards** — View live event statistics, estimated Drops progress, and reward countdowns.
- **Following & Cleaner Interface** — Sort and pin followed channels, automatically accept chat rules, and hide selected interface elements.

### Supported Languages

English · Русский · Türkçe · 简体中文 · 日本語 · Español · العربية · Polski

---

## Install

- [Chrome Web Store](https://chromewebstore.google.com/detail/kickmod-%E2%80%94-moderator-stats/eadlcgcahiogkkljakemhpencbenlebj)
- [Firefox Add-ons](https://addons.mozilla.org/en-US/firefox/addon/kickmod/)
- [Official Website](https://kickmod.dev)

### Manual Installation

For Chrome, Edge, and Opera:

1. Download or clone this repository.
2. Extract the archive if necessary.
3. Open `chrome://extensions`, `edge://extensions`, or `opera://extensions`.
4. Enable **Developer mode**.
5. Click **Load unpacked** and select the folder containing `manifest.json`.
6. Open [Kick.com](https://kick.com) and choose your preferred profile.

---

## Privacy

KickMod processes chat and moderation events locally in your browser. Settings, recent channels, and feature preferences are stored on your device. Chat text, moderation history, and moderator rankings are not uploaded to KickMod servers.

Optional online features — badges, custom nickname colors, and typing indicators — are disabled by default in both new installation profiles. When enabled, these features use `api.kickmod.dev` to share relevant public usernames, channel names, appearance settings, and typing status. Typing reports never include draft text.

7TV emotes are enabled by default and can be disabled in settings.

No KickMod account is required. Sending messages and performing moderation actions require the appropriate permissions on Kick.

Read the full [Privacy Policy](PRIVACY_POLICY.md) or visit [kickmod.dev](https://kickmod.dev/privacy/).

---

## Support

Questions, suggestions, or bug reports?

- **Developer:** Meiweif
- **Email:** [meiweif@proton.me](mailto:meiweif@proton.me)
- **Website:** [kickmod.dev](https://kickmod.dev)
- **GitHub:** [Issues](https://github.com/Meiweif/KickMod/issues)

---

*KickMod is an independent project and is not affiliated with or endorsed by Kick or 7TV.*
