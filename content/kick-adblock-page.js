/*
 * Runs in the page's own world at document_start, before Kick's scripts, on kick.com's top frame.
 *
 * Why this layer: Kick stitches its ads into the video stream itself, on the server (AWS
 * MediaTailor server-side ad insertion), for live streams and VODs alike. The ad is part of the
 * stream the player is given, so nothing done to IMA or to the <video> element can skip it: the
 * player just sits on the stitched ad (a grey, frozen picture) until the break's time is up.
 *
 * What this does instead: Kick's player learns which stream to play from two of Kick's own API
 * answers. With KickMod's Adblock switch on, those answers are edited before the player reads them:
 *  - Live (/api/v1/stream/<id>/playback): the stream address is swapped for the same channel's
 *    ad opt-out address from Kick's public channel endpoint (/api/v2/channels/<slug>), and only
 *    when both name the very same IVS channel (same path, other token). Kick's ad SDK switches in
 *    that answer are turned off as well.
 *  - VOD (/api/v1/stream/vod_session): the MediaTailor manifest address is turned into the plain
 *    origin manifest on stream.kick.com (same asset path, without the ad-stitching proxy), after
 *    checking that the origin really answers with an HLS playlist.
 *
 * Safety: only JSON fields are changed, no code is fetched; KickMod's own requests carry no cookies
 * (credentials: "omit"); on any doubt or error Kick's original answer goes through untouched.
 * The switch is read from localStorage["kickmod:adblock"] ("1"/"0"), which content/kick-adblock.js
 * keeps in step with KickMod's setting; it is read on every request, so no page reload is needed
 * for the next stream. A swap alone is silent: it happens on most stream loads, whether or not Kick
 * had an ad lined up. For a VOD, once the player already has its answer, Kick's stitched playlist
 * is compared with the origin one (playlists only, no video segments are fetched). Only when
 * Kick's version really held ad content (ad markers, segments from the ad server, extra breaks or
 * extra length) is one "kickmod:ad-skipped" event sent on document, once per video, and
 * content/kick-adblock.js shows "Ad skipped" on the player. It also speaks up when an ad that got
 * through anyway shows in the player.
 *
 * "Download VOD" (content/kick-vod.js), whatever the Adblock switch says: Kick's player is Amazon
 * IVS running in a Web Worker, so the page itself never sees the video's playlist being loaded. The
 * address is in the VOD answer above, so its manifestUrl (and the plain origin address next to it)
 * is handed over on <html data-kickmod-vod-manifest> with a "kickmod:vod-manifest" event, together
 * with the page it belongs to. Only that one JSON field is read; headers are never touched.
 */
