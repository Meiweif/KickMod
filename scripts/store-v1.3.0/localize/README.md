# KICKMOD 1.3.0 multilingual promo

[Delivery folder](../KICKMOD_PROMOTIONAL_ASSETS/) · [Verified ZIP](../KICKMOD_PROMOTIONAL_ASSETS.zip) · [Verification report](QA.md)

## Sources

- `project.mjs` reads the language registry, compares the Chrome locale folders and checks the approved Russian MP4 against its original SHA-256. The internal language `zh` maps to the Chrome directory `zh_CN`.
- `copy.mjs` holds the translated promotional copy. Vertical bars set line breaks and paired asterisks mark green text. `lines.mjs` contains the localized demonstration chat, quick replies and commands.
- `ui.mjs` and `chat.mjs` adapt the existing capture scripts inside `work/<locale>/`. They use the actual extension, the original demonstration data and localized chat. The leaderboard selector is normalized in the disposable capture page so a translated accessible label does not shift the chat. The extension and original master files stay untouched.
- `compose.mjs`, `language.css` and `fit.js` prepare localized copies of the approved design. Both the banner and film use `emoteRowFilm.png`. The original [prepareRow](../ru/prepare.mjs) removes the flat chat screenshot backing and retains the moderator tint, badge, text and emote. The original Russian version uses the existing film image directly.
- `build.mjs` reuses the original renderer and retrieves the AAC stream from the approved MP4 without transcoding. It copies the entire approved movie for Russian. `batch.mjs` runs batches and saves separate logs per locale.
- `check-layout.mjs`, `verify.mjs`, `proof.mjs`, `replay.mjs` and `preload.mjs` cover layout, scene timing, decoded frames, file formats, sound and playback. `pack.py` checks each file against the verification logs, checks the archive CRCs and hashes every extracted member. The archive contains only publication assets.

## Reproduce from the saved captures

Run from this directory on the rendering host with the project's Node dependencies, Playwright Chromium, FFmpeg, ffprobe and Python 3. Use the same fonts with Arabic, Japanese, Chinese and extended Latin support. The following commands refresh the multilingual output and diagnostics. The packer checks an existing ZIP in place. To make a different release, retain the previous ZIP under a separate versioned name first.

```powershell
$locales = 'ru','en','ar','es','ja','pl','tr','zh_CN'
node batch.mjs build 3 samples @locales
node batch.mjs build 2 video
node batch.mjs check-layout 3 check @locales
node batch.mjs verify 3 final @locales
node proof.mjs
node batch.mjs replay 2 play @locales
node batch.mjs preload 2 pretest @locales
python pack.py
```

With no locale arguments the batch runner targets only the seven translated versions. To refresh the underlying captures, run the following before building. This is optional and requires access to the public Kick site for the chat capture. Website changes can affect subsequent captures.

```powershell
node batch.mjs ui 3 extension
node batch.mjs ui 3 viewer
node batch.mjs chat 2 chat
```
