/*
 * Adblock switch for Kick's live streams and VODs: the isolated-world half of
 * content/kick-adblock-page.js.
 *
 * Kick stitches its ads into the stream on the server, so they are not skipped in the page at
 * all: the page script hands Kick's player the ad-free stream address in Kick's own API answers
 * (see that file). This half only
 *  - keeps the page script's switch, localStorage["kickmod:adblock"] = "1" / "0" on kick.com, in
 *    step with KickMod's setting (the page world cannot read chrome.storage; localStorage is
 *    synchronous, so the very first playback request of a page load already knows the setting);
 *  - shows "Ad skipped" on the player when the page script reports that a VOD Kick sent really
 *    had an ad stitched in and the clean one is playing instead (the "kickmod:ad-skipped" event,
 *    once per video; ad-free videos stay silent);
 *  - as a fallback, watches the player for an ad that got through anyway (Kick's own "Ad 1 of 1"
 *    label on the player): the video is muted while that label shows, its sound comes back as it
 *    was when the label goes, and a short note says so. The address swap by itself happens on most
 *    stream loads, ad or not, and is silent.
 *
 * The ad video itself is not hidden or skipped: it is part of the stream, and touching the video
 * freezes Kick's player. No element of Kick's is hidden or resized. No requests, no cookies.
 */
