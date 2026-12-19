/*
 * Playback speed and -10 / -5 / +5 / +10 s buttons in the middle of Kick's player bar.
 * On a live stream the player must never run out of buffer: a jump forward stops just short of
 * the buffered end, and a faster speed falls back to 1x once it has caught up. A jump back uses the
 * buffer when it reaches far enough, and Kick's own rewind recording (kick-player-page.js) when it
 * does not or when the player pulls back to live.
 */
(() => {
  try {
    if (localStorage.getItem("kickmod:off") === "1") {
      return; // KickMod is switched off in the popup (see kick-runtime-gate.js)
    }
  } catch {
    /* no page storage (sandboxed frame): run as usual */
  }
  const SETTING_KEY = "kickmod:playerControls";
  const LANG_KEY = "kickmod:lang";
  const HOST_ATTR = "data-kickmod-player";
  const RATES = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];
  const STEPS = [-10, -5, 5, 10];
  const EDGE_MARGIN_S = 0.15; // never seek closer than this to the buffered end
  const BACK_MARGIN_S = 0.1;
  const WATCH_MS = 100;
  const REWIND_EVENT = "kickmod:kick-rewind";
  const HOLD_CHECKS_MS = [300, 1200]; // when to look whether a jump back stayed put
  const MENU_LINGER_MS = 600; // the pointer may stray this long before the speed list closes
  const GAP_PX = 8; // kept free between our buttons and Kick's
  // tried in turn when the bar is narrow; below the last one the buttons are hidden
  const FITS = ["full", "compact", "speed"];

  let enabled = true;
  let lang = "en";
  let boosted = null; // the video running faster than 1x because of us
  let watcher = null;
  let frame = 0;
  let holdTimers = [];

  const alive = () => Boolean(globalThis.chrome?.runtime?.id);
  const findVideo = () => document.getElementById("video-player") || document.querySelector("video");
  const isLive = (video) => video.duration === Infinity;

  /** The buffered stretch the playhead is in (the last one if it is in none). */
  function bufferedRange(video) {
    const { buffered, currentTime } = video;
    for (let i = buffered.length - 1; i >= 0; i -= 1) {
      if (currentTime >= buffered.start(i) - 0.5 && currentTime <= buffered.end(i) + 0.5) {
        return { start: buffered.start(i), end: buffered.end(i) };
      }
    }
    const last = buffered.length - 1;
    return last < 0 ? null : { start: buffered.start(last), end: buffered.end(last) };
  }

  // a faster speed eats the buffer faster, so it has to let go a little earlier
  const releaseAt = (rate) => 0.2 + (rate - 1) * 0.5;

  function caughtUp(video) {
    const range = bufferedRange(video);
    return isLive(video) && range && range.end - video.currentTime <= releaseAt(video.playbackRate);
  }

  function stopWatching() {
    clearInterval(watcher);
    watcher = null;
    boosted = null;
  }

  function backToNormal() {
    const video = boosted || findVideo();
    stopWatching();
    if (video) {
      video.playbackRate = 1;
    }
    showRate();
  }

  function watch() {
    if (!boosted?.isConnected) {
      stopWatching();
    } else if (caughtUp(boosted)) {
      backToNormal();
    }
  }

  function setRate(rate) {
    const video = findVideo();
    if (!video) {
      return;
    }
    stopWatching();
    video.playbackRate = rate;
    if (rate > 1) {
      boosted = video;
      watcher = setInterval(watch, WATCH_MS);
      watch(); // already at the live edge: straight back to 1x
    }
    showRate();
  }

  /** Ask Kick's own timeline to go somewhere; false where it has no rewind. */
  const kickRewind = (request) =>
    !document.dispatchEvent(new CustomEvent(REWIND_EVENT, { detail: JSON.stringify(request), cancelable: true }));

  function stopHolding() {
    holdTimers.forEach(clearTimeout);
    holdTimers = [];
  }

  /** Kick's player may pull straight back to live after a jump: then rewind through Kick instead. */
  function hold(video, target, behind, delta) {
    const from = performance.now();
    const slack = Math.max(1.5, Math.abs(delta) * 0.6);
    holdTimers = HOLD_CHECKS_MS.map((wait) =>
      setTimeout(() => {
        const played = ((performance.now() - from) / 1000) * video.playbackRate;
        if (video.isConnected && isLive(video) && video.currentTime - target - played > slack) {
          stopHolding();
          kickRewind({ behind });
        }
      }, wait)
    );
  }

  function seek(delta) {
    const video = findVideo();
    const range = video && bufferedRange(video);
    // NaN: Kick is switching between the stream and its recording
    if (!video || !range || Number.isNaN(video.duration)) {
      return;
    }
    stopHolding();
    const now = video.currentTime;
    if (!isLive(video)) {
      const end = Math.max(video.duration - BACK_MARGIN_S, 0);
      // Kick's rewind recording stops short of live: stepping past it returns to the stream
      if (delta > 0 && now + delta >= end && kickRewind({ live: true })) {
        return;
      }
      video.currentTime = Math.min(Math.max(now + delta, 0), end);
    } else if (delta < 0) {
      const target = now + delta;
      const behind = range.end - target; // seconds behind live
      const earliest = range.start + BACK_MARGIN_S;
      if (target >= earliest) {
        video.currentTime = target;
        hold(video, target, behind, delta);
      } else if (!kickRewind({ behind })) {
        video.currentTime = Math.min(now, earliest); // no recording: as far back as there is
      }
    } else {
      const limit = range.end - EDGE_MARGIN_S;
      if (now + delta < limit) {
        video.currentTime = now + delta;
        return;
      }
      // "forward" never goes backwards, even if we are already past the limit
      if (limit > now) {
        video.currentTime = limit;
      }
      backToNormal();
    }
  }

  const arrow = (delta) =>
    `<svg viewBox="0 0 24 24" aria-hidden="true">${
      delta < 0
        ? '<path d="M12 4a8.5 8.5 0 1 1-8.2 10.7M12 4 8.8 1.8M12 4 8.8 6.6M12 4c-3.6 0-6.8 2.3-8 5.5"/>'
        : '<path d="M12 4a8.5 8.5 0 1 0 8.2 10.7M12 4l3.2-2.2M12 4l3.2 2.6M12 4c3.6 0 6.8 2.3 8 5.5"/>'
    }<text x="12" y="15.8">${Math.abs(delta)}</text></svg>`;

  const STYLE = `
    :host {
      position: absolute; top: 50%; transform: translateY(-50%); z-index: 1;
      display: inline-flex; align-items: center; width: max-content;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    }
    :host([data-fit="compact"]) .seek { width: 26px; }
    :host([data-fit="compact"]) .rate { min-width: 42px; padding: 0 2px; }
    :host([data-fit="speed"]) .seek { display: none; }
    .bar { display: inline-flex; align-items: center; gap: 2px; }
    button {
      display: inline-flex; align-items: center; justify-content: center; height: 32px; margin: 0; padding: 0;
      border: 0; border-radius: 8px; background: transparent; color: #fff; font: inherit; cursor: pointer;
    }
    button:hover { background: rgba(255,255,255,0.12); color: #53fc18; }
    button:focus-visible { outline: 2px solid #53fc18; outline-offset: -2px; }
    .seek { width: 32px; }
    svg { width: 22px; height: 22px; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
    text { fill: currentColor; stroke: none; font-size: 8.5px; font-weight: 700; text-anchor: middle; }
    .speed { position: relative; display: inline-flex; }
    /* bridges the gap under the list, so the pointer never leaves it on the way up */
    .menu::after { content: ""; position: absolute; top: 100%; left: 0; right: 0; height: 12px; }
    .rate { min-width: 50px; padding: 0 6px; font-size: 12px; font-weight: 700; font-variant-numeric: tabular-nums; }
    .menu {
      position: absolute; bottom: calc(100% + 8px); left: 50%; transform: translateX(-50%);
      background: rgba(27,32,38,0.92); border: 1px solid rgba(255,255,255,0.10); border-top-color: rgba(255,255,255,0.18);
      box-shadow: 0 16px 40px rgba(0,0,0,0.45); backdrop-filter: saturate(140%) blur(16px);
    }
    .menu { z-index: 5; display: flex; flex-direction: column; gap: 2px; padding: 6px; border-radius: 12px; }
    .menu[hidden] { display: none; }
    .menu button { min-width: 68px; height: 28px; font-size: 12px; font-weight: 600; font-variant-numeric: tabular-nums; }
    .menu button[aria-checked="true"] { color: #53fc18; background: rgba(83,252,24,0.10); }
  `;

  function createControls() {
    const host = document.createElement("span");
    host.setAttribute(HOST_ATTR, "");
    const root = host.attachShadow({ mode: "open" });
    const style = document.createElement("style");
    style.textContent = STYLE;
    const bar = document.createElement("span");
    bar.className = "bar";

    STEPS.forEach((delta) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "seek";
      button.dataset.delta = String(delta);
      button.innerHTML = arrow(delta); // constant markup
      button.addEventListener("click", () => seek(delta));
      bar.appendChild(button);
    });

    const speed = document.createElement("span");
    speed.className = "speed";
    const trigger = document.createElement("button");
    trigger.type = "button";
    trigger.className = "rate";
    trigger.setAttribute("aria-haspopup", "menu");
    trigger.setAttribute("aria-expanded", "false");
    const menu = document.createElement("span");
    menu.className = "menu";
    menu.setAttribute("role", "menu");
    menu.hidden = true;
    let lingering = null;
    const setMenu = (open) => {
      clearTimeout(lingering);
      menu.hidden = !open;
      trigger.setAttribute("aria-expanded", String(open));
    };
    trigger.addEventListener("click", () => setMenu(menu.hidden));
    RATES.forEach((rate) => {
      const option = document.createElement("button");
      option.type = "button";
      option.setAttribute("role", "menuitemradio");
      option.dataset.rate = String(rate);
      option.textContent = `${rate}x`;
      option.addEventListener("click", () => {
        setMenu(false);
        setRate(rate);
      });
      menu.appendChild(option);
    });
    speed.append(trigger, menu);
    bar.appendChild(speed);
    root.append(style, bar);

    // keep Kick's player from reading these as clicks on the video or as its own hotkeys
    ["click", "dblclick", "pointerdown", "pointerup", "mousedown", "mouseup"].forEach((type) => {
      host.addEventListener(type, (event) => event.stopPropagation());
    });
    host.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && !menu.hidden) {
        setMenu(false);
        trigger.focus();
      }
      if (event.key === " " || event.key === "Enter" || event.key === "Escape") {
        event.stopPropagation();
      }
    });
    // leaving closes the list only after a moment, and coming back keeps it
    host.addEventListener("mouseenter", () => clearTimeout(lingering));
    host.addEventListener("mouseleave", () => {
      clearTimeout(lingering);
      lingering = setTimeout(() => setMenu(false), MENU_LINGER_MS);
    });
    host.closeMenu = () => setMenu(false);
    return host;
  }

  const hosts = () => [...document.querySelectorAll(`[${HOST_ATTR}]`)];

  function showRate() {
    const rate = findVideo()?.playbackRate || 1;
    const label = `${rate.toFixed(2)}x`;
    hosts().forEach((host) => {
      const trigger = host.shadowRoot.querySelector(".rate");
      if (trigger.textContent !== label) {
        trigger.textContent = label;
      }
      host.shadowRoot.querySelectorAll("[data-rate]").forEach((option) => {
        option.setAttribute("aria-checked", String(Number(option.dataset.rate) === rate));
      });
    });
  }

  function label() {
    hosts().forEach((host) => {
      host.shadowRoot.querySelectorAll(".seek").forEach((button) => {
        const delta = Number(button.dataset.delta);
        const text = KickModText.get(lang, delta < 0 ? "back" : "forward", { n: Math.abs(delta) });
        button.title = text;
        button.setAttribute("aria-label", text);
      });
      const trigger = host.shadowRoot.querySelector(".rate");
      trigger.title = KickModText.get(lang, "speed");
      trigger.setAttribute("aria-label", KickModText.get(lang, "speed"));
    });
  }

  const FULLSCREEN = '[data-testid="video-player-fullscreen"]';
  // first path segments on kick.com that are not channels (Home has a player of its own)
  const NOT_CHANNELS = new Set([
    "browse", "following", "categories", "category", "search", "settings", "dashboard",
    "subscriptions", "transactions", "clips", "videos", "auth", "login", "signup", "wallet",
    "drops", "rewards-hub", "events", "about", "help", "terms-of-service", "privacy-policy", "community-guidelines"
  ]);
  const onChannelPage = () => {
    const first = location.pathname.split("/")[1]?.toLowerCase() || "";
    return first !== "" && !NOT_CHANNELS.has(first);
  };
  const controlBar = () => (onChannelPage() ? document.querySelector(FULLSCREEN)?.closest(".z-controls") : null);

  /**
   * The bar's two button groups: play, volume and time on the left; clip, theatre and fullscreen
   * on the right. The bar also holds the full-width timeline, which floats above them.
   */
  function sides(bar) {
    const parts = [...bar.children].filter((part) => !part.hasAttribute(HOST_ATTR));
    const right = parts.find((part) => part.querySelector(FULLSCREEN));
    const left = parts.find((part) => part !== right && getComputedStyle(part).position !== "absolute");
    return left && right ? { left, right } : null;
  }

  /** In the exact middle of the bar, moved or slimmed only as far as Kick's own buttons require. */
  function place() {
    hosts().forEach((host) => {
      const bar = host.parentElement;
      const box = bar.getBoundingClientRect();
      const groups = box.width && sides(bar);
      if (!groups) {
        return;
      }
      // Kick's left group now grows across the entire unused space. Its
      // visible controls (including the expanded volume slider) set the edge.
      const buttons = groups.left.getBoundingClientRect();
      host.style.top = `${buttons.top + buttons.height / 2 - box.top - bar.clientTop}px`;
      const from = Math.max(buttons.left,
        ...[...groups.left.children].map((el) => el.getBoundingClientRect().right)) + GAP_PX;
      const to = groups.right.getBoundingClientRect().left - GAP_PX;
      const fits = FITS.some((fit) => {
        host.dataset.fit = fit;
        const width = host.offsetWidth;
        if (width > to - from) {
          return false;
        }
        const left = Math.min(Math.max(box.left + (box.width - width) / 2, from), to - width);
        host.style.left = `${left - box.left - bar.clientLeft}px`;
        return true;
      });
      host.style.visibility = fits ? "" : "hidden";
    });
  }

  // the stream time grows and the volume slider opens: place again whenever a side changes size
  const resizes = new ResizeObserver(place);
  let observed = [];

  function sync() {
    frame = 0;
    if (!alive()) {
      shutdown();
      return;
    }
    const bar = enabled ? controlBar() : null;
    hosts().forEach((host) => {
      if (host.parentElement !== bar) {
        host.remove();
      }
    });
    if (bar && !bar.querySelector(`:scope > [${HOST_ATTR}]`)) {
      if (!globalThis.KickModHydrated(bar)) return;
      bar.appendChild(createControls());
      label();
      showRate();
    }
    const groups = bar && sides(bar);
    const parts = groups ? [bar, groups.left, ...groups.left.children, groups.right] : [];
    if (parts.length === observed.length && parts.every((el, i) => el === observed[i])) return;
    resizes.disconnect();
    observed = parts;
    parts.forEach((part) => resizes.observe(part));
    place();
  }

  const observer = new MutationObserver(() => {
    if (!frame) {
      frame = requestAnimationFrame(sync);
    }
  });

  /** A press anywhere else closes the speed list at once. */
  function onPressOutside(event) {
    const path = event.composedPath();
    hosts().forEach((host) => {
      if (!path.includes(host)) {
        host.closeMenu?.();
      }
    });
  }

  function shutdown() {
    document.removeEventListener("pointerdown", onPressOutside, true);
    stopHolding();
    observer.disconnect();
    resizes.disconnect();
    observed = [];
    cancelAnimationFrame(frame);
    frame = 0;
    backToNormal();
    hosts().forEach((host) => host.remove());
  }

  // a region-restricted / 403 page has no player: everything rests there (kick-page-state.js)
  const restricted = () => globalThis.KickModPageState?.blocked === true;
  let loaded = false;

  function resume() {
    if (!loaded || restricted() || !alive()) {
      return;
    }
    document.addEventListener("pointerdown", onPressOutside, true);
    observer.observe(document.documentElement, { childList: true, subtree: true });
    sync();
  }

  globalThis.KickModPageState?.onChange((blocked) => (blocked ? shutdown() : resume()));

  document.addEventListener("pointerdown", onPressOutside, true);
  // media events do not bubble: listen on the way down
  document.addEventListener("ratechange", showRate, true);
  document.addEventListener(
    "waiting",
    (event) => {
      // a seek also "waits" for a moment; only a real stall should stop the faster speed
      if (event.target === boosted && isLive(boosted) && !boosted.seeking) {
        backToNormal();
      }
    },
    true
  );
  document.addEventListener(
    "emptied",
    (event) => {
      if (event.target === boosted) {
        stopHolding();
        backToNormal(); // another stream was loaded
      }
    },
    true
  );

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local") {
      return;
    }
    if (changes[SETTING_KEY]) {
      enabled = changes[SETTING_KEY].newValue !== false;
      if (!enabled && boosted) {
        backToNormal();
      }
      if (!restricted()) {
        sync();
      }
    }
    if (changes[LANG_KEY]) {
      lang = KickModText.language(changes[LANG_KEY].newValue);
      label();
    }
  });

  chrome.storage.local
    .get([SETTING_KEY, LANG_KEY])
    .then((data) => {
      enabled = data[SETTING_KEY] !== false;
      lang = KickModText.language(data[LANG_KEY]);
    })
    .catch(() => {})
    .finally(() => {
      loaded = true;
      if (restricted()) {
        shutdown();
      } else {
        observer.observe(document.documentElement, { childList: true, subtree: true });
        sync();
      }
    });
})();
