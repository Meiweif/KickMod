# KickMod 1.1.2

## GitHub Release

Title: KickMod 1.1.2 — 7TV emotes, deleted messages and a steadier chat

### Added
- **7TV emotes in chat**: global and channel sets, with a popup switch (on by default).
- **Emote and emoji picker** next to the message box, with search and recently used.
- **Deleted messages**: with the public moderation feed on, they stay readable (struck through) and are listed in the statistics log.
- **Settings search** in the popup.
- **Home page options**: hide the live viewers pill and the category stream rows (experimental).

### Fixed
- Chat keeps your reading position when bans remove messages, including under a pinned message.
- Removed the one-frame flicker during that correction.
- Releasing a chat pause with no new messages no longer nudges the chat.
- Text selected in the Home mini-chat stays selected as new messages arrive.
- No role outlines in the Home mini-chat or the Thread drawer.
- Firefox: the background script failed to start.
- Opera and Edge: the popup's rate link opened the Chrome Web Store.
- With "Show which moderators are typing" off, your own typing is no longer sent either.

### Changed
- New installs start with fewer features switched on. Existing users keep their settings.
- Less page watching when no option needs it.
- Removed the unused bundled `hls.js`; the package is smaller.
- Privacy policy now describes 7TV requests.
- Firefox: now requires Firefox 140 or newer and shows its data collection at install.

## Store "What's new"

- 7TV emotes in chat, plus an emote and emoji picker
- Deleted messages stay readable with the public moderation feed
- Chat keeps your reading position when messages are removed, with no flicker
- Search in settings and new Home page options
- Smoother chat pause and calmer defaults for new installs
- Bug fixes for Firefox, Opera and Edge

## Reviewer notes

KickMod needs no account. Its own requests are sent without cookies (`credentials: "omit"`; a declarativeNetRequest rule also removes the `cookie` header on its kick.com requests). It does not read, store or send Kick passwords, cookies or tokens.

**api.kickmod.dev (developer's server)**
- Presence, about every 15 seconds on a channel page while "Show my badge" (on by default) or a name colour is on: public Kick username, channel name, badge shown or not, colour, badge tier. The entry expires after 90 seconds.
- While "show others" is on: a request with the channel name to list KickMod users there.
- Typing indicator: only while "Show which moderators are typing" is on (off by default for new installs), and only when the user moderates the channel and is typing: username, channel and a typing flag. The typed text is never sent. With the switch off, nothing about typing is sent or requested. The entry expires after 4 seconds.
- The server keeps this in memory only. IP addresses are used for rate limiting; ordinary web server and Cloudflare logs may keep them for a short time.

**7TV** (while "7TV emotes" is on, the default)
- JSON from `https://7tv.io/v3`: the global emote set, and the channel's set looked up by the channel owner's public Kick user id. Pictures from `https://cdn.7tv.app`. No username, message text or cookie is sent. No host permission is requested; 7TV allows these requests through CORS.

**Page scripts**
- Some content scripts run in the page's own world to read the chat socket Kick already opened and to adjust Kick's own timeout/ban request when the user has set a quick timeout length or default ban reason. Request headers are passed through unread.

**Code**
- No remote code. No minified or bundled code, and no build step; the Firefox package differs from the source only in `manifest.json`. `content/kick-emoji-data.js` is a plain data table made from iamcal/emoji-data (MIT, licence included).
- No new permissions compared with 1.1.1.
