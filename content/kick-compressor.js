/*
 * Audio compressor: evens out loud and quiet sounds of the stream (Web Audio DynamicsCompressor).
 * The Player > Volume > "Audio compressor" switch in the settings (stored) decides whether the
 * feature is there at all: on, a button with equalizer bars sits in the player bar's left group,
 * just right of Kick's "LIVE" badge; off, there is no button and the sound is never compressed.
 * The button itself turns compression on and off for this tab only (not stored): it starts off
 * on every page load, and switching the feature off resets it.
 *
 * Audio safety. Once a <video> is routed through an AudioContext it can't be taken out again, so:
 *   - it is only routed when its media can be read (Kick plays through Media Source: a handle or a
 *     blob: URL). A cross-origin source without CORS would come out silent, so it is left alone and
 *     the button says the compressor can't work there;
 *   - the context is only made inside a click or key press, so the browser lets it run at once;
 *   - switched off (button, settings, page restricted, extension reloaded) the graph is not torn
 *     down but bypassed: the video plays straight to the speakers through the same context.
 */
(() => {
  try {
    if (localStorage.getItem("kickmod:off") === "1") {
      return; // KickMod is switched off in the popup (see kick-runtime-gate.js)
    }
  } catch {
    /* no page storage (sandboxed frame): run as usual */
  }
  if (window.top !== window || globalThis.__kickmodCompressor) {
    return;
  }
  globalThis.__kickmodCompressor = true;

  const SETTING_KEY = "kickmod:audioCompressor";
  const LANG_KEY = "kickmod:lang";
  const HOST_ATTR = "data-kickmod-compressor";
  const FULLSCREEN = '[data-testid="video-player-fullscreen"]';
  // Kick's "LIVE" badge in the left group: a button with the "Online" dot
  const LIVE_ICON = 'svg[data-ds-icon="Online"]';
  const GREEN = "#53fc18";
  const NOT_CHANNELS = new Set([
    "browse", "following", "categories", "category", "search", "settings", "dashboard",
    "subscriptions", "transactions", "clips", "auth", "login", "signup", "wallet",
    "drops", "rewards-hub", "events", "about", "help", "terms-of-service", "privacy-policy", "community-guidelines"
  ]);
  // a gentle broadcast-style setting: quiet speech up, sudden peaks down, then a little makeup gain
  const SETTINGS = { threshold: -28, knee: 24, ratio: 5, attack: 0.006, release: 0.25 };
  const MAKEUP = 1.35;

  let featureOn = false; // the settings switch: the button exists
  let active = false; // the button: compression is running (this tab only)
  let lang = "en";
  let ctx = null;
  const graphs = new Map(); // video -> { source, compressor, makeup }
  let observer = null;
  let frame = 0;
  let aliveTimer = 0;
  let stopped = false;

  const alive = () => Boolean(globalThis.chrome?.runtime?.id);
  const text = (key) => KickModText.get(lang, key);
  const compressing = () => featureOn && active && !stopped;
  const findVideo = () => document.getElementById("video-player") || document.querySelector("video");

  function onChannelPage() {
    const first = location.pathname.split("/")[1]?.toLowerCase() || "";
    return first !== "" && !NOT_CHANNELS.has(first);
  }

  // ---------------------------------------------------------------- audio

  /** Whether the video's audio can be read: through Media Source, a blob, or this origin. */
  function readable(video) {
    if (video.srcObject) {
      return true; // MediaSourceHandle / MediaSource / MediaStream: data the page itself fed in
    }
    const src = video.currentSrc || video.src;
    if (!src) {
      return false; // nothing loaded yet: ask again later
    }
    if (src.startsWith("blob:")) {
      return true;
    }
    try {
      return new URL(src, location.href).origin === location.origin;
    } catch {
      return false;
    }
  }

  function route(graph, on) {
    const { source, compressor, makeup } = graph;
    try {
      source.disconnect();
      compressor.disconnect();
      makeup.disconnect();
      if (on) {
        source.connect(compressor);
        compressor.connect(makeup);
        makeup.connect(ctx.destination);
      } else {
        source.connect(ctx.destination); // bypass: never silent
      }
    } catch {
      /* a closed context: nothing to route */
    }
  }

  /** Route the video through the compressor; only from a user gesture the first time. */
  function attach(video, fromGesture) {
    if (!video || !readable(video)) {
      return false;
    }
    if (!ctx) {
      if (!fromGesture) {
        return false;
      }
      try {
        ctx = new AudioContext({ latencyHint: "playback" });
      } catch {
        return false;
      }
      ctx.addEventListener("statechange", () => {
        if (ctx.state !== "running" && ctx.state !== "closed") {
          waitForGesture(); // the browser paused it: resume on the next click or key
        }
      });
    }
    if (ctx.state !== "running") {
      ctx.resume().catch(() => {});
    }
    let graph = graphs.get(video);
    if (!graph) {
      try {
        const source = ctx.createMediaElementSource(video);
        const compressor = ctx.createDynamicsCompressor();
        Object.entries(SETTINGS).forEach(([name, value]) => {
          compressor[name].value = value;
        });
        const makeup = ctx.createGain();
        makeup.gain.value = MAKEUP;
        graph = { source, compressor, makeup };
        graphs.set(video, graph);
      } catch {
        return false; // already routed by someone else: leave it as it is
      }
    }
    route(graph, compressing());
    return true;
  }

  function applyRouting() {
    graphs.forEach((graph, video) => {
      if (!video.isConnected && !compressing()) {
        graphs.delete(video);
      }
      route(graph, compressing());
    });
    if (compressing() && ctx) {
      attach(findVideo(), false); // a new <video> after navigation: the context already runs
      if (ctx.state !== "running") {
        waitForGesture();
      }
    }
  }

  let waiting = false;
  function onGesture() {
    waiting = false;
    document.removeEventListener("pointerdown", onGesture, true);
    document.removeEventListener("keydown", onGesture, true);
    if (stopped || !alive()) {
      return;
    }
    if (ctx && ctx.state !== "running") {
      ctx.resume().catch(() => {});
    }
    if (compressing()) {
      attach(findVideo(), true);
      render();
    }
  }

  function waitForGesture() {
    if (waiting || stopped) {
      return;
    }
    waiting = true;
    document.addEventListener("pointerdown", onGesture, true);
    document.addEventListener("keydown", onGesture, true);
  }

  // ---------------------------------------------------------------- the button

  // the size of Kick's own player buttons; the tooltip copies Kick's (white card above, arrow down)
  const STYLE = `
    :host { display: inline-flex; flex: none; align-items: center; justify-content: center; position: relative; width: 48px; height: 48px; }
    button {
      position: relative; display: inline-flex; align-items: center; justify-content: center;
      width: 100%; height: 100%; margin: 0; padding: 0;
      border: 0; border-radius: 8px; background: transparent; color: #fff; cursor: pointer;
      transition: background-color .15s ease, color .15s ease;
    }
    button:hover { background: rgba(255, 255, 255, .12); }
    button:focus-visible { outline: 2px solid ${GREEN}; outline-offset: -2px; }
    button[aria-pressed="true"] { color: ${GREEN}; }
    button[aria-pressed="true"]::after {
      content: ""; position: absolute; left: 50%; bottom: 8px; width: 4px; height: 4px; margin-left: -2px;
      border-radius: 50%; background: ${GREEN}; box-shadow: 0 0 6px rgba(83, 252, 24, .8);
    }
    button.blocked { opacity: .45; cursor: not-allowed; }
    svg { width: 20px; height: 20px; fill: none; stroke: currentColor; stroke-width: 2.2; stroke-linecap: round; }
    .tip {
      position: fixed; z-index: 2147483000; box-sizing: border-box; width: max-content; max-width: 260px;
      padding: 8px; border-radius: 8px; pointer-events: none; text-align: center;
      background: #fff; color: rgb(9, 11, 15);
      box-shadow: 0 -1px 8px rgba(9, 11, 15, .3), 0 4px 32px rgba(9, 11, 15, .3);
      font: 400 14px/20px Inter, system-ui, -apple-system, sans-serif;
      opacity: 0; visibility: hidden; transition: opacity .12s ease;
    }
    .tip::after {
      content: ""; position: absolute; left: var(--arrow, 50%); bottom: -4px; width: 8px; height: 8px;
      margin-left: -4px; background: #fff; transform: rotate(45deg);
    }
    .tip.show { opacity: 1; visibility: visible; }
    .tip small { display: block; font-size: 12px; line-height: 16px; color: rgb(84, 90, 99); }
    .tip small:empty { display: none; }
  `;

  function createButton() {
    const host = document.createElement("span");
    host.setAttribute(HOST_ATTR, "");
    const root = host.attachShadow({ mode: "open" });
    const style = document.createElement("style");
    style.textContent = STYLE;
    const button = document.createElement("button");
    button.type = "button";
    // equalizer: four vertical bars of different heights (constant markup)
    button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 9.5v5M9.67 5.5v13M14.33 8v8M19 4v16"/></svg>';
    const tip = document.createElement("span");
    tip.className = "tip";
    tip.setAttribute("role", "tooltip");
    tip.innerHTML = "<span></span><small></small>"; // constant markup, text set in render()
    root.append(style, button, tip);

    const show = () => {
      tip.classList.add("show");
      const box = button.getBoundingClientRect();
      const middle = box.left + box.width / 2;
      const left = Math.min(Math.max(8, middle - tip.offsetWidth / 2), innerWidth - tip.offsetWidth - 8);
      tip.style.setProperty("--arrow", `${Math.round(middle - left)}px`);
      Object.assign(tip.style, { left: `${left}px`, top: `${Math.max(8, box.top - tip.offsetHeight - 6)}px` });
    };
    const hide = () => tip.classList.remove("show");
    button.addEventListener("mouseenter", show);
    button.addEventListener("focus", show);
    button.addEventListener("mouseleave", hide);
    button.addEventListener("blur", hide);
    button.addEventListener("click", () => {
      const video = findVideo();
      if (video && !readable(video) && !graphs.has(video)) {
        render();
        show();
        return; // can't be compressed: the audio stays exactly as it is
      }
      active = !active; // this tab only: the stored switch is the settings' alone
      if (compressing()) {
        attach(video, true); // inside the click: the context may start here
      }
      applyRouting();
      render();
      show();
    });
    // keep Kick's player from reading these as clicks on the video or as its own hotkeys
    ["click", "dblclick", "pointerdown", "pointerup", "mousedown", "mouseup"].forEach((type) => {
      host.addEventListener(type, (event) => event.stopPropagation());
    });
    host.addEventListener("keydown", (event) => {
      if (event.key === " " || event.key === "Enter") {
        event.stopPropagation();
      }
    });
    return host;
  }

  const hosts = () => [...document.querySelectorAll(`[${HOST_ATTR}]`)];

  function render() {
    const video = findVideo();
    const blocked = Boolean(video) && !graphs.has(video) && Boolean(video.currentSrc || video.src || video.srcObject) && !readable(video);
    hosts().forEach((host) => {
      const button = host.shadowRoot.querySelector("button");
      const on = compressing() && !blocked;
      const title = blocked ? text("compBlocked") : text(on ? "compOn" : "compOff");
      button.setAttribute("aria-pressed", String(on));
      button.setAttribute("aria-label", title);
      button.classList.toggle("blocked", blocked);
      host.shadowRoot.querySelector(".tip > span").textContent = title;
      host.shadowRoot.querySelector(".tip > small").textContent = blocked ? "" : text("compNote");
    });
  }

  /**
   * Where the button goes: Kick's left-hand group of player buttons (play, volume, time, LIVE),
   * right after the "LIVE" badge. Without a badge (a recording) it goes at the group's end.
   * Never inside the volume group, so the volume slider only opens over Kick's own button.
   */
  function slot() {
    if (!onChannelPage()) {
      return null;
    }
    const fullscreen = document.querySelector(FULLSCREEN);
    const bar = fullscreen?.closest(".z-controls");
    if (!bar) {
      return null;
    }
    const left = [...bar.children].find(
      (part) => !part.contains(fullscreen) && !part.matches("[data-kickmod-player]") && getComputedStyle(part).position !== "absolute"
    );
    if (!left) {
      return null;
    }
    const live = [...left.children].find((child) => child.querySelector(LIVE_ICON));
    const kids = [...left.children].filter((child) => !child.hasAttribute(HOST_ATTR));
    return { group: left, after: live || kids[kids.length - 1] || null };
  }

  function sync() {
    frame = 0;
    if (!alive()) {
      shutdown();
      return;
    }
    const place = stopped || !featureOn ? null : slot();
    hosts().forEach((host) => {
      if (!place || host.parentElement !== place.group || host.previousElementSibling !== place.after) {
        host.remove();
      }
    });
    if (place && !place.group.querySelector(`:scope > [${HOST_ATTR}]`)) {
      const host = createButton();
      if (place.after) {
        place.after.after(host);
      } else {
        place.group.prepend(host);
      }
      // the same size as Kick's own buttons in that group (play, mute)
      const like = place.group.querySelector('button[data-icon-only="true"]');
      if (like?.offsetWidth) {
        host.style.width = `${like.offsetWidth}px`;
        host.style.height = `${like.offsetHeight}px`;
      }
      render();
    }
    if (compressing()) {
      const video = findVideo();
      if (!ctx) {
        waitForGesture(); // no context yet: the next click or key makes one
      } else if (video && !graphs.has(video)) {
        attach(video, false);
        render();
      }
    }
  }

  function schedule() {
    if (!frame && !stopped) {
      frame = requestAnimationFrame(sync);
    }
  }

  // ---------------------------------------------------------------- lifecycle

  function stop() {
    stopped = true;
    observer?.disconnect();
    observer = null;
    cancelAnimationFrame(frame);
    frame = 0;
    document.removeEventListener("pointerdown", onGesture, true);
    document.removeEventListener("keydown", onGesture, true);
    waiting = false;
    applyRouting(); // bypass: the sound carries on untouched
    hosts().forEach((host) => host.remove());
  }

  function shutdown() {
    stop();
    clearInterval(aliveTimer);
  }

  const restricted = () => globalThis.KickModPageState?.blocked === true;

  function start() {
    if (restricted() || !alive()) {
      return;
    }
    stopped = false;
    observer?.disconnect();
    observer = new MutationObserver(schedule);
    observer.observe(document.documentElement, { childList: true, subtree: true });
    applyRouting();
    if (compressing() && !ctx) {
      waitForGesture(); // switched on earlier: start with the first click or key on the page
    }
    sync();
  }

  globalThis.KickModPageState?.onChange((blocked) => (blocked ? stop() : start()));

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local" || !alive()) {
      return;
    }
    if (changes[LANG_KEY]) {
      lang = KickModText.language(changes[LANG_KEY].newValue);
      render();
    }
    if (changes[SETTING_KEY]) {
      featureOn = changes[SETTING_KEY].newValue === true;
      if (!featureOn) {
        active = false; // the feature is gone: no compression, and the button starts off next time
      }
      applyRouting(); // off: bypass, the sound plays straight through
      sync(); // the button appears or goes at once
      render();
    }
  });

  // the extension was reloaded or removed: leave the sound playing, untouched
  aliveTimer = setInterval(() => {
    if (!alive()) {
      shutdown();
    }
  }, 2000);

  // the source of the video changes (another stream, Kick's recording): see if it can be read now
  document.addEventListener("loadedmetadata", () => {
    if (!stopped) {
      schedule();
      render();
    }
  }, true);

  chrome.storage.local
    .get([SETTING_KEY, LANG_KEY])
    .then((data) => {
      featureOn = data[SETTING_KEY] === true;
      lang = KickModText.language(data[LANG_KEY]);
    })
    .catch(() => {})
    .finally(start);
})();
