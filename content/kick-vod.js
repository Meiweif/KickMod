/*
 * "Download VOD": a button beside Follow / Subscribe on a recorded video's page (never on a live
 * stream). It opens a small dropdown right under itself (no overlay: the page stays as it is) that
 * lists the video's qualities from its HLS playlist, with the length, an estimated size
 * (BANDWIDTH x length) and the file format, and downloads the chosen one in the browser: segment
 * by segment, with progress, speed, time left and Cancel. No server of KickMod's or anyone else's
 * is involved, and nothing is sent but plain public GET requests with credentials: "omit".
 *
 * Where the playlist comes from: Kick's player (Amazon IVS) runs in a Web Worker, so the page never
 * sees it load the playlist. Kick's own VOD answer names it, and content/kick-adblock-page.js hands
 * that address over for the page it belongs to ("kickmod:vod-manifest"): the plain origin
 * recording on stream.kick.com is tried first, then Kick's ad-stitching address (keeping only the
 * recording's own segments, so no ad ends up in the file). Playlists the page itself loaded
 * (resource timing) are a last fallback. Only URLs are passed along; no login, cookie or token.
 *
 * Container: Kick's recordings are MPEG-TS segments, saved as one .ts file exactly as streamed (no
 * remuxing). Only a recording made of fragmented MP4 (#EXT-X-MAP) is saved as .mp4, because joining
 * its pieces already is a valid MP4 file.
 */
