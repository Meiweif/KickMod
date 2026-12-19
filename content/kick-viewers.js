/*
 * "Show hidden viewer count". A streamer can hide the viewer count; Kick still publishes it in the
 * channel's public livestream data. Where the page shows no number, this puts the real one back:
 *   - under the player beside the category and tags, with a note saying why;
 *   - in the left sidebar, for a live channel that shows "LIVE" instead of a number.
 *
 * Numbers come from kick.com/api/v2/channels/<slug>/livestream with credentials: "omit", so no
 * login, cookie or token is ever sent. Nothing of Kick's is rewritten: its "LIVE" text is only
 * hidden by an attribute, and KickMod's own elements (Shadow DOM) sit beside it. Everything is
 * taken away again when the switch is turned off, the page is restricted or the extension reloads.
 */
(() => {
  try {
    if (localStorage.getItem("kickmod:off") === "1") {
      return; // KickMod is switched off in the popup (see kick-runtime-gate.js)
    }
  } catch {
    /* no page storage (sandboxed frame): run as usual */
  }
  if (window.top !== window || globalThis.__kickmodViewers) {
    return;
  }
  globalThis.__kickmodViewers = true;

  const SETTING_KEY = "kickmod:hiddenViewers";
  const LANG_KEY = "kickmod:lang";
  const HOST_ATTR = "data-kickmod-viewers";
  const SIDE_ATTR = "data-kickmod-viewers-side";
  const HIDDEN_ATTR = "data-kickmod-vc-hidden";
  const STYLE_ID = "kickmod-viewers-style";
  const NATIVE = '[data-testid="viewer-count"]';
  const CHANNEL_TTL_MS = 30000; // the channel you watch: refreshed twice a minute
  const SIDE_TTL_MS = 90000; // sidebar channels: every minute and a half
  const MAX_SIDE = 30; // sidebar channels looked up per round, at most
  const PARALLEL = 2; // requests in flight at once
  const START_DELAY_MS = 2500; // after the DOM is ready: React has hydrated, nothing to fight over
  const GREEN = "#53fc18";
  const RESERVED = new Set([
    "browse", "following", "categories", "category", "search", "settings", "dashboard",
    "subscriptions", "transactions", "clips", "videos", "video", "auth", "login", "signup", "wallet",
    "drops", "rewards-hub", "events", "about", "help", "terms-of-service", "privacy-policy", "community-guidelines"
  ]);
  // what Kick writes instead of a number, in the languages it is shown in (fallback only)
  const LIVE_WORDS = /^(live|en vivo|en directo|ao vivo|canlı|直播|直播中|ライブ|مباشر|na żywo|в эфире|live now)$/i;

  let enabled = true;
  let lang = "en";
  let observer = null;
  let timer = 0;
  let frame = 0;
  let running = false;
  const cache = new Map(); // slug -> { viewers: number|null, at }
  const pending = new Map(); // slug -> Promise
  const queue = [];
  let active = 0;

  const alive = () => Boolean(globalThis.chrome?.runtime?.id);
  const text = (key, vars) => KickModText.get(lang, key, vars);
  const visible = (element) => element.getClientRects().length > 0;
  const exact = (n) => n.toLocaleString("en-US");
  const compact = (n) =>
    n < 1000 ? String(n) : new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(n);

  function slugOf(path) {
    const parts = path.split("?")[0].split("/").filter(Boolean);
    const first = parts[0]?.toLowerCase() || "";
    return parts.length === 1 && /^[a-z0-9][a-z0-9_.-]{1,31}$/.test(first) && !RESERVED.has(first) ? first : null;
  }

  // ---------------------------------------------------------------- numbers

  function pump() {
    while (active < PARALLEL && queue.length) {
      const { slug, resolve } = queue.shift();
      active += 1;
      fetch(`https://kick.com/api/v2/channels/${encodeURIComponent(slug)}/livestream`, {
        credentials: "omit",
        headers: { Accept: "application/json" }
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((body) => {
          const viewers = Number(body?.data?.viewers ?? body?.data?.viewer_count);
          return body?.data && Number.isFinite(viewers) && viewers >= 0 ? Math.round(viewers) : null;
        })
        .catch(() => undefined) // a failed request keeps what we had
        .then((viewers) => {
          if (viewers !== undefined) {
            cache.set(slug, { viewers, at: Date.now() });
          }
          resolve();
        })
        .finally(() => {
          active -= 1;
          pending.delete(slug);
          pump();
        });
    }
  }

  /** Ask for a channel's number when ours is older than `ttl`; resolves when known. */
  function refresh(slug, ttl) {
    const known = cache.get(slug);
    if (known && Date.now() - known.at < ttl) {
      return Promise.resolve();
    }
    if (!pending.has(slug)) {
      pending.set(slug, new Promise((resolve) => queue.push({ slug, resolve })));
      pump();
    }
    return pending.get(slug);
  }

  const viewersOf = (slug) => cache.get(slug)?.viewers ?? null;

  // ---------------------------------------------------------------- under the player

  const PLAYER_STYLE = `
    :host { display: inline-flex; position: relative; }
    .count {
      display: inline-flex; align-items: center; gap: 4px; min-height: 20px; cursor: help;
      font: 700 14px/20px Inter, system-ui, -apple-system, "Segoe UI", sans-serif; color: #fff;
      border-radius: 6px; outline: none;
    }
    .count:focus-visible { box-shadow: 0 0 0 2px ${GREEN}; }
    svg { width: 16px; height: 16px; flex: none; fill: currentColor; }
    .words { display: inline-flex; align-items: center; gap: 4px; color: rgb(174, 180, 191); }
    .n { color: ${GREEN}; font-variant-numeric: tabular-nums; }
    .eye { width: 12px; height: 12px; fill: none; stroke: rgb(174, 180, 191); stroke-width: 2; stroke-linecap: round; opacity: .9; }
    .tip {
      position: fixed; z-index: 2147483000; box-sizing: border-box; width: max-content; max-width: 300px;
      padding: 10px 12px; border-radius: 10px; pointer-events: none;
      background: rgba(11, 14, 17, .96); border: 1px solid rgba(83, 252, 24, .35);
      box-shadow: 0 12px 32px rgba(0, 0, 0, .5); color: #f4f6f8;
      font: 400 12px/17px Inter, system-ui, -apple-system, "Segoe UI", sans-serif; text-align: start;
      opacity: 0; transform: translateY(-2px); transition: opacity .12s ease, transform .12s ease; visibility: hidden;
    }
    .tip.show { opacity: 1; transform: none; visibility: visible; }
    .tip b { display: flex; align-items: center; gap: 6px; margin-bottom: 4px; font-weight: 700; font-size: 12px; }
    .tip b::before { content: ""; width: 6px; height: 6px; border-radius: 50%; background: ${GREEN}; flex: none; }
    .tip span { color: #b8c0c8; }
  `;

  function createPlayerCount() {
    const host = document.createElement("span");
    host.setAttribute(HOST_ATTR, "");
    const root = host.attachShadow({ mode: "open" });
    const style = document.createElement("style");
    style.textContent = PLAYER_STYLE;
    const count = document.createElement("span");
    count.className = "count";
    count.tabIndex = 0;
    // a person, like Kick's own count; then the number and the word (constant markup)
    count.innerHTML =
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 12a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9Zm0 2c-4.4 0-8 2.3-8 5.2V21h16v-1.8c0-2.9-3.6-5.2-8-5.2Z"/></svg>' +
      '<span class="words"><span class="n"></span><span class="w"></span>' +
      '<svg class="eye" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l18 18M10.6 5.1A9.9 9.9 0 0 1 12 5c5 0 9 4.5 10 7-.4 1-1.2 2.3-2.4 3.5M6.6 6.6C4.4 8 2.8 10.2 2 12c1 2.5 5 7 10 7 1.7 0 3.3-.5 4.6-1.3M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg></span>';
    const tip = document.createElement("span");
    tip.className = "tip";
    tip.setAttribute("role", "tooltip");
    tip.id = "tip";
    tip.innerHTML = "<b></b><span></span>"; // constant markup, text set below
    count.setAttribute("aria-describedby", "tip");
    root.append(style, count, tip);

    const show = () => {
      const box = count.getBoundingClientRect();
      tip.classList.add("show");
      const width = tip.offsetWidth;
      const left = Math.min(Math.max(8, box.right - width), innerWidth - width - 8);
      const below = box.bottom + 8;
      const top = below + tip.offsetHeight > innerHeight - 8 ? box.top - tip.offsetHeight - 8 : below;
      Object.assign(tip.style, { left: `${left}px`, top: `${Math.max(8, top)}px` });
    };
    const hide = () => tip.classList.remove("show");
    count.addEventListener("mouseenter", show);
    count.addEventListener("focus", show);
    count.addEventListener("mouseleave", hide);
    count.addEventListener("blur", hide);
    count.addEventListener("keydown", (event) => event.key === "Escape" && hide());
    return host;
  }

  function fillPlayerCount(host, viewers) {
    const root = host.shadowRoot;
    const n = exact(viewers);
    const word = text("viewersWord");
    if (root.querySelector(".n").textContent !== n) {
      root.querySelector(".n").textContent = n;
    }
    if (root.querySelector(".w").textContent !== word) {
      root.querySelector(".w").textContent = word;
      root.querySelector(".tip b").textContent = text("viewersHiddenTitle");
      root.querySelector(".tip span").textContent = text("viewersHiddenBody");
    }
    root.querySelector(".count").setAttribute("aria-label", `${n} ${word}`);
  }

  // The title card's category row wraps. The follower line above it clips overflow.
  function metadataEnd() {
    const links = document.querySelectorAll('#channel-content [data-testid="title-card"] > div > a[href^="/category/"]');
    const link = [...links].find((link) => visible(link) && !link.closest("[inert]"));
    if (!link || !globalThis.KickModHydrated(link)) return null;
    // Keep the category and its tag group in place as counts arrive.
    return link.nextElementSibling?.matches("div") ? link.nextElementSibling : link;
  }

  globalThis.KickModChannel = { metadataEnd };

  function syncPlayer() {
    const slug = slugOf(location.pathname);
    const native = [...document.querySelectorAll(NATIVE)].some((el) => visible(el) && !el.closest("[inert]"));
    const viewers = slug ? viewersOf(slug) : null;
    const after = enabled && slug && !native && viewers !== null ? metadataEnd() : null;
    const row = after?.parentElement;
    document.querySelectorAll(`[${HOST_ATTR}]`).forEach((host) => {
      if (host.parentElement !== row) {
        host.remove();
      }
    });
    if (!row) {
      return;
    }
    let host = row.querySelector(`:scope > [${HOST_ATTR}]`);
    if (!host) {
      host = createPlayerCount();
      after.after(host);
    }
    fillPlayerCount(host, viewers);
  }

  // ---------------------------------------------------------------- sidebar

  const SIDE_STYLE = `
    :host { display: inline-flex; }
    span {
      font: 600 14px/20px Inter, system-ui, -apple-system, "Segoe UI", sans-serif;
      font-variant-numeric: tabular-nums; color: inherit; white-space: nowrap;
    }
  `;

  function createSideCount() {
    const host = document.createElement("span");
    host.setAttribute(SIDE_ATTR, "");
    const root = host.attachShadow({ mode: "open" });
    const style = document.createElement("style");
    style.textContent = SIDE_STYLE;
    root.append(style, document.createElement("span"));
    return host;
  }

  const channelLinks = () =>
    [...(document.getElementById("sidebar-wrapper")?.querySelectorAll('a[href^="/"]') || [])].filter(
      (link) => link.querySelector("img") && slugOf(link.getAttribute("href"))
    );

  /**
   * Where a channel's count is: { box, hide } — box gets our number, hide is Kick's "LIVE" text.
   * Kick's row: [avatar] [name / category] [dot + count]. With the count hidden, the count is a word.
   */
  function countSpot(link) {
    for (const box of link.querySelectorAll("div")) {
      const dot = box.firstElementChild;
      if (!dot || dot.tagName !== "DIV" || dot.children.length || !/\brounded-full\b/.test(dot.className) || box.querySelector("img")) {
        continue;
      }
      const words = [...box.children].filter((child) => child !== dot && !child.hasAttribute(SIDE_ATTR));
      const shown = words.map((child) => child.textContent.trim()).join(" ");
      return { box, hide: /\d/.test(shown) || !shown ? [] : words };
    }
    const leaf = [...link.querySelectorAll("span, div")].find(
      (el) => !el.children.length && LIVE_WORDS.test(el.textContent.trim()) && !/\btruncate\b/.test(el.className)
    );
    return leaf ? { box: leaf.parentElement, hide: [leaf], after: leaf } : null;
  }

  function unhide(element) {
    element.removeAttribute(HIDDEN_ATTR);
  }

  function syncSidebar() {
    const wanted = new Set();
    const lookups = [];
    if (enabled) {
      channelLinks().forEach((link) => {
        const spot = countSpot(link);
        if (!spot?.hide.length || !globalThis.KickModHydrated(link)) {
          return; // Kick shows a number (or nothing): leave it be
        }
        const slug = slugOf(link.getAttribute("href"));
        const viewers = viewersOf(slug);
        if (!cache.has(slug) || Date.now() - cache.get(slug).at > SIDE_TTL_MS) {
          lookups.push(slug);
        }
        if (viewers === null) {
          spot.hide.forEach(unhide);
          return;
        }
        let host = spot.box.querySelector(`:scope > [${SIDE_ATTR}]`);
        if (!host) {
          host = createSideCount();
          if (spot.after) {
            spot.after.after(host);
          } else {
            spot.box.appendChild(host);
          }
        }
        wanted.add(host);
        spot.hide.forEach((element) => element.setAttribute(HIDDEN_ATTR, ""));
        const label = host.shadowRoot.querySelector("span");
        const shown = compact(viewers);
        if (label.textContent !== shown) {
          label.textContent = shown;
        }
        host.title = text("viewersSide", { n: exact(viewers) });
      });
    }
    document.querySelectorAll(`[${SIDE_ATTR}]`).forEach((host) => {
      if (!wanted.has(host)) {
        host.parentElement?.querySelectorAll(`[${HIDDEN_ATTR}]`).forEach(unhide);
        host.remove();
      }
    });
    lookups.slice(0, MAX_SIDE).forEach((slug) => refresh(slug, SIDE_TTL_MS).then(schedule));
  }

  // ---------------------------------------------------------------- lifecycle

  function ensureStyle() {
    if (!document.getElementById(STYLE_ID)) {
      const style = document.createElement("style");
      style.id = STYLE_ID;
      style.textContent = `[${HIDDEN_ATTR}] { display: none !important; }`;
      (document.head || document.documentElement).appendChild(style);
    }
  }

  function sync() {
    frame = 0;
    if (!alive()) {
      shutdown();
      return;
    }
    if (enabled) {
      ensureStyle();
    }
    syncPlayer();
    syncSidebar();
  }

  function schedule() {
    if (running && !frame) {
      frame = requestAnimationFrame(sync);
    }
  }

  function tick() {
    if (!alive()) {
      shutdown();
      return;
    }
    if (!enabled || document.visibilityState !== "visible") {
      return;
    }
    const slug = slugOf(location.pathname);
    if (slug && ![...document.querySelectorAll(NATIVE)].some(visible)) {
      refresh(slug, CHANNEL_TTL_MS).then(schedule);
    }
    schedule();
  }

  function clearAll() {
    document.querySelectorAll(`[${HOST_ATTR}], [${SIDE_ATTR}]`).forEach((host) => host.remove());
    document.querySelectorAll(`[${HIDDEN_ATTR}]`).forEach(unhide);
    document.getElementById(STYLE_ID)?.remove();
  }

  function stop() {
    running = false;
    observer?.disconnect();
    observer = null;
    clearInterval(timer);
    timer = 0;
    cancelAnimationFrame(frame);
    frame = 0;
    clearAll();
  }

  function shutdown() {
    stop();
    document.removeEventListener("visibilitychange", tick);
  }

  const restricted = () => globalThis.KickModPageState?.blocked === true;

  function start() {
    if (running || !enabled || restricted() || !alive()) {
      return;
    }
    running = true;
    observer = new MutationObserver(schedule);
    observer.observe(document.body || document.documentElement, { childList: true, subtree: true, characterData: true });
    timer = setInterval(tick, 5000);
    tick();
  }

  globalThis.KickModPageState?.onChange((blocked) => (blocked ? stop() : start()));

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local" || !alive()) {
      return;
    }
    if (changes[LANG_KEY]) {
      lang = KickModText.language(changes[LANG_KEY].newValue);
      schedule();
    }
    if (changes[SETTING_KEY]) {
      enabled = changes[SETTING_KEY].newValue !== false;
      if (enabled) {
        start();
      } else {
        stop();
      }
    }
  });

  // Kick's page never reaches "complete" (media keeps loading): wait a moment after the DOM is
  // ready instead, so React has hydrated before anything of ours goes in
  const ready = new Promise((resolve) => {
    if (document.readyState !== "loading") {
      resolve();
    } else {
      document.addEventListener("DOMContentLoaded", resolve, { once: true });
    }
  }).then(() => new Promise((resolve) => setTimeout(resolve, START_DELAY_MS)));

  Promise.all([
    chrome.storage.local
      .get([SETTING_KEY, LANG_KEY])
      .then((data) => {
        enabled = data[SETTING_KEY] !== false;
        lang = KickModText.language(data[LANG_KEY]);
      })
      .catch(() => {}),
    ready
  ]).then(() => {
    document.addEventListener("visibilitychange", tick);
    start();
  });
})();
