# KickMod 1.2.0 compatibility and release audit

**Verdict** — The signed-in desktop launcher and the three package integrity checks passed. Runtime coverage is partial. In particular, Opera itself, account-changing actions and a complete recording download remain unverified. These are local unsigned builds.

## What changed

Chrome inspection showed a single visible **Replay 2026** on the signed-in desktop header. Its label was uppercase via CSS. The text node was `Replay 2026`. The control had no test ID or accessible label attribute. The observed hierarchy was as follows.

```text
header (fixed grid)
  logo group
  nav[data-header-scroll-nav]  Home, Following, Browse, Events, Search
  div                        relative flex, end aligned, 12 px gap
    span[data-kickmod-button]  KickMod shadow root
    button[type=button]        Replay 2026, 145.78 × 32
    div
      a[href="/rewards-hub"]   Rewards hub, 48 × 48
    button[data-testid="kicks-top-nav"]
    button[aria-haspopup="dialog"][aria-label]
```

| Area | Failure and fix |
| --- | --- |
| [Launcher](../content/kick-button.js#L55) | The previous language matcher searched `nav button[aria-label]` for rewards and fell back to the last group in a nav. Rewards is now a link outside the central nav. The launcher uses the visible fixed header's `:scope > nav[data-header-scroll-nav] + div` and an exact, case-insensitive match for Replay 2026 among its visible direct buttons. The rewards link is used only by the timer. |
| [Placement](../content/kick-button.js#L75) | The existing shadow host is a direct sibling before Replay. Position comes from measured row, bar, native boxes and gap. The out-of-flow host does not participate in grid or flex sizing. The logo, hover gear, settings event, storage key and optional statistics switch are retained. The host shrinks or uses the next empty gap when search fills the space. If no 24 px target fits, it stays hidden. |
| [Lifecycle](../content/kick-button.js#L211) | Wait for the existing MAIN-world React commit check before insertion. Reuse the host, clear stale copies and coalesce resize and mutation work. Observe headers and their ancestors for replacements. With no header, look for new header subtrees. Timers back off and stop, and listeners and observers have a shutdown path. |
| Compact and signed-out layouts | Kick omits Replay. The first visible action in the verified action group provides the edge. Compact layouts use the actions in `header[data-mobile-header]` or the empty right slot beside a centred title. A page with no usable header still has settings through the extension popup. |
| [Rewards](../content/kick-rewards-timer.js) and navigation cards | Read the hub link and `section[aria-labelledby="available-crates-title"] article` headings, countdowns and footers. Retain the dialog parser. Match same-origin Events and Rewards hub Drops paths. Position cards below horizontal navigation and close on outside press. Exclude the hub from channel-specific processing. |
| Account and chat | The desktop account trigger beside `[data-testid="kicks-top-nav"]` now supplies the public name. Keep the dashboard path separate. The chat tools recognise the heading and icon buttons inside `#channel-chatroom`. Quick replies, bulk controls and search use the new flowing toolbar. Existing role checks remain in effect. |
| Counts and playback | Replace the old utility-class viewer row with `#channel-content [data-testid="viewer-count"]`. Put counters beside the category and tags in the wrapping title card. Kick's new follower line clipped the old badge. Use the actual occupied width of the left playback controls, since their flex container grows across the unused space. Check hydration before insertion on recordings. |
| Settings and browser differences | Restore focus to the launcher, use the existing compact rail on narrow displays, and focus the popup language choice immediately. Firefox's embedded frame lacks `chrome.tabs`. Its active statistics list now uses extension messaging and a background lookup limited to KickMod statistics tabs. An invalidated settings context stops its polling timer. |

The workspace already contained the 1.2.0 manifest and the new settings shell, player and moderation features. The versioned changelog, README and privacy-page version labels were updated. The privacy policy text, permissions, storage keys, dependency versions and the separate `github-upload` snapshot were left intact. No root `package.json` exists. The PowerShell release scripts use the root manifest. No new dependency was added.

## Chat hover regression

Chrome's Elements panel showed the message body and the floating action bar as separate children of `#chatroom-messages [class~="group/message"]`. The latter was a `div.absolute` with a direct `button[aria-label="Pin"]`, an empty separator div and a direct `button[aria-label="Delete"]`. The separate inline control was labelled **Delete the message**. Kick's new theme gives the floating bar 2 px of padding on each side, rounded corners, a background and an inset shadow. The old rules already hid the buttons, leaving a 4 × 4 px box when the last action disappeared.

[The new CSS](../content/kick-declutter.css#L36) scopes the existing label and title matches to the floating actions. It hides the selected buttons and separator with `display: none !important` and collapses the bar when no other action remains. It uses the original settings attributes, with no new JavaScript, storage, listeners or observers.

Signed-in Chrome was tested on an existing message on the live Kick site while the channel was offline. The pointer stayed over the message while the two real checkboxes were changed in the extension's settings tab. The native hover highlight and inline buttons remained visible in every state. Both settings were restored to their original checked state. No message was sent, pinned or deleted.

| Hide Pin | Hide Delete | Signed-in observation | Playwright reproduction |
| --- | --- | --- | --- |
| Off | Off | Both native actions visible | [54 × 28 px](../.playwright-mcp/kickmod-1.2.0/packed-hover-00.png) |
| On | Off | Only Delete visible | [28 × 28 px](../.playwright-mcp/kickmod-1.2.0/packed-hover-10.png) |
| Off | On | Only Pin visible | [28 × 28 px](../.playwright-mcp/kickmod-1.2.0/packed-hover-01.png) |
| On | On | No floating box or dot | [Before, 4 × 4 px](../.playwright-mcp/kickmod-1.2.0/before-hover-11.png) → [after, 0 × 0 px](../.playwright-mcp/kickmod-1.2.0/packed-hover-11.png) |

The dimensions and linked screenshots are from the controlled [Playwright test](../.playwright-mcp/kickmod-1.2.0/hover-states.cjs). Eight cases failed with the earlier build. All 40 checks passed with the rebuilt Chromium and Opera packages in Chromium. They cover one-action and two-action rows, an additional Reply control, the existing localized labels and title fallback, DOM replacement, hit testing, row geometry and restoring defaults. The three nonempty toolbar screenshots matched the earlier files byte for byte. Firefox 161.0.1 also passed the four-state CSS test and restoration on a controlled row using the installed temporary add-on. Signed-out public Playwright sessions had no moderator actions.

The final archive comparison against the saved pre-fix 1.2.0 builds found exactly two changed files in each ZIP, `content/kick-declutter.css` and the English and Russian changelog in `pages/options/options-updates.js`. The old builds are saved in [pre-hover-fix](../.playwright-mcp/kickmod-1.2.0/pre-hover-fix/).

## Interaction inventory

Playwright ran the unpacked extension in temporary Chromium profiles. All [27 navigation controls](../.playwright-mcp/kickmod-1.2.0/packed-embedded.log) were clicked in the embedded settings window on the live Kick homepage and checked against the selected panel and URL fragment. The window reopened after Escape and closed with its close button. All [41 individually identified switches](../.playwright-mcp/kickmod-1.2.0/hover-switches.log) changed extension storage. The [nine Hide groups and 20 child controls](../.playwright-mcp/kickmod-1.2.0/hover-flows.log) were exercised separately. The table distinguishes control checks from downstream actions.

| Entry or group | Expected action and observed coverage |
| --- | --- |
| Home | Open overview and backup management. Export, empty selection validation, cancel, isolated reset, invalid import and restore passed. The round trip restored 55 values. |
| Chat | Open the first of six chat sections. Group navigation passed. |
| Chat · Style | Seven role switches, name colour switch and both badge switches persisted. Real badge progression and every colour variation were not verified. |
| Chat · Actions | Alt pause and automatic rules switches persisted. No rules were accepted for a real account. |
| Chat · General | Smooth scrolling and character counter switches persisted. Live sending and all smoothness levels were not exercised. |
| Chat · Tools | Search, session stats and retained messages switches persisted. Live search opened, accepted text and closed with Escape. Stats and hover worked. No real moderation event was induced. |
| Chat · Filtering | New-message visibility switch persisted. |
| Chat · Notifications | Mod log and highlighting switches, keywords, usernames, colour, tone picker, sound test control and volume were exercised. Audible output and delivery of a matching live alert were not confirmed. |
| Interface | Open Layout. Group navigation passed. |
| Interface · Layout | Header switch, all Hide groups, expansion, Escape and outside dismissal passed. Live Follow and Subscribe hiding was checked. Actual removal of every conditional chat widget requires the corresponding event. |
| Interface · Following | Sort and pin switches persisted. Real account pinning and ordering still need a signed-in following list. |
| Interface · Trackers | Rewards, Drops and Events settings persisted. The signed-in hub showed a timer. The Events card opened and dismissed on a live page. No claims were made. Personal Drops progress remains unverified. |
| Moderation | Open Statistics. Group navigation passed. |
| Moderation · Statistics | Invalid input, opening a statistics page through the worker, tab activation, filters, sorting, language, channel-switch cancellation and the player dock were exercised. Availability varied by channel and Kick API response. Firefox listed a live channel and its viewer count. Moderation data, user cards and exports with real events remain unverified. |
| Moderation · Quick replies | Add, edit, repeat, move up/down and delete passed. A local moderator toolbar fixture opened and dismissed the preset menu. No messages were sent. |
| Moderation · Command responder | Add, normalise, edit, remove and save cooldown passed. No live command responses were sent. |
| Moderation · Chat | Typing switch persisted. Another moderator receiving the indicator was not tested. |
| Moderation · Defaults | Timeout minutes and both default reasons saved. |
| Moderation · Bulk | Switch and cooldown saved. The local moderator fixture opened and dismissed the panel. No ban or unban was executed. |
| Emotes | Open 7TV. Group navigation passed. |
| Emotes · 7TV | Both switches persisted. Full account-side rendering, insertion and sending were not tested. |
| Player | Open Controls. Group navigation passed. |
| Player · Controls | All three switches persisted. On a live stream 1.25× playback and outside dismissal worked. On a recording all four seek controls changed playback time in the expected direction. The quality chooser listed real options and Escape closed it. No full media download was made. |
| Player · Ads | Switch persisted. End-to-end ad filtering was not measured. |
| Player · Volume | Compressor button and Shift+wheel worked on a live stream. The measured volume changed from 0.50 to 0.55. No signal-quality measurement was made. |
| Hotkeys | Bound and cleared all 58 rows. In an isolated page the same test key was bound to each feature in turn. All 58 toggled and restored their setting. A focused input suppressed the shortcut. |
| Changelog | Each release accordion changed expansion state, including 1.2.0. |
| Shared controls and popup | Settings search, compact rail, all eight languages, popup master switch, language Escape and selection, settings shortcut and outbound tab destinations passed. No store review was posted. The non-modal settings window intentionally stays open on outside click. Dragging, saved position, close, nested Escape and focus return passed in the fixture. |

## Evidence and limits

- **Rebuilt package** — The [refresh and SPA run](../.playwright-mcp/kickmod-1.2.0/updated-spa.log) passed Browse, two categories, history back and two streams. Kick returned HTTP 429 on Search and on two subsequent homepage requests. The [successful retry](../.playwright-mcp/kickmod-1.2.0/geometry-search.log) measured ten viewport widths, opened Search, searched for chess and returned Home in one document. The launcher opened and closed at each step. The signed-in check used Chrome's own UI and Elements panel. Playwright used an isolated signed-out profile.
- **Player and chat** — One channel required age confirmation. The speed and compressor tests timed out there. No age confirmation was submitted. On [another live channel](../.playwright-mcp/kickmod-1.2.0/updated-live.log), chat search, stats hover, Events, speed, outside dismissal, compression, volume and hiding passed. The [recording](../.playwright-mcp/kickmod-1.2.0/updated-vod.log) exposed its quality chooser and passed all four seek checks. The [moderator toolbar test](../.playwright-mcp/kickmod-1.2.0/packed-mod-ui.log) used a controlled page.
- **Console** — The successful embedded navigation, layout, hover, stream and recording checks reported no uncaught page exceptions. Chromium issued a Web Audio autoplay warning on the first modifier key in the shortcut test. All 58 actions toggled and restored in that run and in a [second run after a click](../.playwright-mcp/kickmod-1.2.0/gesture-hotkeys.log), which had no such warning. The site and Firefox also logged third-party telemetry, WebGPU and Remote Settings warnings.
- **Signed-in Chrome** — Native inspection and pointer interaction on Kick confirmed one launcher immediately before Replay, the same native positions in the before and after views, the 1.2.0 dialog, Escape and persistence through Browse and Rewards hub. The automated public profile was signed out. The supplied screenshots alone were not used to infer the hierarchy.
- **Live Chromium** — Initial load, refresh, Browse, Categories, Just Chatting, Grand Theft Auto V, history back, two live channels, Search and Home were exercised. A second run after HTTP 429 completed both stream transitions, search for chess and return to Home in the same document. One hit-testable button was observed at each successful step. The final live stream and VOD scripts recorded no page exceptions.
- **Controlled replacement test** — A local page reproduced the inspected header. Tests delayed the hydration response, added an unrelated Replay occurrence, cloned the row or entire header eight times and replaced it with a compact title bar. One working launcher remained. This checks replacement handling separately from real React hydration. At 1440 px the fixture measured a 48 px target and 12 px gap. Hover and pressed backgrounds reached 10% and 16% white. A deliberately crowded 1024 px fixture used the next free space to avoid search.
- **Responsive comparison** — On the packaged public homepage, 320, 390, 768, 900, 1024, 1152, 1280, 1366, 1440 and 1536 px all had one button, a passing centre hit test, no horizontal overflow and identical native control rectangles with the launcher disabled and enabled. A transient subpixel logo difference during an earlier resize cleared after the native transition settled. Mobile stream views may dedicate the screen to the player. A narrow category transition also showed Kick's own header translated offscreen. The launcher follows the native header.
- **Regression review** — Applied the qa-review interaction and screenshot checks, fix-layout-shift cold recordings, unslop cleanup and a separate read-only review-agent pass over the baseline diff and affected call sites. This workspace has no Git history. The comparison used the pre-edit copy and 1.1.3 ZIP. Existing pre-release defects included cramped settings, popup focus during transitions and extension-context invalidation. The Firefox iframe restriction was found during package testing. No heap leak proof or exhaustive long-session test is claimed.

### Layout measurements

The table gives whole-page load CLS on cold Slow 4G recordings at 1440 px and at 390 px with 4× CPU throttling on mobile. Zero header displacement was checked independently by comparing native rectangles. The page scores include consent banners, changing counts and chat content. Intermediate runs had a React #418 hydration error on a stream and a recording. After the hydration checks, the repeated stream recording and VOD load completed without that error. Some initial requests failed with rate limits, a public rewards redirect produced a site error and a throttled baseline mobile stream renderer stalled. Failed loads are excluded from the comparison.

| Route | Desktop before → after | Mobile before → after |
| --- | --- | --- |
| Home | 0 → 0 | 0.0082 → 0.0544 |
| Browse categories | 0 → 0 | 0 → 0 |
| Just Chatting | 0 → 0 | 0.0691 → 0.0905 |
| Search | 0 → 0 | 0.0718 → 0.0694 |
| Live stream | 0.0059 → 0.0062 | No matched pair |

The packaged mobile stream test timed out twice with Kick's player still loading. After dismissing the consent prompt in the isolated profile, [the cold retry](../.playwright-mcp/kickmod-1.2.0/cold-retry-mobile.png) hydrated successfully on a different channel with whole-page CLS 0.0439 and no page exceptions. The player occupied the top of the screen. The speed control and session stats were visible. No header launcher was added over the player.

Local test evidence is in [the QA directory](../.playwright-mcp/kickmod-1.2.0/). See [native geometry](../.playwright-mcp/kickmod-1.2.0/final-geometry.json), [the Replay fixture](../.playwright-mcp/kickmod-1.2.0/test-replay.png), [before/after recordings](../.playwright-mcp/kickmod-1.2.0/out/layout-shift/compare/), [live stream checks](../.playwright-mcp/kickmod-1.2.0/final-stream-live.log) and [the recording test](../.playwright-mcp/kickmod-1.2.0/final-vod.log). These files are outside all releases.

### Packaging and manual follow-up

1. `powershell -NoProfile -ExecutionPolicy Bypass -File scripts/build-release.ps1` ran all three store packagers. The final build parsed 73 JavaScript files. The [build log](../.playwright-mcp/kickmod-1.2.0/build-final.log) records all three passing checks.
2. `python .playwright-mcp/kickmod-1.2.0/verify.py` tested ZIP CRCs, file counts, exact source bytes, expected manifests, declared resources, local HTML assets, extraction and SHA-256. Each package contained 108 files. A second extraction with .NET matched all 324 files across the three unpacked directories. PowerShell `Get-FileHash -Algorithm SHA256` independently matched every entry in [SHA256SUMS](../SHA256SUMS) and the original 1.1.3 checksums. The versioned and unversioned checksum files match.
3. Chromium used the service worker. Opera retained the literal short name and was loaded in Chromium for a fixture smoke test. Opera itself was unavailable. Firefox 161.0.1 installed its own temporary add-on with the Gecko settings and background script list. The launcher, embedded settings, Chat, Moderation, open statistics, live tab list and dismissal worked after the Firefox fix. Firefox also logged external telemetry and remote settings warnings.
4. Repeat the signed-in header check in Opera and Firefox at the usual zoom levels. Expand Search at narrow widths. Check Following, Drops, badges and emote input with a test account. Use a private test channel with a second moderator for automated replies, typing, chat events, bulk operations and populated logs. Check a permitted recording download, player dock and ad behaviour separately. Live validation and dock loading sometimes failed on offline channels or when the public API failed, although the active-tab and offline paths worked. The ZIP files have not been submitted to any store.
