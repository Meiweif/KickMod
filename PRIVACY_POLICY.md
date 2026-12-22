# KickMod — Chat & Mod Analytics — Privacy Policy

**Last updated:** December 22, 2026  
**Extension version:** 1.3.0  

---

## Overview

KickMod — Chat & Mod Analytics (“the Extension”) is a free browser extension for Chrome, Microsoft Edge, Opera, and Firefox that adds moderation tools, live statistics, video player controls, and chat improvements to [Kick.com](https://kick.com).

No KickMod account is required. Sending messages and performing moderation actions through Kick require the appropriate permissions on Kick.

## What the Extension Reads

- **Public Kick data** — Public channel information, public user profiles, and public chat events, including messages, bans, timeouts, unbans, and timeout removals. The Extension requests public API data without cookies (`credentials: "omit"`) and removes Cookie headers from its own matching requests to Kick.
- **Kick pages you open** — The Extension reads visible chat messages and page elements to display badges, colors, notifications, and other features, and to hide interface elements you choose. KickMod processes visible chat locally and does not send its text to the developer.
- **Your public username** — The Extension reads your public Kick username from the account button when available. It supports local display, role checks, and optional presence and typing features.

The statistics tab receives chat events from an open Kick tab or directly from Kick’s realtime provider.

KickMod adds moderation notices to your local chat interface. It does not publish these notices in public chat or upload chat text, moderation history, or rankings to the KickMod server.

## What Is Stored on Your Device

The Extension uses local browser storage (`chrome.storage.local`) for the following data. The sections below describe network requests and exports.

| Data | Purpose |
|------|---------|
| Interface language, feature switches, hidden-element choices, quick-timeout duration, default ban reason, and scroll smoothness | Remember your settings |
| Hotkey bindings and their display names | Custom keyboard shortcuts |
| Nickname color or effect, badge settings, and highlight preferences | Customize chat appearance |
| Your public Kick username as displayed on the page | Maintain functionality on dashboard pages where the account avatar may be unavailable |
| Recent channels and timestamped ban and timeout totals | Quick access to statistics and channel counters |
| Time spent on visible Kick channel pages with chat | Calculate your badge tier (Scout → Hyper → Mod → Godmode) |
| Cached 7TV emote lists, recently used emotes, and emoji | Display emotes efficiently and populate the picker |
| Quick Button presets, repeat counts, command replies, and cooldowns | Saved messages and automatic command responses |
| Highlight keywords, highlighted usernames, outline colors, and alert sounds | Keyword and username alerts |
| Pinned channels and sorting preferences | Customize the Following list |
| Reward names, states, and reset times read from Kick’s rewards window | Display reward countdowns |
| Minutes watched per Drops campaign | Estimate Drops progress |
| Cached live events and per-game viewer totals | Display Events statistics efficiently |

The Ad Blocking switch is also copied to Kick’s own `localStorage` (`kickmod:adblock` = `1` or `0`) because the script running within the page cannot directly access extension storage. This entry contains only the on/off value.

The chat search and session statistics tools process messages on the current page. They do not save a permanent chat transcript.

The statistics tab keeps detailed chat and moderation history in memory for the lifetime of that page. Closing or reloading the statistics tab ends that session. Closing the Kick tab alone may leave the statistics tab running.

Extension storage keeps up to 12 recent statistics channels and stores each channel’s ban and timeout totals with an update timestamp. KickMod requests removal of these counters when the statistics page closes. An interrupted close may leave them on your device.

The Kick tab’s `sessionStorage` may retain the settings window position and a bulk moderation task, including the channel, action, usernames, reason, and results. These tasks can survive a page reload.

The moderation list allows users to copy or save affected usernames, excluding the acting moderator field. A separate user card can export public profile details as TXT or JSON.

Exported files, clipboard contents, and copies on other devices may remain available after a session ends. KickMod cannot remotely delete these copies.

## What Is Sent to the KickMod Server (`https://api.kickmod.dev`)

Both new installation profiles, Viewer and Moderator, start with the following features disabled:

- Your KickMod badge.
- Other users’ KickMod badges.
- Custom nickname colors and effects.
- Typing indicators.

These features can be enabled independently. Updates may retain previously saved preferences and older defaults.

### Badges and Nickname Effects

When you share a badge or custom nickname color on a channel, the Extension sends the following information approximately every 15 seconds:

- Your public Kick username.
- The current channel name.
- Badge visibility.
- Badge tier.
- Selected nickname color or effect.

Displaying other users’ badges and nickname effects requests the presence list for the current channel.

### Typing Indicator

The optional typing indicator sends the following information:

- The current channel name.
- The moderator’s or broadcaster’s public username.
- Typing status.

The typing indicator does not transmit draft text or the contents of the message being composed.

The public API makes current presence information and typing usernames available by channel. The service does not verify ownership of reported usernames.

### Data Retention

The presence service keeps active records in server memory.

| Data | Expiration |
|------|------------|
| Badge and nickname presence | 90 seconds without an update |
| Typing status | 4 seconds without an update |

Expired entries are excluded from results. The service removes expired records during lookups or scheduled cleanup approximately every 10 seconds. Physical removal may occur after the expiration threshold.

### Abuse Prevention and Infrastructure Logs

The service counts requests by IP address and temporarily stores the IP address associated with each presence entry to limit abuse.

Web server and Cloudflare logs may separately retain IP addresses, request times, and request paths. These infrastructure logs have their own retention settings.

The developer does not sell personal data, share it for advertising, or use it for server-side analytics or profiling.

## 7TV Emotes

The 7TV emotes feature is enabled by default.

When you visit a page containing a channel chat with this feature enabled, the Extension requests the global emote set and the channel’s emote set from `https://7tv.io`, using the channel owner’s public Kick user ID.

Your browser loads emote images from `https://cdn.7tv.app`.

The Extension does not send your username, chat message text, or cookies to 7TV. As with other web requests, 7TV receives your IP address.

7TV is a third-party service with its own privacy policy. Disabling the 7TV feature stops these requests.

## Other Network Access

The Extension communicates with the following services to provide its functionality:

- `kick.com` and its subdomains, including `web.kick.com` and `platform.kick.com`, for channel lookups, public data, chat connections, and Kick’s embedded player on the statistics page.
- Kick’s realtime chat servers over WebSocket (`wss://*.platform.kick.com`) and realtime providers specified by Kick, such as Pusher.
- Kick’s media hosts for playback information, video playlists, and requested video downloads.

Public realtime chat connections may require temporary connection tokens issued by Kick’s realtime infrastructure. These are separate from the user’s Kick account login credentials.

When you choose to download a supported VOD, the Extension requests the selected playlist and video segments directly from the relevant media hosts. These video files are not uploaded to the KickMod server.

## Ad Blocking (Off by Default)

When “Block ads in streams & VODs” is enabled and you open a live stream or recorded video on Kick.com, a script running within the page adjusts Kick’s playback responses to attempt to load an ad-free version of the stream.

For this purpose, the Extension makes the following requests to Kick without cookies:

- **Live streams** — Public channel information from `https://kick.com/api/v2/channels/<channel>` to locate an alternative playback address for the same stream.
- **VODs** — Playlist files from `https://stream.kick.com` to check whether an ad-free version is available and compare it with the original playlist after playback starts.

The ad-blocking playlist checks process playlist text only. They do not download video segments as part of those checks.

Kick receives the requested address and your IP address. This feature does not contact third-party advertising or filter-list services.

If an advertisement still plays and is detected, the Extension can temporarily mute the video until the advertisement ends.

Disabling Ad Blocking stops this behavior on the next stream or video you open.

## Drops and Events Widgets (Off in Both Fresh-Install Profiles)

When enabled, the Drops and Events widgets request public information from Kick without cookies or account login credentials.

### Drops

The Extension retrieves active Drops campaigns from:

`https://web.kick.com/api/v1/drops/campaigns`

Campaign information is normally refreshed at most once every five minutes. Reward images are loaded from `https://ext.cdn.kick.com`.

The Extension may also request public information about the current channel from `https://kick.com/api/v2/channels/<channel>` to determine whether the stream is live and eligible for a Drops campaign.

While the feature is enabled and a live stream is playing, KickMod periodically checks campaign eligibility and estimates viewing progress.

Your private account-level Drops progress is not requested through an authenticated Kick API. Progress is estimated locally from viewing time and the progress information displayed by Kick, then stored on your device.

### Events

The Extension retrieves live events and category statistics from:

- `https://web.kick.com/api/v1/events/browse`
- `https://web.kick.com/api/v1/livestreams`
- `https://kick.com/api/v1/subcategories/`

Event information and per-category viewer and stream counts are refreshed approximately every three minutes.

These widgets do not send your personal watch-time history or account credentials to KickMod. Public channel lookups may include the current channel name in requests to Kick.

Each widget has its own switch in the Extension settings.

## Other Features on Kick Pages

Chat search, session chat statistics, keyword alerts, Following tools, and reward countdowns process information already displayed by Kick. These features do not independently request external data.

Other features may interact with Kick through its existing interface:

- **Quick Buttons** can send saved messages and commands through Kick’s chat.
- **Command Auto-Responder** can automatically post configured replies, including a mention of the sender.
- **Bulk Moderation** can execute ban and unban commands using your existing Kick permissions.
- **Timeout and Ban Tools** can adjust durations or reasons in outgoing moderation requests.
- **Auto-Accept Chat Rules** can activate Kick’s own rules acceptance button.

Sending messages and performing moderation actions use your existing signed-in Kick session. Kick controls account permissions and maintains its own platform records.

## Permissions

The Extension requests the following permissions to provide its functionality:

| Permission | Purpose |
|------------|---------|
| `storage` | Save preferences, local feature data, and settings |
| `scripting` | Activate KickMod and its one-time setup on already open Kick.com pages during initial installation |
| `tabs` | Identify relevant Kick tabs, locate existing settings and statistics tabs, read statistics channel addresses, and avoid opening duplicate tabs |
| `declarativeNetRequestWithHostAccess` | Configure the `Origin` and `Referer` headers for the Extension’s own matching realtime requests and remove Cookie headers from matching requests to Kick |
| `*://*.kick.com/*` | Provide chat improvements, moderation tools, player controls, public data lookups, and other Kick-related features |
| `wss://*.platform.kick.com/*` | Establish public realtime chat connections |
| `https://api.kickmod.dev/*` | Provide optional badges, nickname effects, and typing indicators |

The Extension’s network header rules are restricted to requests initiated by the Extension itself. They do not modify ordinary browsing requests.

The Extension loads **no remotely hosted executable code** and uses no analytics or advertising SDKs.

## Your Choices

You can control individual features through the KickMod settings.

- Disable both your badge and custom nickname color to stop sharing presence information.
- Disable other users’ badges to stop requesting their presence information.
- Disable the typing indicator to stop sending and requesting typing status.
- Disable 7TV emotes to stop requests to 7TV services.
- Disable Ad Blocking, Drops, Events, and other optional features independently.

When you disable both your badge and nickname color, KickMod attempts to withdraw your presence entry from the server. Without further updates, the entry expires after 90 seconds.

Uninstalling the Extension removes its local extension storage. Website storage, exported files, copies on other devices, Kick’s own records, and infrastructure logs are managed separately.

## Children

The Extension is not directed at children under 13 and does not knowingly collect their personal data.

## Changes

If the Extension changes how it handles user data, this Privacy Policy and its last updated date will be revised accordingly.

## Contact

For privacy-related questions, concerns, or requests, please contact the developer.

**Developer:** Meiweif  
**Email:** [meiweif@proton.me](mailto:meiweif@proton.me)  
**Website:** [https://kickmod.dev](https://kickmod.dev)