KickModRuntime.mount((life) => {
  const { setTimeout, setInterval, clearInterval, requestAnimationFrame } = life;
  if (globalThis.__kickmodAdblock) {
    return;
  }
  life.provide("__kickmodAdblock", true);

  const SETTING_KEY = "kickmod:adblock";
  const LANG_KEY = "kickmod:lang";
  const PAGE_FLAG_KEY = "kickmod:adblock"; // in kick.com's localStorage, read by the page script
  const NOTE_ATTR = "data-kickmod-ad-note";
  const CONTENT_VIDEO = "#video-player";
  const NOTE_MS = 2600;
  const NOTE_AGAIN_MS = 5000;
  const AD_CHECK_MS = 1000;
  // Kick's label over a playing ad: "Ad 1 of 2", "Реклама 1 из 2", "Anuncio 1 de 2", "広告 1/2"...
  const AD_LABEL = /^\s*(ad|ads|advertisement|реклама|reklam|reklama|anuncio|publicidad|広告|广告|廣告|إعلان)\s*[:·•-]?\s*\d+\s*(of|из|de|\/|z|中的|の)\s*\d+\s*$/i;

  const SKIPPED_EVENT = "kickmod:ad-skipped"; // sent by the page script, once per VOD with an ad
  const PLAYER_WAIT_MS = 15000; // how long a "skipped" note waits for the player to appear
  const PLAYER_POLL_MS = 500;

  const TEXT = {
    en: { muted: "Ad muted", skipped: "Ad skipped" },
    ru: { muted: "Реклама: звук выключен", skipped: "Реклама пропущена" },
    tr: { muted: "Reklamın sesi kapatıldı", skipped: "Reklam atlandı" },
    zh: { muted: "广告已静音", skipped: "已跳过广告" },
    ja: { muted: "広告をミュートしました", skipped: "広告をスキップしました" },
    es: { muted: "Anuncio silenciado", skipped: "Anuncio omitido" },
    ar: { muted: "تم كتم صوت الإعلان", skipped: "تم تخطي الإعلان" },
    pl: { muted: "Reklama wyciszona", skipped: "Reklama pominięta" }
  };

  const NOTE_STYLE = `
    :host { all: initial; }
    .note {
      position: absolute; top: 12px; left: 12px;
      display: flex; align-items: center; gap: 6px; padding: 5px 10px 5px 8px;
      border-radius: 6px; background: rgba(11, 14, 17, .82); color: #f4f6f8;
      font: 600 12px/16px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      box-shadow: 0 4px 14px rgba(0, 0, 0, .35); pointer-events: none;
      opacity: 0; transform: translateY(-4px); transition: opacity .18s ease, transform .18s ease;
    }
    .note.show { opacity: 1; transform: none; }
    .dot { width: 6px; height: 6px; border-radius: 50%; background: #53fc18; }
  `;

  let on = false;
  let lang = "en";
  let noteAt = 0;

  const alive = () => life.active && Boolean(globalThis.chrome?.runtime?.id);
  // a region-restricted / 403 page has no player: the watchers rest there (kick-page-state.js)
  const restricted = () => globalThis.KickModPageState?.blocked === true;

  // ---------- the page script's switch ----------
  function writePageFlag() {
    try {
      localStorage.setItem(PAGE_FLAG_KEY, on ? "1" : "0");
    } catch {
      /* storage blocked: the page script reads that as off */
    }
  }

  // ---------- the note ----------
  /** The player box: the content video's positioned parent of a fair size. */
  function playerBox() {
    const video = document.querySelector(CONTENT_VIDEO) || document.querySelector("video");
    for (let node = video?.parentElement, depth = 0; node && node !== document.body && depth < 8; node = node.parentElement, depth += 1) {
      const box = node.getBoundingClientRect();
      if (box.width >= 200 && box.height >= 120 && getComputedStyle(node).position !== "static") {
        return node;
      }
    }
    return null;
  }

  function drawNote(player, kind) {
    player.querySelector(`[${NOTE_ATTR}]`)?.remove();
    const host = document.createElement("span");
    host.setAttribute(NOTE_ATTR, "");
    host.style.cssText = "position:absolute;inset:0;pointer-events:none;display:block;z-index:2147483000;";
    const shadow = host.attachShadow({ mode: "open" });
    const style = document.createElement("style");
    style.textContent = NOTE_STYLE;
    const note = document.createElement("div");
    note.className = "note";
    note.setAttribute("role", "status");
    const dot = document.createElement("span");
    dot.className = "dot";
    note.append(dot, document.createTextNode((TEXT[lang] || TEXT.en)[kind]));
    shadow.append(style, note);
    player.appendChild(host);
    requestAnimationFrame(() => note.classList.add("show"));
    setTimeout(() => {
      note.classList.remove("show");
      setTimeout(() => host.remove(), 250);
    }, NOTE_MS);
  }

  function showNote(player, kind = "muted") {
    const now = Date.now();
    if (now - noteAt < NOTE_AGAIN_MS) {
      return;
    }
    noteAt = now;
    drawNote(player, kind);
  }

  // ---------- an ad removed before playback (VOD) ----------
  let skipWait = 0;

  /**
   * The page script found that the video Kick sent had an ad stitched in and KickMod played the
   * clean one instead. The player may not be on the page yet: the note waits for it a little.
   */
  function onAdSkipped() {
    if (!on || !alive() || restricted()) {
      return;
    }
    clearInterval(skipWait);
    const until = Date.now() + PLAYER_WAIT_MS;
    const tryShow = () => {
      const player = on && !restricted() ? playerBox() : null;
      if (player) {
        clearInterval(skipWait);
        skipWait = 0;
        showNote(player, "skipped");
      } else if (Date.now() > until || !on || restricted()) {
        clearInterval(skipWait);
        skipWait = 0;
      }
    };
    skipWait = setInterval(tryShow, PLAYER_POLL_MS);
    tryShow();
  }

  life.listen(document, SKIPPED_EVENT, onAdSkipped);

  // ---------- the fallback: an ad that got through ----------
  let muted = null; // { video, wasMuted, userUnmuted } while we hold an ad's sound down
  let adTimer = 0;

  /** Kick's ad label in the player: a short text of its own, never one of ours. */
  function adShowing(player) {
    for (const element of player.querySelectorAll("span, div, p")) {
      if (element.childElementCount === 0 && element.textContent.length <= 32 && !element.closest(`[${NOTE_ATTR}]`) && AD_LABEL.test(element.textContent)) {
        return element.getClientRects().length > 0; // drawn, not a hidden leftover
      }
    }
    return false;
  }

  function onVolume() {
    // you turned the ad's sound back on yourself: left alone until it ends
    if (muted && !muted.video.muted) {
      muted.userUnmuted = true;
    }
  }

  function release() {
    if (!muted) {
      return;
    }
    const { video, wasMuted, userUnmuted } = muted;
    muted = null;
    video.removeEventListener("volumechange", onVolume);
    if (!userUnmuted && video.isConnected && video.muted !== wasMuted) {
      video.muted = wasMuted;
    }
  }

  function checkAd() {
    if (!alive()) {
      // the extension was reloaded or updated: this copy stops for good
      clearInterval(adTimer);
      adTimer = 0;
      on = false;
      release();
      return;
    }
    const player = on ? playerBox() : null;
    const video = player?.querySelector(CONTENT_VIDEO) || player?.querySelector("video");
    if (!player || !video || !adShowing(player)) {
      release();
      return;
    }
    if (muted?.video === video) {
      return;
    }
    release();
    muted = { video, wasMuted: video.muted, userUnmuted: false };
    video.addEventListener("volumechange", onVolume);
    if (!video.muted) {
      video.muted = true;
    }
    showNote(player);
  }

  function watchAds() {
    const want = on && !restricted();
    if (want && !adTimer) {
      adTimer = setInterval(checkAd, AD_CHECK_MS);
    } else if (!want && adTimer) {
      clearInterval(adTimer);
      adTimer = 0;
      release();
    }
  }

  // ---------- the setting ----------
  const resolveLang = (code) => {
    const short = String(code || "").toLowerCase().slice(0, 2);
    return TEXT[short] ? short : "en";
  };

  globalThis.KickModPageState?.onChange(() => watchAds());

  chrome.storage.local
    .get([SETTING_KEY, LANG_KEY])
    .then((data) => {
      if (!life.active) return;
      lang = resolveLang(data[LANG_KEY] || navigator.language);
      on = data[SETTING_KEY] === true;
      writePageFlag();
      watchAds();
    })
    .catch(() => {});

  life.changes((changes, area) => {
    if (area !== "local" || !alive()) {
      return;
    }
    if (changes[LANG_KEY]) {
      lang = resolveLang(changes[LANG_KEY].newValue || navigator.language);
    }
    if (changes[SETTING_KEY]) {
      on = changes[SETTING_KEY].newValue === true;
      writePageFlag(); // read on every request: the next stream or VOD opened follows it
      watchAds();
    }
  });

  return () => {
    release();
    document.querySelectorAll("[" + NOTE_ATTR + "]").forEach((el) => el.remove());
  };
});
