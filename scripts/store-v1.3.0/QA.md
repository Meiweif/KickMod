# KickMod v1.3.0 · Store artwork checks

**Passed.** Five banners and one 40-second promo. The product views come from the current Kick chat renderer and the installed extension. Test chat traffic, badges and moderation events were staged in an isolated browser. No messages or actions reached a public chat.

## Render and motion

- All five RGB PNGs measure 1280 × 800. The three website typefaces loaded, the images decoded, and the headlines and captions stayed inside the canvas without touching the captures.
- The MP4 contains 2,400 frames at 60 fps, 1920 × 1080, H.264 and yuv420p. FFmpeg decoded it in full. Fifteen decoded samples matched their source renders within 1.58 levels out of 255 at worst, measured as the mean absolute channel difference at half resolution.
- The timeline sweep checked all 2,400 frames. Product UI stays out of the first three and last five seconds. The Alt scene is confined to 3–7 seconds. The pause indicator appears on frames 245–370 inclusive. During capture, six messages arrived with the transcript stationary at 869 px. Releasing Alt advanced it to 1,061 px.
- Checked twenty frames around the cuts, pause, release and new messages. The final timeline clears the outgoing headline before its replacement and clips incoming notices to the new row. The chat header and composer stay in place. The two 7TV click targets match the captured button and emote centers within one CSS pixel.
- Local playback in headless Chromium averaged 60.00 fps over 40.015 seconds. The 95th-percentile frame interval was 16.7 ms. There were no intervals above 25 ms, long tasks or layout shifts on this machine.
- Verified the offline HTML player, play and pause, arrow keys, seeking, chapter selection, replay and reduced-motion states. The offline file and editable preview both use the same captures and timeline.

[Banner overview](out/overview.png) · [Decoded video samples](qa/decoded.png) · [Transition frames](qa/cuts.png) · [Frame checks](qa/report.json) · [Playback timing](qa/playback.json)

## Cold loads

Recorded all six surfaces at both 1440 × 900 and 390 × 844 before and after the final motion and crop refinements. Cache was disabled, the connection was throttled, and phone runs used 4× CPU throttling. All 12 final cases measured zero layout shift, zero horizontal overflow and no console errors.

| Comparison | Desktop | Phone |
| --- | --- | --- |
| Player | [1440 px](qa/compare/preview-1440.mp4) | [390 px](qa/compare/preview-390.mp4) |
| Hero | [1440 px](qa/compare/banner-1-1440.mp4) | [390 px](qa/compare/banner-1-390.mp4) |
| Hold Alt | [1440 px](qa/compare/banner-2-1440.mp4) | [390 px](qa/compare/banner-2-390.mp4) |
| 7TV picker | [1440 px](qa/compare/banner-3-1440.mp4) | [390 px](qa/compare/banner-3-390.mp4) |
| Moderation | [1440 px](qa/compare/banner-4-1440.mp4) | [390 px](qa/compare/banner-4-390.mp4) |
| Keyword highlights | [1440 px](qa/compare/banner-5-1440.mp4) | [390 px](qa/compare/banner-5-390.mp4) |

[Before](qa/before/report.json) · [After](qa/after/report.json) · [Desktop player](qa/player-1440.png) · [Phone player](qa/player-390.png)
