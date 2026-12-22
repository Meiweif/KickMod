# KickMod v1.3.0 · Chrome Web Store

Open [the standalone player](out/KickMod-v1.3.0.html) offline, or open [index.html](index.html) beside its source files. Press Space to play or pause and use the arrow keys to step one second when focus is outside the controls. The chapter menu jumps to any demonstration. Reduced motion keeps the same timing and feature states with camera and cursor travel disabled.

## Store artwork

The five numbered PNGs are RGB at 1280 × 800. The overview is a contact sheet. Use the individual files for the store listing.

| Artwork | Editable view |
| --- | --- |
| [Kick chat with role colors and 7TV previews](out/01-kick-chat.png) | [Hero](index.html?banner=1) |
| [Hold Alt to pause](out/02-hold-alt.png) | [Pause](index.html?banner=2) |
| [Pick a 7TV emote](out/03-7tv.png) | [Picker](index.html?banner=3) |
| [See mod actions](out/04-mod-feed.png) | [Live moderation feed](index.html?banner=4) |
| [Highlight keywords](out/05-highlights.png) | [Highlights](index.html?banner=5) |

## Film

The [40-second MP4](out/KickMod-v1.3.0.mp4) is silent H.264, 1920 × 1080 at 60 fps. For a full-screen preview with no controls use `index.html?film&autoplay`. The timeline is frame-addressable with `film.frame(n)` after `window.ready` resolves.

| Time | Action |
| --- | --- |
| 0–3 s | KickMod logo, v1.3.0 badge and tagline. |
| 3–7 s | Fast chat stops on “Watch the left side” while Alt is held. Release catches up with six new messages. |
| 7–12 s | Color highlights distinguish a moderator, VIP, verified account and OG. |
| 12–18 s | Start a draft, open 7TV and select peepoHappy. |
| 18–23 s | Type catJAM and see the suggestion turn into an emote preview. |
| 23–29 s | A deleted message stays readable as a timeout, ban and unban appear. |
| 29–35 s | Highlight messages containing “clip” and “stream”. |
| 35–40 s | KickMod logo and Add to Chrome. |

## Source and capture

- The website supplies the icon, pixel chat symbol, Chrome icon, shader background and variable typefaces. `media/type.js` registers the website's Latin WOFF2 binaries before layout. The headline uses Unbounded 780 with 0.95 line height and −0.04 em tracking. Onest 400 and 700 cover supporting text and the call to action. JetBrains Mono 700 and 500 cover the wordmark and version.
- `capture.mjs` loads the unpacked extension in a temporary signed-out Chromium profile on Kick.com. Kick renders the chat and editor. KickMod renders the badges, role colors, pause indicator, picker, input previews, moderation feed and keyword highlights. The conversation, badge assignments, channel emote set and incoming events are staged locally using the project's promo data. Playwright intercepts chat history and WebSockets. The capture sends no messages or moderation actions to Kick.
- The capture uses KickMod's 480 px chat width at 2.5× density. `media/shots.js` records the actual hit targets and transcript measurements. The GSAP sequence moves these captures, crops and pointer in sync. The branding and pointer are presentation elements. Product text and controls remain part of the original screenshots.
- The supplied files include GSAP 3.15.1 under its [standard license](https://gsap.com/standard-license/) and font licenses in `media/`.

## Reproduce

From this directory, use Node 24, Chromium for Playwright, FFmpeg with libx264 and ffprobe. The offline preview needs no installation.

```sh
npm ci
npx playwright install chromium
node export.mjs --samples
node export.mjs --video
node qa.mjs --movie
node standalone.mjs
```

Set `JOBS` from 1 to 10 to choose the number of capture workers. The default is 5. Only the optional `node capture.mjs` refresh needs the full KickMod repository, the working website folder and network access. The stored captures allow all exports to run offline. Kick can change its channel layout, badges and emote availability. Check any refreshed captures before using them.

Run `node playback.mjs` alone for a real-time browser measurement. Run `node cold.mjs --before` before a layout revision and `node cold.mjs` after it. Then `node compare.mjs` pairs the recordings. See [QA.md](QA.md) for the verification results.
