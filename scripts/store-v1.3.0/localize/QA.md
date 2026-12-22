# KICKMOD 1.3.0 multilingual release checks

[Open package](../KICKMOD_PROMOTIONAL_ASSETS/) · [ZIP](../KICKMOD_PROMOTIONAL_ASSETS.zip) · [SHA-256 manifest](qa/manifest.json) · [Build instructions](README.md)

All eight [registered locales](qa/locales.json) match the eight extension locale folders, with 83 of 83 messages present in each. The Chrome folder for Simplified Chinese is `zh_CN`. The output contains 64 files. ZIP integrity and the SHA-256 of every member were checked against the exported files.

## Review by language

The stills link shows the five final PNGs. The frame sheet shows 30 decoded samples from the exported MP4. The playback sheet has one sample for each second. Each language also has its own video, layout measurements, format checks and preloaded playback log.

| Language | Assets | Visual review | Measurements |
| --- | --- | --- | --- |
| English | [en](../KICKMOD_PROMOTIONAL_ASSETS/en/) · [MP4](../KICKMOD_PROMOTIONAL_ASSETS/en/promotional-video.mp4) | [Stills](qa/en-stills.png) · [Frames](qa/en-decoded.png) · [Playback](work/en/qa/playthrough.jpg) | [Layout](qa/en-layout.json) · [File](qa/en-verified.json) · [Preloaded](qa/en-preloaded.json) |
| Russian | [ru](../KICKMOD_PROMOTIONAL_ASSETS/ru/) · [MP4](../KICKMOD_PROMOTIONAL_ASSETS/ru/promotional-video.mp4) | [Stills](qa/ru-stills.png) · [Frames](qa/ru-decoded.png) · [Playback](work/ru/qa/playthrough.jpg) | [Layout](qa/ru-layout.json) · [File](qa/ru-verified.json) · [Preloaded](qa/ru-preloaded.json) |
| Turkish | [tr](../KICKMOD_PROMOTIONAL_ASSETS/tr/) · [MP4](../KICKMOD_PROMOTIONAL_ASSETS/tr/promotional-video.mp4) | [Stills](qa/tr-stills.png) · [Frames](qa/tr-decoded.png) · [Playback](work/tr/qa/playthrough.jpg) | [Layout](qa/tr-layout.json) · [File](qa/tr-verified.json) · [Preloaded](qa/tr-preloaded.json) |
| Simplified Chinese | [zh_CN](../KICKMOD_PROMOTIONAL_ASSETS/zh_CN/) · [MP4](../KICKMOD_PROMOTIONAL_ASSETS/zh_CN/promotional-video.mp4) | [Stills](qa/zh_CN-stills.png) · [Frames](qa/zh_CN-decoded.png) · [Playback](work/zh_CN/qa/playthrough.jpg) | [Layout](qa/zh_CN-layout.json) · [File](qa/zh_CN-verified.json) · [Preloaded](qa/zh_CN-preloaded.json) |
| Japanese | [ja](../KICKMOD_PROMOTIONAL_ASSETS/ja/) · [MP4](../KICKMOD_PROMOTIONAL_ASSETS/ja/promotional-video.mp4) | [Stills](qa/ja-stills.png) · [Frames](qa/ja-decoded.png) · [Playback](work/ja/qa/playthrough.jpg) | [Layout](qa/ja-layout.json) · [File](qa/ja-verified.json) · [Preloaded](qa/ja-preloaded.json) |
| Spanish | [es](../KICKMOD_PROMOTIONAL_ASSETS/es/) · [MP4](../KICKMOD_PROMOTIONAL_ASSETS/es/promotional-video.mp4) | [Stills](qa/es-stills.png) · [Frames](qa/es-decoded.png) · [Playback](work/es/qa/playthrough.jpg) | [Layout](qa/es-layout.json) · [File](qa/es-verified.json) · [Preloaded](qa/es-preloaded.json) |
| Arabic | [ar](../KICKMOD_PROMOTIONAL_ASSETS/ar/) · [MP4](../KICKMOD_PROMOTIONAL_ASSETS/ar/promotional-video.mp4) | [Stills](qa/ar-stills.png) · [Frames](qa/ar-decoded.png) · [Playback](work/ar/qa/playthrough.jpg) | [Layout](qa/ar-layout.json) · [File](qa/ar-verified.json) · [Preloaded](qa/ar-preloaded.json) |
| Polish | [pl](../KICKMOD_PROMOTIONAL_ASSETS/pl/) · [MP4](../KICKMOD_PROMOTIONAL_ASSETS/pl/promotional-video.mp4) | [Stills](qa/pl-stills.png) · [Frames](qa/pl-decoded.png) · [Playback](work/pl/qa/playthrough.jpg) | [Layout](qa/pl-layout.json) · [File](qa/pl-verified.json) · [Preloaded](qa/pl-preloaded.json) |

## Banners and localization

- Each language includes five 1280 × 800 RGB PNG banners. The logo and version appear together on banner 01 only. The separate 440 × 280 and 1400 × 560 store tiles contain the unchanged brand art.
- [See the eight message crops at 1:1](qa/messages.png) in the table order above. Each 7TV row uses the same transparency treatment as the film. Recomposition over the original chat background reproduced the captured RGB channels exactly. The username, moderator styling, badge and `peepoHappy` remain intact.
- The Russian video and banners 01, 03, 04 and 05 match the approved files byte for byte. Only banner 02 needed a change in that set.
- Promotional and demonstration text was checked against extension terminology and the localized captures. Arabic uses right-to-left copy and controls. Arabic, Japanese and Chinese use fonts with native glyphs. Longer labels required line breaks and proportional fitting, including wider dashboard captures in Spanish and Polish and extra label height in Turkish. Translated typing uses the same time window, with the number of input states matching each phrase.

## Video and audio

- Every MP4 is 1920 × 1080 at 60 fps, H.264 High, BT.709, 4:2:0 and 40.000 seconds. All 2,400 decoded frames per file have consecutive timestamps at 1/60 s. The timeline checks matched for section opacity, ALT scroll, background motion and player movement. All 13 pointer targets were checked per language. No overflow or missing images were detected.
- The intro begins at 0 s, statistics at 0.8 s, 7TV at 6.5 s, ALT at 12.5 s, viewing tools at 17.5 s, badges at 32.5 s and the closing CTA at 36.5 s.
- Each translated MP4 contains the master’s AAC-LC stereo stream at 48 kHz. Every packet, timestamp and decoded PCM checksum matches. Each browser playback ran through 40 seconds with measured audio in all 40 one-second intervals and zero corrupt frames.
- During simultaneous playback with audio analysis and contact sheet capture, Chromium reported 1–3 display drops per run, including the unchanged Russian master. In a separate preloaded pass seven languages showed none. The [English paired run](qa/en-paired.json) logged a single startup drop at 0.009 s. The standalone English replay then completed without drops. Every file passed a full-speed preloaded playback with zero dropped or corrupt frames. No edits to the media were needed.