KickModRuntime.mount((life) => {
  const { setTimeout, clearTimeout, setInterval, clearInterval, requestAnimationFrame, cancelAnimationFrame } = life;
  if (window.top !== window || globalThis.__kickmodVod) {
    return;
  }
  life.provide("__kickmodVod", true);

  const SETTING_KEY = "kickmod:vodDownload";
  const LANG_KEY = "kickmod:lang";
  const BUTTON_ATTR = "data-kickmod-vod";
  const MODAL_ATTR = "data-kickmod-vod-modal";
  const CHANNEL_BUTTONS = '[data-testid="sub-button"], [data-testid="follow-button"], [data-testid="unfollow-button"]';
  const PARALLEL = 4; // segments fetched at once
  const AHEAD = 12; // segments kept in memory ahead of the file at most
  const RETRIES = 3;
  const GREEN = "#53fc18";

  let enabled = true;
  let lang = "en";
  let observer = null;
  let perfObserver = null;
  let frame = 0;
  let aliveTimer = 0;
  let modal = null; // the dialog's host
  let job = null; // the download in progress: { abort, progress, ... }
  const seen = []; // { url, at } playlists the page loaded, newest last
  let pageAt = Date.now();
  let lastPath = location.pathname;
  const sourceCache = new Map(); // pathname -> resolved stream
  const MANIFEST_EVENT = "kickmod:vod-manifest"; // from content/kick-adblock-page.js
  const MANIFEST_ATTR = "data-kickmod-vod-manifest";
  const MANIFEST_WAIT_MS = 6000; // a player still starting gets this long to ask Kick for its playlist
  const reported = new Map(); // pathname -> { manifest, origin } Kick gave the player on that page
  const BUTTON_BG = "rgb(58, 61, 67)"; // the button's own colour; the dropdown uses exactly this

  const alive = () => life.active && Boolean(globalThis.chrome?.runtime?.id);
  const text = (key, vars) => KickModText.get(lang, key, vars);
  const visible = (element) => element.getClientRects().length > 0;
  const findVideo = () => document.getElementById("video-player") || document.querySelector("video");

  /** A recorded video's page: /<channel>/videos/<id>, /video/<id> or /videos/<id>. */
  function vodId() {
    return vodIdOf(location.pathname);
  }

  function vodIdOf(path) {
    const match = path.match(/^\/(?:[\w.-]+\/videos|videos?)\/([\w-]{8,})\/?$/i);
    return match ? match[1] : null;
  }

  const isLive = () => findVideo()?.duration === Infinity;

  // ---------------------------------------------------------------- finding the playlist

  function remember(entries) {
    entries.forEach((entry) => {
      if (/\.m3u8(\?|$)/i.test(entry.name)) {
        seen.push({ url: entry.name, at: performance.timeOrigin + entry.startTime });
      }
    });
    if (seen.length > 80) {
      seen.splice(0, seen.length - 80);
    }
  }

  function watchPlaylists() {
    try {
      remember(performance.getEntriesByType("resource"));
      perfObserver = new PerformanceObserver((list) => remember(list.getEntries()));
      perfObserver.observe({ type: "resource", buffered: false });
    } catch {
      /* no resource timing here: the dialog will say the stream wasn't found */
    }
  }

  /** A failure to read a playlist: kind "gone" (removed, private, expired), "busy" (try again), "bad" (not a usable playlist), "locked" (encrypted). */
  class PlaylistError extends Error {
    constructor(kind, detail) {
      super(detail || kind);
      this.kind = kind;
    }
  }

  /** An HLS playlist's text, or a PlaylistError saying why not. */
  async function getPlaylist(url, signal) {
    let res;
    try {
      res = await fetch(url, { credentials: "omit", signal });
    } catch (error) {
      if (signal?.aborted) {
        throw error;
      }
      throw new PlaylistError("busy", error?.message || "network error");
    }
    if (!res.ok) {
      throw new PlaylistError([401, 403, 404, 410].includes(res.status) ? "gone" : "busy", `HTTP ${res.status}`);
    }
    const body = (await res.text()).replace(/^\uFEFF/, "");
    if (!body.trimStart().startsWith("#EXTM3U")) {
      throw new PlaylistError("bad", "not an HLS playlist");
    }
    return body;
  }

  function takeReport(raw) {
    try {
      const data = JSON.parse(raw);
      if (typeof data?.path === "string" && typeof data.manifest === "string" && /^https:\/\//i.test(data.manifest)) {
        reported.set(data.path, { manifest: data.manifest, origin: /^https:\/\//i.test(data.origin || "") ? data.origin : "" });
        sourceCache.delete(vodIdOf(data.path)); // a new answer for that page: read it again
      }
    } catch {
      /* not ours: ignore */
    }
  }

  const onManifest = (event) => typeof event.detail === "string" && takeReport(event.detail);

  function watchManifests() {
    const current = document.documentElement.getAttribute(MANIFEST_ATTR);
    if (current) {
      takeReport(current);
    }
    life.listen(document, MANIFEST_EVENT, onManifest);
  }

  /** The playlist Kick gave the player on this page; waits a moment for a player still starting. */
  function reportedFor(path, signal) {
    if (reported.has(path)) {
      return Promise.resolve(reported.get(path));
    }
    return new Promise((resolve) => {
      const done = () => {
        clearTimeout(timer);
        document.removeEventListener(MANIFEST_EVENT, check);
        resolve(reported.get(path) || null);
      };
      const check = () => reported.has(path) && done();
      const timer = setTimeout(done, MANIFEST_WAIT_MS);
      life.listen(document, MANIFEST_EVENT, check); // after onManifest, so the map is filled
      signal?.addEventListener("abort", done, { once: true });
    });
  }

  /** Attributes of a #EXT-X-...: line. */
  function attrs(line) {
    const out = {};
    const body = line.slice(line.indexOf(":") + 1);
    for (const match of body.matchAll(/([A-Z0-9-]+)=("[^"]*"|[^,]*)/g)) {
      out[match[1]] = match[2].replace(/^"|"$/g, "");
    }
    return out;
  }

  /** A master playlist's variants: { name, resolution, bandwidth, uri, audioOnly }. */
  function parseMaster(body, base) {
    const lines = body.split(/\r?\n/).map((line) => line.trim());
    const names = {};
    lines.filter((line) => line.startsWith("#EXT-X-MEDIA:")).forEach((line) => {
      const a = attrs(line);
      if (a.TYPE === "VIDEO" && a["GROUP-ID"]) {
        names[a["GROUP-ID"]] = a.NAME;
      }
    });
    const variants = [];
    lines.forEach((line, index) => {
      if (!line.startsWith("#EXT-X-STREAM-INF:")) {
        return;
      }
      const a = attrs(line);
      const uri = lines.slice(index + 1).find((next) => next && !next.startsWith("#"));
      if (!uri) {
        return;
      }
      const folder = uri.split("?")[0].split("/").slice(-2, -1)[0] || "";
      const audioOnly = /audio/i.test(folder) || (a.CODECS && !/avc|hvc|hev|av01|vp0/i.test(a.CODECS) && !a.RESOLUTION);
      const name = audioOnly ? "audio" : a.VIDEO && /^\d+p\d*$/.test(a.VIDEO) ? a.VIDEO : /^\d+p\d*$/.test(folder) ? folder : names[a.VIDEO] || a.RESOLUTION || folder;
      variants.push({
        name,
        audioOnly,
        resolution: a.RESOLUTION ? a.RESOLUTION.replace("x", "×") : "",
        bandwidth: Number(a["AVERAGE-BANDWIDTH"] || a.BANDWIDTH) || 0,
        uri: new URL(uri, base).href
      });
    });
    const unique = new Map(variants.map((variant) => [variant.uri, variant]));
    return [...unique.values()].sort((a, b) => b.bandwidth - a.bandwidth);
  }

  /** A media playlist's segments: { segments: [{ url, duration }], map, encrypted, total }. */
  function parseMedia(body, base) {
    const lines = body.split(/\r?\n/).map((line) => line.trim());
    const segments = [];
    let duration = 0;
    let map = null;
    let encrypted = false;
    let total = 0;
    lines.forEach((line) => {
      if (line.startsWith("#EXTINF:")) {
        duration = parseFloat(line.slice(8)) || 0;
      } else if (line.startsWith("#EXT-X-MAP:")) {
        map = new URL(attrs(line).URI, base).href;
      } else if (line.startsWith("#EXT-X-KEY:")) {
        encrypted ||= attrs(line).METHOD && attrs(line).METHOD !== "NONE";
      } else if (line.startsWith("#EXT-X-TWITCH-TOTAL-SECS:")) {
        total = parseFloat(line.split(":")[1]) || 0;
      } else if (line && !line.startsWith("#")) {
        segments.push({ url: new URL(line, base).href, duration });
        duration = 0;
      }
    });
    return { segments, map, encrypted, total };
  }

  /** "https://stream.kick.com/.../media/hls/" from a segment's address. */
  const recordingBase = (url) => url.match(/^(https:\/\/[^/]+\/.+\/media\/hls\/)[^/]+\/[^/?]+\.(?:ts|m4s|mp4|aac)(?:\?|$)/i)?.[1] || null;

  /**
   * One playlist read as this video's stream: { variants, duration, only, fmp4 } where only = the
   * host of the recording's segments (when ads are stitched in). `trusted`: Kick named it for this
   * page, so its length need not be checked against the player's.
   */
  async function readStream(url, want, trusted, signal) {
    const body = await getPlaylist(url, signal);
    let variants = /#EXT-X-STREAM-INF/.test(body) ? parseMaster(body, url) : [];
    let mediaUrl = variants[0]?.uri || (/#EXTINF/.test(body) ? url : null);
    if (!mediaUrl) {
      throw new PlaylistError("bad", "no variants");
    }
    const mediaBody = mediaUrl === url ? body : await getPlaylist(mediaUrl, signal);
    const media = parseMedia(mediaBody, mediaUrl);
    if (media.encrypted) {
      throw new PlaylistError("locked", "encrypted stream");
    }
    if (!media.segments.length) {
      throw new PlaylistError("bad", "empty playlist");
    }
    const first = media.segments.find((segment) => recordingBase(segment.url));
    const base = first && recordingBase(first.url);
    let only = null;
    // prefer the plain recording beside the segments: the same video without stitched-in ads
    if (base && !url.startsWith(base)) {
      try {
        const plainUrl = `${base}master.m3u8`;
        const plain = parseMaster(await getPlaylist(plainUrl, signal), plainUrl);
        if (plain.length) {
          variants = plain;
          mediaUrl = plain[0].uri;
        }
      } catch (error) {
        if (signal?.aborted) {
          throw error;
        }
        only = new URL(base).host; // keep the stitched playlist, but only the recording's segments
      }
    }
    if (!variants.length) {
      // a single media playlist: one quality, named by its folder ("1080p60") when it has one
      const folder = mediaUrl.split("?")[0].split("/").slice(-2, -1)[0] || "";
      variants = [{ name: /^\d+p\d*$/i.test(folder) ? folder : text("vodSource"), audioOnly: false, resolution: "", bandwidth: 0, uri: mediaUrl }];
    }
    let duration = media.total;
    if (mediaUrl !== variants[0].uri || !duration) {
      const check = variants[0].uri === mediaUrl ? media : parseMedia(await getPlaylist(variants[0].uri, signal), variants[0].uri);
      duration = check.total || check.segments.filter((s) => !only || new URL(s.url).host === only).reduce((sum, s) => sum + s.duration, 0);
    }
    duration ||= want;
    // a playlist of another video (opened earlier in this tab) does not match this one's length
    if (!trusted && want && duration && Math.abs(duration - want) > Math.max(30, want * 0.02)) {
      return null;
    }
    return { variants, duration, only, fmp4: Boolean(media.map) };
  }

  /** The video's stream, null when no playlist was found, or the PlaylistError of the best one. */
  async function resolveStream(signal) {
    const id = vodId();
    const cached = sourceCache.get(id);
    if (cached) {
      return cached;
    }
    const want = Number.isFinite(findVideo()?.duration) ? findVideo().duration : 0;
    const report = await reportedFor(location.pathname, signal);
    if (signal?.aborted) {
      throw new DOMException("cancelled", "AbortError");
    }
    const candidates = [];
    if (report) {
      [report.origin, report.manifest].filter(Boolean).forEach((url) => candidates.push({ url, trusted: true }));
    }
    // the old way, last: playlists the page itself loaded, the ones since this page opened first
    [...seen]
      .reverse()
      .sort((a, b) => Number(b.at >= pageAt - 2000) - Number(a.at >= pageAt - 2000))
      .forEach(({ url }) => candidates.push({ url, trusted: false }));
    const tried = new Set();
    let failure = null;
    for (const { url, trusted } of candidates) {
      const key = url.split("?")[0];
      if (tried.has(key)) {
        continue;
      }
      tried.add(key);
      try {
        const stream = await readStream(url, want, trusted, signal);
        if (stream) {
          sourceCache.set(id, stream);
          return stream;
        }
      } catch (error) {
        if (signal?.aborted) {
          throw error;
        }
        // keep the reason from Kick's own playlist over one from an older, unrelated one
        if (trusted ? !failure?.trusted : !failure) {
          failure = { error, trusted };
        }
      }
    }
    if (failure) {
      throw failure.error;
    }
    return null;
  }

  // ---------------------------------------------------------------- formatting

  const clock = (seconds) => {
    const s = Math.max(0, Math.round(seconds));
    return [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60].map((n) => String(n).padStart(2, "0")).join(":");
  };

  function bytes(n) {
    const units = ["B", "KB", "MB", "GB", "TB"];
    let value = n;
    let unit = 0;
    while (value >= 1024 && unit < units.length - 1) {
      value /= 1024;
      unit += 1;
    }
    return `${value >= 100 || unit === 0 ? Math.round(value) : value.toFixed(value >= 10 ? 1 : 2)} ${units[unit]}`;
  }

  const qualityName = (variant) => (variant.audioOnly ? text("vodAudioOnly") : variant.name);

  function fileName(variant, ext) {
    const channel = location.pathname.split("/")[1] || "kick";
    const title = (document.querySelector('[data-testid="livestream-title"]')?.textContent || "").trim();
    const safe = (value) => value.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 80);
    const parts = [safe(channel), safe(title), variant.audioOnly ? "audio" : variant.name].filter(Boolean);
    return `${parts.join(" - ")}${ext}`;
  }

  // ---------------------------------------------------------------- download

  async function fetchSegment(url, signal) {
    let wait = 500;
    for (let attempt = 1; ; attempt += 1) {
      try {
        const res = await fetch(url, { credentials: "omit", signal });
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        return new Uint8Array(await res.arrayBuffer());
      } catch (error) {
        if (signal.aborted || attempt >= RETRIES) {
          throw error;
        }
        await new Promise((resolve) => setTimeout(resolve, wait));
        wait *= 2;
      }
    }
  }

  /** Download one variant into `sink` ({ write(bytes), close(), abort() }). */
  async function download(variant, stream, sink, controller, onProgress) {
    const { signal } = controller;
    const media = parseMedia(await getPlaylist(variant.uri, signal), variant.uri);
    if (media.encrypted) {
      throw new Error("encrypted stream");
    }
    const segments = media.segments.filter((segment) => !stream.only || new URL(segment.url).host === stream.only);
    if (!segments.length) {
      throw new Error("empty playlist");
    }
    const urls = media.map ? [media.map, ...segments.map((s) => s.url)] : segments.map((s) => s.url);
    const ready = new Map();
    let next = 0; // next index to fetch
    let written = 0; // next index to write
    let bytesDone = 0;
    const waiters = new Set(); // the writer and any worker waiting for something to change
    const notify = () => {
      waiters.forEach((resolve) => resolve());
      waiters.clear();
    };
    const waitForChange = () => new Promise((resolve) => waiters.add(resolve));
    signal.addEventListener("abort", notify, { once: true });
    let failure = null;

    const worker = async () => {
      while (!failure && !signal.aborted && next < urls.length) {
        if (next - written >= AHEAD) {
          await waitForChange();
          continue;
        }
        const index = next;
        next += 1;
        try {
          const data = await fetchSegment(urls[index], signal);
          ready.set(index, data);
          bytesDone += data.byteLength;
        } catch (error) {
          failure ||= error;
        }
        notify();
      }
    };
    const workers = Array.from({ length: PARALLEL }, worker);

    while (written < urls.length) {
      if (failure) {
        throw failure;
      }
      if (signal.aborted) {
        throw new DOMException("cancelled", "AbortError");
      }
      if (!ready.has(written)) {
        await waitForChange();
        continue;
      }
      const data = ready.get(written);
      ready.delete(written);
      await sink.write(data);
      written += 1;
      onProgress({ done: written, total: urls.length, bytes: bytesDone });
      notify(); // workers may fetch further ahead now
    }
    await Promise.all(workers);
    await sink.close();
  }

  /** Where the file goes: straight to disk when the browser allows it, else memory then a save. */
  async function openSink(name, ext) {
    if (typeof window.showSaveFilePicker === "function") {
      try {
        const handle = await window.showSaveFilePicker({
          suggestedName: name,
          types: [{ description: ext === ".mp4" ? "MP4 video" : "MPEG-TS video", accept: { [ext === ".mp4" ? "video/mp4" : "video/mp2t"]: [ext] } }]
        });
        const writable = await handle.createWritable();
        return {
          disk: true,
          name: handle.name,
          write: (data) => writable.write(data),
          close: () => writable.close(),
          abort: () => writable.abort().catch(() => {})
        };
      } catch (error) {
        if (error?.name === "AbortError") {
          return null; // the person closed the save dialog
        }
        /* not allowed here: fall back to memory */
      }
    }
    const parts = [];
    return {
      disk: false,
      name,
      write: (data) => {
        parts.push(data);
      },
      close: () => {
        const url = URL.createObjectURL(new Blob(parts, { type: ext === ".mp4" ? "video/mp4" : "video/mp2t" }));
        parts.length = 0;
        const link = document.createElement("a");
        link.href = url;
        link.download = name;
        link.style.display = "none";
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 120000);
      },
      abort: () => {
        parts.length = 0;
      }
    };
  }

  function onBeforeUnload(event) {
    if (job?.running) {
      event.preventDefault();
      event.returnValue = "";
    }
  }

  // ---------------------------------------------------------------- the dropdown

  // the button's own colours, radius and type: the list reads as the button opening downwards
  const MENU_STYLE = `
    :host { all: initial; }
    .panel {
      position: fixed; z-index: 2147483000; box-sizing: border-box; width: 380px; max-width: calc(100vw - 16px);
      overflow: auto; overscroll-behavior: contain; padding: 8px;
      background: ${BUTTON_BG}; color: #fff; border: 0; border-radius: var(--r, 8px);
      box-shadow: 0 10px 28px rgba(0, 0, 0, .45);
      font: 400 13px/18px Inter, system-ui, -apple-system, "Segoe UI", sans-serif;
      color-scheme: dark;
    }
    .panel:focus { outline: none; }
    .status { margin: 2px 4px 8px; color: #d3d7dc; }
    .status.error { color: #ffb4b4; }
    .list { display: flex; flex-direction: column; gap: 2px; margin: 0; padding: 0; border: 0; min-width: 0; }
    .row, .head { display: grid; grid-template-columns: 16px minmax(0, 1.3fr) 1fr 1fr 44px; align-items: center; gap: 8px; }
    .head { padding: 0 8px 4px; color: #b3b9c1; font-size: 11px; line-height: 14px; text-transform: uppercase; letter-spacing: .04em; }
    .row { padding: 6px 8px; border-radius: 6px; cursor: pointer; box-shadow: inset 0 0 0 1px transparent; }
    .row:hover { background: rgba(255, 255, 255, .07); }
    .row:has(input:checked) { background: rgba(83, 252, 24, .08); box-shadow: inset 0 0 0 1px rgba(83, 252, 24, .55); }
    .row input { margin: 0; accent-color: ${GREEN}; }
    .q { font-weight: 700; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .q small { font-weight: 400; color: #b3b9c1; font-size: 11px; margin-inline-start: 4px; }
    .num { font-variant-numeric: tabular-nums; color: #e6e8eb; }
    .fmt { justify-self: start; padding: 0 6px; border-radius: 5px; background: rgba(255, 255, 255, .1); font-size: 11px; font-weight: 600; }
    .note { margin: 8px 4px 0; color: #b3b9c1; font-size: 11px; line-height: 15px; overflow-wrap: anywhere; }
    /* always in reach, however short the window: the buttons stay at the list's bottom edge */
    .actions {
      position: sticky; bottom: -8px; display: flex; justify-content: flex-end; gap: 6px;
      margin: 8px -8px -8px; padding: 8px; background: ${BUTTON_BG}; border-radius: 0 0 var(--r, 8px) var(--r, 8px);
    }
    .btn {
      height: 32px; padding: 0 14px; border: 0; border-radius: 6px; cursor: pointer;
      font: 600 13px/18px Inter, system-ui, -apple-system, "Segoe UI", sans-serif;
      background: rgba(255, 255, 255, .1); color: #fff;
    }
    .btn:hover { background: rgba(255, 255, 255, .16); }
    .btn.primary { background: ${GREEN}; color: #0b0e11; }
    .btn.primary:hover { filter: brightness(1.08); }
    .btn:disabled { opacity: .5; cursor: default; }
    .btn:focus-visible, .row:focus-within { outline: 2px solid ${GREEN}; outline-offset: 1px; }
    .progress { margin: 2px 4px 0; }
    .bar { height: 6px; border-radius: 999px; background: rgba(0, 0, 0, .25); overflow: hidden; }
    .fill { height: 100%; width: 0; border-radius: inherit; background: ${GREEN}; transition: width .25s ease; }
    .stats { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 4px 12px; margin-top: 6px; color: #d3d7dc; font-size: 12px; font-variant-numeric: tabular-nums; }
    .stats b { color: #fff; }
    [hidden] { display: none !important; }
    @media (max-width: 420px) {
      .row, .head { grid-template-columns: 16px 1fr 1fr; }
      .row .size, .row .fmt, .head .h-size, .head .h-fmt { display: none; }
    }
  `;

  function el(tag, className, content) {
    const element = document.createElement(tag);
    if (className) {
      element.className = className;
    }
    if (content !== undefined) {
      element.textContent = content;
    }
    return element;
  }

  const pageButton = () => document.querySelector(`[${BUTTON_ATTR}]`);

  /** Under the button: its left edge, or its right edge when the list would run off the screen. */
  function placeMenu() {
    if (!modal) {
      return;
    }
    const anchor = pageButton();
    const button = anchor?.shadowRoot?.querySelector("button");
    if (!button || !button.getClientRects().length) {
      closeModal();
      return;
    }
    const box = button.getBoundingClientRect();
    const panel = modal.panel;
    panel.style.setProperty("--r", getComputedStyle(button).borderRadius);
    const width = panel.offsetWidth;
    const room = innerWidth - 8;
    const left = box.left + width <= room ? box.left : Math.max(8, box.right - width);
    const top = box.bottom + 6;
    panel.style.left = `${Math.round(left)}px`;
    panel.style.top = `${Math.round(top)}px`;
    panel.style.maxHeight = `${Math.max(160, innerHeight - top - 8)}px`;
  }

  function closeModal() {
    if (!modal) {
      return;
    }
    const { host, onKey, onDown, onMove, loading } = modal;
    modal.resize.disconnect();
    modal = null;
    loading?.abort();
    host.remove();
    document.removeEventListener("keydown", onKey, true);
    document.removeEventListener("pointerdown", onDown, true);
    window.removeEventListener("scroll", onMove, true);
    window.removeEventListener("resize", onMove);
    render();
  }

  function openModal() {
    if (modal) {
      return;
    }
    const host = document.createElement("div");
    host.setAttribute(MODAL_ATTR, "");
    const root = host.attachShadow({ mode: "open" });
    const style = el("style");
    style.textContent = MENU_STYLE;
    const panel = el("div", "panel");
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-label", text("vodButton"));
    panel.tabIndex = -1;
    const body = el("div", "body");
    panel.appendChild(body);
    root.append(style, panel);
    // keep Kick's hotkeys (space, f, m...) away from the list
    ["keydown", "keyup", "keypress"].forEach((type) => host.addEventListener(type, (event) => event.stopPropagation()));
    const onKey = (event) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        closeModal();
        pageButton()?.shadowRoot?.querySelector("button")?.focus();
      }
    };
    // a press anywhere else closes the list; the press itself still goes where it was aimed
    const onDown = (event) => {
      const path = event.composedPath();
      const button = pageButton();
      if (!path.includes(host) && !(button && path.includes(button))) {
        closeModal();
      }
    };
    const onMove = () => placeMenu();
    life.listen(document, "keydown", onKey, true);
    life.listen(document, "pointerdown", onDown, true);
    life.listen(window, "scroll", onMove, { capture: true, passive: true });
    life.listen(window, "resize", onMove);
    document.body.appendChild(host);
    const resize = new ResizeObserver(onMove);
    modal = { host, root, panel, body, onKey, onDown, onMove, resize, loading: null };
    resize.observe(panel); // the list grows as it loads: stay in place
    if (job) {
      showProgress();
    } else {
      showList();
    }
    placeMenu();
    render();
    panel.focus({ preventScroll: true });
  }

  const toggleModal = () => (modal ? closeModal() : openModal());

  function status(message, isError) {
    const line = el("p", `status${isError ? " error" : ""}`, message);
    line.setAttribute("role", isError ? "alert" : "status");
    return line;
  }

  async function showList(message) {
    const { body } = modal;
    body.replaceChildren(status(text("vodLoading")));
    const loading = new AbortController();
    modal.loading = loading;
    let stream = null;
    let failure = null;
    try {
      stream = await resolveStream(loading.signal);
    } catch (error) {
      if (loading.signal.aborted) {
        return;
      }
      failure = error;
    }
    if (!modal || modal.loading !== loading) {
      return;
    }
    modal.loading = null;
    if (!stream) {
      const reason = { gone: "vodGone", bad: "vodBad", locked: "vodLocked" }[failure?.kind] || (failure ? "vodFailed" : "vodNotFound");
      const retry = el("button", "btn", text("vodRetry"));
      retry.type = "button";
      retry.addEventListener("click", () => showList());
      body.replaceChildren(status(text(reason), true), actions([retry]));
      return;
    }
    const fieldset = el("fieldset", "list");
    const legend = el("div", "head");
    legend.append(el("span"), el("span", null, text("vodQuality")), el("span", null, text("vodDuration")), el("span", "h-size", text("vodSize")), el("span", "h-fmt", text("vodFormat")));
    stream.variants.forEach((variant, index) => {
      const row = el("label", "row");
      const radio = el("input");
      radio.type = "radio";
      radio.name = "q";
      radio.value = String(index);
      radio.checked = index === 0;
      const quality = el("span", "q", qualityName(variant));
      if (variant.resolution) {
        quality.appendChild(el("small", null, variant.resolution));
      }
      const size = variant.bandwidth && stream.duration ? `~${bytes((variant.bandwidth / 8) * stream.duration)}` : "—";
      row.append(radio, quality, el("span", "num", stream.duration ? clock(stream.duration) : "—"), el("span", "num size", size), el("span", "fmt", stream.fmp4 ? ".mp4" : ".ts"));
      fieldset.appendChild(row);
    });
    const start = el("button", "btn primary", text("vodDownload"));
    start.type = "button";
    start.addEventListener("click", () => {
      const picked = Number(fieldset.querySelector("input:checked")?.value || 0);
      begin(stream.variants[picked], stream);
    });
    const parts = [legend, fieldset, el("p", "note", text("vodTsNote"))];
    if (message) {
      parts.unshift(status(message.text, message.error));
    }
    body.replaceChildren(...parts, actions([start]));
  }

  function actions(buttons) {
    const row = el("div", "actions");
    row.append(...buttons);
    return row;
  }

  async function begin(variant, stream) {
    if (job) {
      return;
    }
    // a fragmented-MP4 recording is saved as .mp4; Kick's MPEG-TS ones as .ts
    const ext = stream.fmp4 ? ".mp4" : ".ts";
    const controller = new AbortController();
    // the save dialog must open straight from the click: ask for the file before anything else
    const sink = await openSink(fileName(variant, ext), ext);
    if (!sink) {
      return;
    }
    job = { variant, controller, sink, running: true, done: 0, total: 0, bytes: 0, started: performance.now(), samples: [], result: null };
    life.listen(window, "beforeunload", onBeforeUnload);
    showProgress();
    render();
    try {
      await download(variant, stream, sink, controller, (progress) => {
        Object.assign(job, progress);
        const now = performance.now();
        job.samples.push({ t: now, b: progress.bytes });
        while (job.samples.length > 2 && now - job.samples[0].t > 5000) {
          job.samples.shift();
        }
        updateProgress();
        render();
      });
      job.result = { text: text("vodDone", { name: sink.name }) };
    } catch (error) {
      sink.abort();
      job.result = controller.signal.aborted
        ? { text: text("vodCancelled") }
        : { text: text("vodError", { why: error?.message || String(error) }), error: true };
    }
    const result = job.result;
    job = null;
    window.removeEventListener("beforeunload", onBeforeUnload);
    render();
    if (modal) {
      showList(result);
    }
  }

  function showProgress() {
    if (!modal || !job) {
      return;
    }
    const box = el("div", "progress");
    const label = el("p", "status", `${qualityName(job.variant)} · ${job.sink.name}`);
    label.style.margin = "0 0 8px";
    const bar = el("div", "bar");
    bar.setAttribute("role", "progressbar");
    bar.setAttribute("aria-valuemin", "0");
    bar.setAttribute("aria-valuemax", "100");
    bar.appendChild(el("div", "fill"));
    const stats = el("div", "stats");
    stats.append(el("span", "pct"), el("span", "count"), el("span", "speed"), el("span", "eta"));
    box.append(label, bar, stats);
    const cancel = el("button", "btn", text("vodCancel"));
    cancel.type = "button";
    cancel.addEventListener("click", () => job?.controller.abort());
    const parts = [box];
    if (!job.sink.disk) {
      parts.push(el("p", "note", text("vodMemoryNote")));
    }
    modal.body.replaceChildren(...parts, actions([cancel]));
    updateProgress();
  }

  function updateProgress() {
    if (!modal || !job) {
      return;
    }
    const root = modal.body;
    const fill = root.querySelector(".fill");
    if (!fill) {
      return;
    }
    const pct = job.total ? Math.floor((job.done / job.total) * 100) : 0;
    fill.style.width = `${pct}%`;
    root.querySelector(".bar").setAttribute("aria-valuenow", String(pct));
    const first = job.samples[0];
    const last = job.samples[job.samples.length - 1];
    const speed = first && last && last.t > first.t ? ((last.b - first.b) / (last.t - first.t)) * 1000 : 0;
    const estimate = job.done ? (job.bytes / job.done) * job.total : 0;
    const left = speed > 0 ? (estimate - job.bytes) / speed : 0;
    root.querySelector(".pct").innerHTML = ""; // cleared, then filled with text nodes only
    root.querySelector(".pct").append(el("b", null, `${pct}%`));
    root.querySelector(".count").textContent = text("vodProgress", { done: bytes(job.bytes), total: estimate ? `~${bytes(estimate)}` : "…" });
    root.querySelector(".speed").textContent = speed ? `${bytes(speed)}/s` : "";
    root.querySelector(".eta").textContent = left > 0 ? text("vodEta", { t: clock(left) }) : "";
  }

  // ---------------------------------------------------------------- the page button

  const BUTTON_STYLE = `
    :host { display: inline-flex; flex: none; align-self: center; min-inline-size: max-content; }
    button {
      display: inline-flex; align-items: center; justify-content: center; gap: 6px; box-sizing: border-box;
      height: var(--h, 48px); min-width: max-content; padding: 0 14px; margin: 0; border: 0; border-radius: var(--r, 8px);
      background: ${BUTTON_BG}; color: #fff; cursor: pointer; white-space: nowrap;
      font: 600 min(var(--fs, 16px), 16px)/1.25 Inter, system-ui, -apple-system, "Segoe UI", sans-serif;
      transition: background-color .15s ease, transform .1s ease;
    }
    @media (max-width: 1280px) {
      button { gap: 4px; padding-inline: 10px; font-size: min(var(--fs, 14px), 14px); }
    }
    @media (max-width: 480px) {
      :host { order: 1; }
      button { padding-inline: 8px; font-size: 13px; }
    }
    button:hover { background: rgb(72, 76, 83); }
    button:active { transform: scale(.98); }
    button:focus-visible { outline: 2px solid ${GREEN}; outline-offset: 2px; }
    button.busy { color: ${GREEN}; }
    svg { width: 1em; height: 1em; flex: none; fill: none; stroke: currentColor; stroke-width: 2.2; stroke-linecap: round; stroke-linejoin: round; }
  `;

  // Kick can resize the same toolbar in place or swap in its mobile toolbar.
  function sizeButton(host, like) {
    const look = getComputedStyle(like);
    host.style.setProperty("--h", look.height);
    host.style.setProperty("--r", look.borderRadius);
    host.style.setProperty("--fs", look.fontSize);
  }

  const buttonSize = new ResizeObserver(([entry]) => {
    const host = pageButton();
    if (host && entry.contentRect.height && entry.target.parentElement === host.parentElement) {
      sizeButton(host, entry.target);
    }
  });

  function createButton(like) {
    const host = document.createElement("span");
    host.setAttribute(BUTTON_ATTR, "");
    const root = host.attachShadow({ mode: "open" });
    const style = el("style");
    style.textContent = BUTTON_STYLE;
    const button = el("button");
    button.type = "button";
    button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11M7 10.5l5 5 5-5M5 20h14"/></svg><span></span>';
    button.setAttribute("aria-haspopup", "dialog");
    button.setAttribute("aria-expanded", "false");
    button.addEventListener("click", toggleModal);
    root.append(style, button);
    sizeButton(host, like);
    buttonSize.observe(like);
    return host;
  }

  function render() {
    document.querySelectorAll(`[${BUTTON_ATTR}]`).forEach((host) => {
      const button = host.shadowRoot.querySelector("button");
      const pct = job?.total ? Math.floor((job.done / job.total) * 100) : 0;
      const label = job ? `${text("vodBusy")} ${pct}%` : text("vodButton");
      const span = button.querySelector("span");
      if (span.textContent !== label) {
        span.textContent = label;
      }
      button.classList.toggle("busy", Boolean(job));
      button.setAttribute("aria-label", label);
      button.setAttribute("aria-expanded", String(Boolean(modal)));
    });
  }

  function sync() {
    frame = 0;
    if (!alive()) {
      shutdown();
      return;
    }
    if (location.pathname !== lastPath) {
      lastPath = location.pathname;
      pageAt = Date.now();
      if (modal && !job) {
        closeModal();
      }
    }
    const show = enabled && vodId() && !isLive() && !globalThis.KickModPageState?.blocked;
    const like = show ? [...document.querySelectorAll(CHANNEL_BUTTONS)].find(
      (button) => visible(button) && !button.closest("[inert]") && globalThis.KickModHydrated(button)
    ) : null;
    const group = like?.parentElement || null;
    document.querySelectorAll(`[${BUTTON_ATTR}]`).forEach((host) => {
      if (host.parentElement !== group) {
        buttonSize.disconnect();
        host.remove();
      }
    });
    if (group && !group.querySelector(`:scope > [${BUTTON_ATTR}]`)) {
      const sub = group.querySelector('[data-testid="sub-button"]');
      buttonSize.disconnect();
      group.appendChild(createButton(sub && visible(sub) ? sub : like));
      render();
    }
  }

  function schedule() {
    if (!frame) {
      frame = requestAnimationFrame(sync);
    }
  }

  // ---------------------------------------------------------------- lifecycle

  function stop() {
    buttonSize.disconnect();
    observer?.disconnect();
    observer = null;
    cancelAnimationFrame(frame);
    frame = 0;
    job?.controller.abort();
    closeModal();
    document.querySelectorAll(`[${BUTTON_ATTR}], [${MODAL_ATTR}]`).forEach((host) => host.remove());
  }

  function shutdown() {
    stop();
    perfObserver?.disconnect();
    document.removeEventListener(MANIFEST_EVENT, onManifest);
    clearInterval(aliveTimer);
    window.removeEventListener("beforeunload", onBeforeUnload);
    document.removeEventListener("durationchange", schedule, true);
    window.removeEventListener("resize", schedule);
  }

  function start() {
    if (observer || !alive() || globalThis.KickModPageState?.blocked) {
      return;
    }
    observer = new MutationObserver(schedule);
    observer.observe(document.documentElement, { childList: true, subtree: true });
    schedule();
  }

  watchPlaylists();
  watchManifests();
  globalThis.KickModPageState?.onChange((blocked) => (blocked ? stop() : start()));
  // a live stream reports an endless duration: the button goes as soon as that is known
  life.listen(document, "durationchange", schedule, true);
  life.listen(window, "resize", schedule);
  aliveTimer = setInterval(() => {
    if (!alive()) {
      shutdown();
      } else if (enabled && vodId() && !pageButton()) {
        schedule();
    }
  }, 2000);

  life.changes((changes, area) => {
    if (area !== "local" || !alive()) {
      return;
    }
    if (changes[LANG_KEY]) {
      lang = KickModText.language(changes[LANG_KEY].newValue);
      render();
    }
    if (changes[SETTING_KEY]) {
      enabled = changes[SETTING_KEY].newValue !== false;
      if (!enabled && modal && !job) {
        closeModal();
      }
      schedule();
    }
  });

  chrome.storage.local
    .get([SETTING_KEY, LANG_KEY])
    .then((data) => {
      if (!life.active) return;
      enabled = data[SETTING_KEY] !== false;
      lang = KickModText.language(data[LANG_KEY]);
    })
    .catch(() => {})
    .finally(() => life.active && start());

  return shutdown;
});
