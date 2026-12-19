# KickMod 1.1.3

## GitHub Release

Tag: `v1.1.3`
Title: KickMod 1.1.3 — chat search, quick buttons, drops and events widgets, optional ad blocking

### Added
- **Optional ad blocking** (off by default): for live streams and VODs, Kick's player gets Kick's own ad-free stream address instead of the one with ads stitched in. If an ad still plays, it is muted until it ends.
- **Chat search**: search and filter the chat by text, username or message type. Rows that don't match are dimmed, never removed.
- **Quick buttons**: message presets saved in the popup, sent from a button by the chat title.
- **Session chat stats**: unique chatters (last 15 minutes) and messages per minute under the player, with averages and peaks on hover.
- **Drops widget**: hover the sidebar's Drops link for running campaigns, rewards and an estimate of your watch progress.
- **Events widget**: hover the sidebar's Events link for live events with viewer and stream numbers.
- **Following tools**: sort followed channels by viewers, and pin favourites to the top.
- **Keyword alerts**: outline messages with your keywords or from chosen users, with an optional sound.
- **Rewards countdown** on Kick's rewards button, kept in sync with Kick's rewards window.
- **7TV emotes in the message box**: typed emote names show as pictures before sending.
- **Auto-accept chat rules**: Kick's chat rules panel is accepted for you.

### Fixed
- Overlapping rows in Kick's chat list are re-measured and put back in place.
- On 403 / region-restricted channel pages, KickMod's timers and watchers stop, and start again on the next page.
- Timers in a few scripts stop once the extension is reloaded or updated, instead of running on in open tabs.

### Packages
| Store | File |
|-------|------|
| Chrome Web Store / Microsoft Edge Add-ons | `KickMod-v1.1.3.zip` |
| Opera Add-ons | `KickMod-Opera-v1.1.3.zip` |
| Firefox Add-ons (desktop, 140+) | `KickMod-Firefox-v1.1.3.zip` |

Checksums: `SHA256SUMS-v1.1.3.txt` (built by `scripts/build-release.ps1`).

## Store "What's new"

- Chat search, quick message buttons and keyword alerts
- Session chat stats under the player
- Drops and Events widgets in the sidebar
- Sort and pin followed channels
- Rewards countdown on Kick's rewards button
- Optional ad blocking for streams and VODs (off by default)
- Fixes for overlapping chat rows and restricted (403) pages

## Reviewer notes

KickMod needs no account. Its own requests are sent without cookies (`credentials: "omit"`; a declarativeNetRequest rule also removes the `cookie` header on its kick.com requests). It does not read, store or send Kick passwords, cookies or tokens. **No new permissions or host permissions compared with 1.1.2.**

**Ad blocking** (switch "Adblock", off by default)
- Single purpose: it is one of the extension's Kick viewing tools, and only acts on kick.com.
- `content/kick-adblock-page.js` runs in the page's world on kick.com. When the switch is on, it edits two of Kick's own JSON API answers before Kick's player reads them:
  - Live (`/api/v1/stream/<id>/playback`): the stream address is replaced with the same channel's ad-free address from Kick's public channel endpoint (`/api/v2/channels/<slug>`), only when both point to the same stream. Kick's ad SDK flags in that answer are turned off.
  - VOD (`/api/v1/stream/vod_session`): the ad-stitching manifest address is replaced with the plain manifest on `stream.kick.com`, after checking that it returns an HLS playlist.
- Only JSON fields are changed; no code is fetched or run. On any error, Kick's original answer passes through unchanged.
- Fallback (`content/kick-adblock.js`): if Kick's "Ad 1 of 1" label still appears, the video is muted until it goes away, then the sound is restored.
- No elements are hidden, no third-party ad networks are contacted, and no filter lists are downloaded.

**Kick public endpoints** (background page, no cookies)
- Drops widget: `https://web.kick.com/api/v1/drops/campaigns`. Your own drop progress is not fetched (Kick only gives it with the login); it is estimated from watch time and from text Kick draws on its Drops page, and stored locally.
- Events widget: `https://web.kick.com/api/v1/events/browse`, plus `https://web.kick.com/api/v1/livestreams` and `https://kick.com/api/v1/subcategories/` for per-game viewer totals. Cached locally.

**Page-only features** (read what Kick has drawn; no requests)
- Chat search, session chat stats, keyword alerts, following tools (sort/pins via CSS `order`), rewards countdown.
- Quick buttons type a saved message into Kick's chat box and press Kick's own Send button, only when the user clicks a preset.
- Auto-accept chat rules presses Kick's "Accept rules" button (on by default, can be switched off).

**api.kickmod.dev** and **7TV**: unchanged from 1.1.2 (see the privacy policy).

**Code**
- No remote code. No minified or bundled code, and no build step; the Firefox package differs from the source only in `manifest.json`.