(() => {
  try {
    if (localStorage.getItem("kickmod:off") === "1") {
      return; // KickMod is switched off in the popup (see kick-runtime-gate.js)
    }
  } catch {
    /* no page storage (sandboxed frame): run as usual */
  }
  if (window.__kickmodAdblockPage) {
    return;
  }
  // run-once mark: non-enumerable, so it never shows up when the page lists window's keys
  Object.defineProperty(window, "__kickmodAdblockPage", { value: true });

  const FLAG_KEY = "kickmod:adblock";
  const PLAYBACK = /\/api\/v\d+\/stream\/[0-9a-f-]+\/playback(?:[?#]|$)/i;
  const VOD_SESSION = /\/api\/v\d+\/stream\/vod_session(?:[?#/]|$)/i;
  // https://<host>/v1/master/<hash>/<config>/<asset path>/master.m3u8
  const MEDIATAILOR = /^https:\/\/[^/]+\/v1\/master\/[0-9a-f]+\/[^/]+\/(.+\.m3u8)$/i;
  const ORIGIN = "https://stream.kick.com/";
  const CHANNEL_TTL_MS = 60 * 1000;
  const SKIPPED_EVENT = "kickmod:ad-skipped";
  const VOD_MANIFEST_EVENT = "kickmod:vod-manifest";
  const VOD_MANIFEST_ATTR = "data-kickmod-vod-manifest";
  const EXTRA_SECONDS = 1.5; // stitched playlist this much longer than the origin one: an ad was in it
  const AD_SEGMENT_HOST = /^https?:\/\/[^/]*mediatailor[^/]*\//i;
  const AD_MARKER = /^#EXT-X-(?:CUE-OUT|CUE-IN|CUE-OUT-CONT)\b|^#EXT-X-DATERANGE:.*(?:SCTE35|CLASS="[^"]*ad[^"]*")/i;
  // one-segment paths that are not channels: no live swap there (a VOD must never get a live stream)
  const NOT_CHANNELS = new Set([
    "video", "videos", "clips", "clip", "category", "categories", "browse", "following", "search",
    "drops", "rewards-hub", "events", "subscriptions", "messages", "dashboard", "settings", "api", "popout", "help", "about"
  ]);

  const enabled = () => {
    try {
      return localStorage.getItem(FLAG_KEY) === "1";
    } catch {
      return false;
    }
  };

  const nativeFetch = window.fetch;
  if (typeof nativeFetch !== "function") {
    return;
  }
  const quietFetch = (url) => nativeFetch.call(window, url, { credentials: "omit", cache: "no-store" });

  /** The channel slug of a live channel page (kick.com/<slug>), else "". */
  function channelSlug() {
    const parts = location.pathname.split("/").filter(Boolean);
    return parts.length === 1 && !NOT_CHANNELS.has(parts[0].toLowerCase()) ? parts[0] : "";
  }

  /** The channel's ad opt-out stream address from Kick's public channel endpoint (cached a minute). */
  const channelCache = { slug: "", url: "", at: 0 };
  async function optOutUrl() {
    const slug = channelSlug();
    if (!slug) {
      return "";
    }
    if (channelCache.slug === slug && channelCache.url && Date.now() - channelCache.at < CHANNEL_TTL_MS) {
      return channelCache.url;
    }
    const response = await quietFetch(`https://kick.com/api/v2/channels/${encodeURIComponent(slug)}`);
    if (!response.ok) {
      return "";
    }
    const data = await response.json();
    const playback = data?.playback_url;
    const url = typeof playback === "string" ? playback : playback?.live || "";
    if (url) {
      Object.assign(channelCache, { slug, url, at: Date.now() });
    }
    return url;
  }

  /** Both addresses play the same IVS channel: same path, only the token differs. */
  function sameChannel(a, b) {
    try {
      return new URL(a).pathname === new URL(b).pathname;
    } catch {
      return false;
    }
  }

  /** Edit a live playback answer in place; true when the stream address was swapped. */
  function editPlayback(json, adFree) {
    let swapped = false;
    if (adFree) {
      const playback = json.playback_url;
      if (typeof playback === "string" && playback !== adFree && sameChannel(playback, adFree)) {
        json.playback_url = adFree;
        swapped = true;
      } else if (playback && typeof playback === "object" && playback.live && playback.live !== adFree && sameChannel(playback.live, adFree)) {
        playback.live = adFree;
        swapped = true;
      }
    }
    let changed = swapped;
    // Kick's ad SDK switches: the PAL nonce feeds the stitched-ad targeting, IMA plays client ads
    for (const key of ["google_ads_sdk", "pal_sdk"]) {
      const sdk = json.video_player?.[key];
      if (sdk && typeof sdk === "object") {
        for (const field of ["initiate_sdk", "sdk_available"]) {
          if (sdk[field]) {
            sdk[field] = false;
            changed = true;
          }
        }
      }
    }
    if (json.video_session?.auto_ads_enabled) {
      json.video_session.auto_ads_enabled = false;
      changed = true;
    }
    return { changed, swapped };
  }

  /** The ad-free origin manifest for a MediaTailor VOD manifest, or "". */
  function originManifest(url) {
    const match = MEDIATAILOR.exec(String(url).split("?")[0]);
    return match ? ORIGIN + match[1] : "";
  }

  /** Kick's answer, same status and headers, with an edited JSON body. */
  function rebuilt(response, json) {
    const headers = new Headers();
    response.headers.forEach((value, key) => {
      if (key.toLowerCase() !== "content-length") {
        headers.append(key, value);
      }
    });
    return new Response(JSON.stringify(json), { status: response.status, statusText: response.statusText, headers });
  }

  async function liveAnswer(response) {
    if (!response.ok) {
      return response;
    }
    const json = await response.clone().json();
    if (!json || typeof json !== "object") {
      return response;
    }
    const adFree = await optOutUrl().catch(() => "");
    const { changed } = editPlayback(json, adFree);
    return changed ? rebuilt(response, json) : response;
  }

  // ---------- did Kick's answer really carry an ad? ----------
  const reported = new Set(); // origin manifests already announced on this page

  /** The first variant playlist named in a master playlist, as a full address, or "". */
  function firstVariant(master, base) {
    const lines = master.split(/\r?\n/);
    const at = lines.findIndex((line) => line.startsWith("#EXT-X-STREAM-INF"));
    if (at < 0) {
      return ""; // already a media playlist
    }
    const uri = lines.slice(at + 1).find((line) => line.trim() && !line.startsWith("#"));
    try {
      return uri ? new URL(uri.trim(), base).href : "";
    } catch {
      return "";
    }
  }

  /** Total length, break count and ad markers of a media playlist. */
  function playlistStats(text) {
    const stats = { seconds: 0, breaks: 0, adMarked: false };
    for (const line of text.split(/\r?\n/)) {
      if (line.startsWith("#EXTINF:")) {
        stats.seconds += parseFloat(line.slice(8)) || 0;
      } else if (line.startsWith("#EXT-X-DISCONTINUITY") && !line.startsWith("#EXT-X-DISCONTINUITY-SEQUENCE")) {
        stats.breaks += 1;
      } else if (AD_MARKER.test(line) || (!line.startsWith("#") && AD_SEGMENT_HOST.test(line.trim()))) {
        stats.adMarked = true;
      }
    }
    return stats;
  }

  /** A media playlist's text: the master's first variant, or the playlist itself. */
  async function mediaPlaylist(url, masterText) {
    const master = masterText ?? (await (await quietFetch(url)).text());
    if (!master.startsWith("#EXTM3U")) {
      return "";
    }
    const variant = firstVariant(master, url);
    if (!variant) {
      return master;
    }
    const response = await quietFetch(variant);
    const text = response.ok ? await response.text() : "";
    return text.startsWith("#EXTM3U") ? text : "";
  }

  /**
   * Runs after the player has its answer, so playback never waits on it. Tells the content script
   * only when the stitched playlist really differs from the origin one by ad content.
   */
  async function reportIfAdRemoved(stitchedUrl, originUrl, originMaster) {
    if (reported.has(originUrl)) {
      return;
    }
    const [stitched, origin] = await Promise.all([mediaPlaylist(stitchedUrl), mediaPlaylist(originUrl, originMaster)]);
    if (!stitched || !origin) {
      return; // could not tell: stay quiet
    }
    const kick = playlistStats(stitched);
    const plain = playlistStats(origin);
    const adFound = kick.adMarked || kick.breaks > plain.breaks || kick.seconds - plain.seconds >= EXTRA_SECONDS;
    if (adFound && !reported.has(originUrl)) {
      reported.add(originUrl);
      document.dispatchEvent(new CustomEvent(SKIPPED_EVENT, { detail: "vod" }));
    }
  }

  async function vodAnswer(response) {
    if (!response.ok) {
      return response;
    }
    const json = await response.clone().json();
    const origin = typeof json?.manifestUrl === "string" ? originManifest(json.manifestUrl) : "";
    if (!origin) {
      return response;
    }
    // the derived address must really be an HLS playlist, or Kick's answer stays as it was
    const probe = await quietFetch(origin);
    const originMaster = probe.ok ? await probe.text() : "";
    if (!originMaster.startsWith("#EXTM3U")) {
      return response;
    }
    const stitched = json.manifestUrl;
    json.manifestUrl = origin;
    reportIfAdRemoved(stitched, origin, originMaster).catch(() => {});
    return rebuilt(response, json);
  }

  /** Hand the VOD's playlist address to content/kick-vod.js; never changes Kick's answer. */
  async function shareVodManifest(response) {
    if (!response.ok) {
      return;
    }
    const json = await response.json();
    const manifest = typeof json?.manifestUrl === "string" && /^https:\/\//i.test(json.manifestUrl) ? json.manifestUrl : "";
    if (!manifest) {
      return;
    }
    const detail = JSON.stringify({ path: location.pathname, manifest, origin: originManifest(manifest), at: Date.now() });
    document.documentElement.setAttribute(VOD_MANIFEST_ATTR, detail);
    document.dispatchEvent(new CustomEvent(VOD_MANIFEST_EVENT, { detail }));
  }

  function requestUrl(input) {
    try {
      return typeof input === "string" ? input : input instanceof URL ? input.href : input?.url || "";
    } catch {
      return "";
    }
  }

  function kickmodFetch(input, init) {
    const pending = nativeFetch.apply(this, arguments);
    const url = requestUrl(input);
    if (VOD_SESSION.test(url)) {
      // a copy of Kick's answer, read on the side: the player gets its answer without waiting
      pending.then((response) => shareVodManifest(response.clone())).catch(() => {});
    }
    if (!enabled()) {
      return pending;
    }
    const edit = PLAYBACK.test(url) ? liveAnswer : VOD_SESSION.test(url) ? vodAnswer : null;
    if (!edit) {
      return pending;
    }
    // any failure of ours hands Kick its own answer: playback is never worse than without KickMod
    return pending.then((response) => edit(response).catch(() => response));
  }

  window.fetch = kickmodFetch;
})();
