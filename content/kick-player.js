/*
 * Playback speed and -10 / -5 / +5 / +10 s buttons in the middle of Kick's player bar.
 * On a live stream the player must never run out of buffer: a jump forward stops just short of
 * the buffered end, and a faster speed falls back to 1x once it has caught up. A jump back uses the
 * buffer when it reaches far enough, and Kick's own rewind recording (kick-player-page.js) when it
 * does not or when the player pulls back to live.
 */
KickModRuntime.mount((life) => {
  const { setTimeout, clearTimeout, setInterval, clearInterval, requestAnimationFrame, cancelAnimationFrame } = life;
  const SETTING_KEY = "kickmod:playerControls";
  const CATCH_UP_KEY = "kickmod:catchUpLive";
  const DELAY_KEY = "kickmod:catchDelay";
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

  const alive = () => life.active && Boolean(globalThis.chrome?.runtime?.id);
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

  // The live edge is an estimate, not the timestamp at the broadcaster.
  // Sample the low point across a segment cycle rather than speeding up at
  // every chunk arrival. Never spend the last second of playable media.
  let catchUp = false;
  let delay = "auto";
  let liveSession = null;

  function releaseRate(session) {
    const { video, rate } = session;
    if (rate && Math.abs(video.playbackRate - rate) < .001) video.playbackRate = 1;
    session.rate = 0;
    session.samples.length = 0;
  }

  function stopCatchUp() {
    if (!liveSession) return;
    clearInterval(liveSession.timer);
    releaseRate(liveSession);
    liveSession = null;
  }

  function recoverBuffer(session) {
    releaseRate(session);
    // Kick briefly replaces the buffer on a seek. Wait for healthy samples
    // without treating the player's own seek as a network stall.
    if (performance.now() < session.seekUntil) return;
    session.recoverUntil = performance.now() + 8000;
    session.unstableUntil = performance.now() + 30000;
  }

  function sampleLive() {
    const session = liveSession;
    const { video, samples } = session;
    if (!alive() || !video.isConnected || session.path !== location.pathname || restricted()) {
      stopCatchUp();
      return;
    }
    // Let manual rate controls (including Kick's) own the rate until reset.
    if (session.manual || boosted || Math.abs(video.playbackRate - (session.rate || 1)) > .001) {
      session.rate = 0;
      samples.length = 0;
      return;
    }
    const now = performance.now();
    if (!isLive(video) || video.paused || video.ended || video.seeking || now < session.recoverUntil) {
      releaseRate(session);
      return;
    }
    const range = bufferedRange(video);
    const pos = video.currentTime;
    const ahead = range && range.start <= pos ? range.end - pos : 0;
    if (!Number.isFinite(ahead) || ahead < 1 || video.readyState < 3) {
      recoverBuffer(session);
      return;
    }
    const seekable = video.seekable;
    const edge = seekable.length ? seekable.end(seekable.length - 1) : 0;
    // Some live MediaSource streams report an unbounded seekable range.
    const lag = edge > range.end && edge < range.end + 30 ? edge - pos : ahead;
    const fragile = now < session.unstableUntil;
    const target = delay === "auto" ? (fragile || video.readyState < 4 ? 1.5 : 1.15) : Number(delay);
    const reserve = fragile ? 2.5 : 1.05;
    const margin = Math.min(lag - target, ahead - reserve);
    samples.push(margin);
    if (samples.length > 6) samples.shift();
    const excess = Math.min(...samples);
    if (excess <= .08) {
      releaseRate(session);
      return;
    }
    if (samples.length < 6 || (!session.rate && excess < .35)) return;
    const desired = 1 + Math.min(fragile ? .05 : .18, excess * .06);
    const rate = Math.round(Math.min(desired, (session.rate || 1) + .02) * 100) / 100;
    if (rate !== session.rate) {
      video.playbackRate = rate;
      session.rate = rate;
    }
  }

  function syncCatchUp() {
    const video = catchUp && onChannelPage() && !restricted() &&
      !/\/(?:videos?|clips?)(?:\/|$)/i.test(location.pathname) ? findVideo() : null;
    if (liveSession?.video === video && liveSession.path === location.pathname) return;
    stopCatchUp();
    if (!video) return;
    liveSession = { video, path: location.pathname, samples: [], rate: 0, manual: false,
      seekUntil: 0, recoverUntil: 0, unstableUntil: 0, timer: setInterval(sampleLive, 400) };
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
    if (liveSession?.video === video) {
      releaseRate(liveSession);
      liveSession.manual = true;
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
    if (liveSession?.video === video) liveSession.seekUntil = performance.now() + 1500;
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
      z-index: 5; display: flex; flex-direction: column; padding: 6px; border-radius: 16px;
      background: var(--color-media-bg-default, rgba(9,11,15,.8)); border: 1px solid #ffffff14;
      box-shadow: 0 10px 30px -10px rgb(0 0 0 / 60%); backdrop-filter: blur(16px);
      font: 600 14px/20px Inter, "Inter Fallback", system-ui, sans-serif;
    }
    .menu[hidden] { display: none; }
    .menu button {
      min-width: 100px; height: 36px; border-radius: 12px; font-variant-numeric: tabular-nums;
      color: var(--color-media-fg-default, #f5f7f6);
    }
    @media (hover: hover) and (pointer: fine) {
      .menu button:hover { background: rgb(255 255 255 / 10%); }
    }
    .menu button[aria-checked="true"] { color: #53fc18; background: rgb(255 255 255 / 8%); }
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

  // Pointer activation leaves a button focused, so the browser sends its next
  // Space back as a click. Release only that focus and let Kick handle playback.
  // Keyboard activation (detail 0), sliders, menus and text fields keep focus.
  function releasePointerFocus(event) {
    if (!event.detail || !event.target.closest?.(".z-controls")?.querySelector(FULLSCREEN)) return;
    const button = event.composedPath().find((node) => node instanceof HTMLButtonElement);
    if (button && !button.closest('[role="menu"]')) button.blur();
  }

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
  // Home has a player of its own. Only add the controls on channel pages.
  const onChannelPage = () => Boolean(KickModRoutes.channel());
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
    syncCatchUp();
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
    stopCatchUp();
    document.removeEventListener("pointerdown", onPressOutside, true);
    document.removeEventListener("click", releasePointerFocus, true);
    stopHolding();
    observer.disconnect();
    resizes.disconnect();
    observed = [];
    cancelAnimationFrame(frame);
    frame = 0;
    // Leave playback speeds chosen outside KickMod alone on teardown.
    if (life.active || boosted) backToNormal();
    else stopWatching();
    hosts().forEach((host) => host.remove());
  }

  // a region-restricted / 403 page has no player: everything rests there (kick-page-state.js)
  const restricted = () => globalThis.KickModPageState?.blocked === true;
  let loaded = false;

  function resume() {
    if (!loaded || restricted() || !alive()) {
      return;
    }
    life.listen(document, "pointerdown", onPressOutside, true);
    life.listen(document, "click", releasePointerFocus, true);
    observer.observe(document.documentElement, { childList: true, subtree: true });
    sync();
  }

  globalThis.KickModPageState?.onChange((blocked) => (blocked ? shutdown() : resume()));

  life.listen(document, "pointerdown", onPressOutside, true);
  life.listen(document, "click", releasePointerFocus, true);
  // media events do not bubble: listen on the way down
  life.listen(document, "ratechange", showRate, true);
  for (const event of ["pause", "seeking", "emptied", "durationchange"]) {
    life.listen(document, event, ({ target }) => {
      if (liveSession?.video !== target) return;
      if (event === "durationchange" && isLive(target)) return;
      releaseRate(liveSession);
      if (event === "seeking") liveSession.seekUntil = performance.now() + 1500;
      if (event === "emptied") liveSession.manual = false;
    }, true);
  }
  life.listen(document,
    "waiting",
    (event) => {
      // a seek also "waits" for a moment; only a real stall should stop the faster speed
      if (event.target === liveSession?.video && !event.target.seeking) recoverBuffer(liveSession);
      if (event.target === boosted && isLive(boosted) && !boosted.seeking) {
        backToNormal();
      }
    },
    true
  );
  life.listen(document,
    "emptied",
    (event) => {
      if (event.target === boosted) {
        stopHolding();
        backToNormal(); // another stream was loaded
      }
    },
    true
  );

  life.changes((changes, area) => {
    if (area !== "local") {
      return;
    }
    if (changes[CATCH_UP_KEY] || changes[DELAY_KEY]) {
      if (changes[CATCH_UP_KEY]) catchUp = changes[CATCH_UP_KEY].newValue === true;
      if (changes[DELAY_KEY]) {
        const value = changes[DELAY_KEY].newValue;
        delay = KickModFeatures.liveDelays.includes(value) ? value : "auto";
      }
      stopCatchUp();
      if (loaded) syncCatchUp();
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
    .get([SETTING_KEY, LANG_KEY, CATCH_UP_KEY, DELAY_KEY])
    .then((data) => {
      if (!life.active) return;
      enabled = data[SETTING_KEY] !== false;
      catchUp = data[CATCH_UP_KEY] === true;
      if (KickModFeatures.liveDelays.includes(data[DELAY_KEY])) delay = data[DELAY_KEY];
      lang = KickModText.language(data[LANG_KEY]);
    })
    .catch(() => {})
    .finally(() => {
      if (!life.active) return;
      loaded = true;
      if (restricted()) {
        shutdown();
      } else {
        observer.observe(document.documentElement, { childList: true, subtree: true });
        sync();
      }
    });

  return shutdown;
});
