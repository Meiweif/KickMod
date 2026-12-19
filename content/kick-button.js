/* KickMod's launcher opens kick-settings-modal.js from Kick's responsive site header. */
(() => {
  try {
    if (localStorage.getItem("kickmod:off") === "1") {
      return; // KickMod is switched off in the popup (see kick-runtime-gate.js)
    }
  } catch {
    /* no page storage (sandboxed frame): run as usual */
  }
  // The old "Ban & Timeout Statistics" button is switched off for now; set to true to show it again
  // next to the launcher (on channel pages only, as before). Statistics stay reachable from the
  // settings window's Moderator Suite.
  const SHOW_STATISTICS_ICON = false;

  const HOST_ATTR = "data-kickmod-button";
  const DESKTOP_ROW = ":scope > nav[data-header-scroll-nav] + div";
  const MOBILE_ROW = ":scope > p[aria-hidden='true'] + div";
  const RESERVED = new Set([
    "browse", "following", "categories", "category", "search", "settings", "dashboard",
    "subscriptions", "transactions", "clips", "videos", "auth", "login", "signup", "wallet",
    "drops", "rewards-hub", "events", "about", "help", "terms-of-service", "privacy-policy", "community-guidelines"
  ]);

  let host = null;
  let headers = [];
  let sized = [];
  let frame = 0;
  let waitingFor = null;
  let retries = 0;
  let label = "KickMod";
  let statsLabel = "KickMod";
  let observer = null;
  const SETTING_KEY = "kickmod:headerButton";
  let enabled = true;
  // The top bar is server markup: a node added to it before React has hydrated it is React error
  // #418, and React renders the whole page again. kick-hydration-page.js answers, for an element,
  // whether React is done with it (by cancelling the event); until then the button waits.
  const HYDRATION_ASK = "kickmod:hydration-ask";
  let hydrationWait = 0;

  const hydrated = (element) => !element.dispatchEvent(new CustomEvent(HYDRATION_ASK, { cancelable: true }));
  globalThis.KickModHydrated = hydrated;

  const alive = () => Boolean(globalThis.chrome?.runtime?.id);

  function channelSlug() {
    const first = location.pathname.split("/")[1]?.toLowerCase() || "";
    return /^[a-z0-9][a-z0-9_.-]{1,31}$/.test(first) && !RESERVED.has(first) ? first : null;
  }

  const visible = (el) => el.offsetWidth > 0 && !el.closest("[inert]") && getComputedStyle(el).visibility === "visible";

  // Desktop has a centre navigation and a separate action row. On mobile Kick uses
  // a logo and actions, or a back button, centred title and an action slot.
  function target() {
    for (const header of headers) {
      if (!visible(header) || getComputedStyle(header).position !== "fixed") continue;
      const nav = header.querySelector(":scope > nav[data-header-scroll-nav]");
      const row = nav ? header.querySelector(DESKTOP_ROW) :
        header.matches("[data-mobile-header]") ? header.lastElementChild : header.querySelector(MOBILE_ROW);
      if (!row || row.closest("[inert]")) continue;
      const items = [...row.children].filter((el) => !el.hasAttribute(HOST_ATTR) && visible(el));
      const replay = items.find((el) => el.matches("button") && /^replay\s+2026$/i.test(el.textContent.trim()));
      // Signed-out and compact layouts have no Replay. Use the measured start of
      // the action group, including an empty right slot on mobile subpages.
      const anchor = replay || items[0];
      if (!anchor && (nav || !row.matches("p[aria-hidden='true'] + div"))) continue;
      return { header, nav, row, anchor, items };
    }
    return null;
  }

  // The host is out of flow. Work in the row's actual containing block so adding
  // a flex child never changes grid track sizes, spacing or the search position.
  function place({ header, nav, row, anchor }) {
    const bar = header.getBoundingClientRect();
    const origin = getComputedStyle(row).position === "relative" ? row.getBoundingClientRect() : bar;
    const edge = anchor ? anchor.getBoundingClientRect().left : row.getBoundingClientRect().right;
    const gap = parseFloat(getComputedStyle(row).columnGap) || 0;
    const size = Math.min(row.offsetHeight || 32, nav ? 48 : 32);
    const controls = [...header.querySelectorAll("a, button, input, p[aria-hidden='true']")];
    if (nav) controls.push(nav);
    const boxes = controls.filter((el) => el === nav || (visible(el) && !nav?.contains(el))).map((el) => el.getBoundingClientRect())
      .filter((box) => box.left < edge && box.bottom > bar.top && box.top < bar.bottom)
      .sort((a, b) => b.right - a.right);
    // When search expands up to the action row, use the next clear space to
    // its left. Never put a pointer target on top of a native control.
    let right = edge;
    let room = right - bar.left;
    for (const box of boxes) {
      room = right - box.right;
      if (room >= 28) break;
      right = Math.min(right, box.left);
      room = right - bar.left;
    }
    const count = host.shadowRoot.querySelector(".stats") ? 2 : 1;
    const width = Math.min(size, Math.floor((room - (count - 1) * 6) / count));
    host.style.display = width < 24 ? "none" : "inline-flex";
    if (width < 24) return;
    const space = Math.min(gap, Math.max(0, (room - width * count - (count - 1) * 6) / 2));
    host.style.setProperty("--size", width + "px");
    host.style.left = right - origin.left - space + "px";
    host.style.top = bar.top + bar.height / 2 - origin.top + "px";
  }

  function openSettings(event) {
    event.preventDefault();
    event.stopPropagation();
    if (!alive()) {
      shutdown();
      return;
    }
    globalThis.KickModSettings?.open("home");
  }

  function openStatistics(event) {
    event.preventDefault();
    event.stopPropagation();
    const channel = channelSlug();
    if (!channel) {
      return;
    }
    try {
      chrome.runtime.sendMessage({ type: "KICKMOD_OPEN_STATISTICS", channel }).catch(() => {});
    } catch {
      // the extension was reloaded; this old button can no longer reach it
      shutdown();
    }
  }

  const LAUNCHER_ICON =
    '<svg viewBox="0 0 24 24" width="100%" height="100%" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">' +
    '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.2"/><circle cx="9" cy="17" r="2.2"/></svg>';

  function createButton() {
    const host = document.createElement("span");
    host.setAttribute(HOST_ATTR, "");
    // shadow root: Kick's styles and ours cannot affect each other
    const root = host.attachShadow({ mode: "open" });
    const style = document.createElement("style");
    style.textContent = `
      :host { position: absolute; transform: translate(-100%, -50%); display: inline-flex; gap: 6px; height: var(--size); }
      button {
        position: relative; box-sizing: border-box; display: inline-flex; align-items: center; justify-content: center;
        width: var(--size); height: 100%; margin: 0; padding: 0;
        background: transparent; color: #fff; border: 0; border-radius: 25%;
        cursor: pointer; transition: background-color 140ms ease;
      }
      button:hover { background: rgba(255,255,255,.1); }
      button:active { background: rgba(255,255,255,.16); }
      button:focus-visible { outline: 2px solid rgba(255,255,255,0.35); outline-offset: 2px; }
      .launcher img {
        position: absolute; inset: 0; margin: auto; display: block;
        width: min(68%, 24px); height: min(68%, 24px); border-radius: 5px; pointer-events: none;
        transition: opacity 140ms ease;
      }
      .launcher .gear {
        position: absolute; inset: 0; margin: auto; display: block; width: min(58%, 20px); height: min(58%, 20px);
        opacity: 0; transition: opacity 140ms ease; pointer-events: none;
      }
      .launcher:hover img { opacity: 0; }
      .launcher:hover .gear { opacity: 1; }
      .stats img { display: block; width: 70%; height: 70%; border-radius: 5px; pointer-events: none; }
      @media (prefers-reduced-motion: reduce) { button, img, .gear { transition: none; } }
    `;
    root.appendChild(style);

    if (SHOW_STATISTICS_ICON && channelSlug()) {
      const stats = document.createElement("button");
      stats.type = "button";
      stats.className = "stats";
      stats.title = statsLabel;
      stats.setAttribute("aria-label", statsLabel);
      const icon = document.createElement("img");
      icon.alt = "";
      icon.draggable = false;
      icon.src = chrome.runtime.getURL("icons/icon128.png");
      stats.appendChild(icon);
      stats.addEventListener("click", openStatistics);
      root.appendChild(stats);
    }

    const launcher = document.createElement("button");
    launcher.type = "button";
    launcher.className = "launcher";
    launcher.title = label;
    launcher.setAttribute("aria-label", label);
    launcher.setAttribute("aria-haspopup", "dialog");
    const logo = document.createElement("img");
    logo.alt = "";
    logo.draggable = false;
    logo.src = chrome.runtime.getURL("icons/icon128.png");
    const gear = document.createElement("span");
    gear.className = "gear";
    gear.innerHTML = LAUNCHER_ICON; // a fixed string written above, never page text
    launcher.append(logo, gear);
    launcher.addEventListener("click", openSettings);
    root.appendChild(launcher);
    return host;
  }

  const resizes = new ResizeObserver(schedule);

  function watchSizes(nodes) {
    if (nodes.length === sized.length && nodes.every((el, i) => el === sized[i])) return;
    resizes.disconnect();
    sized = nodes;
    for (const node of nodes) resizes.observe(node);
  }

  function sync() {
    frame = 0;
    if (!alive()) {
      shutdown();
      return;
    }
    const spot = enabled && target();
    const item = spot && (spot.anchor || spot.row);
    if (waitingFor !== item) {
      clearTimeout(hydrationWait);
      hydrationWait = 0;
      waitingFor = item;
      retries = 0;
    }
    if (!spot) {
      host?.remove();
      watchSizes([]);
      return;
    }
    const { header, nav, row, anchor, items } = spot;
    // A replacement row can contain a cloned host without its shadow root or handlers.
    for (const other of row.querySelectorAll(`:scope > [${HOST_ATTR}]`)) {
      if (other !== host) other.remove();
    }
    watchSizes([header, row, ...items, ...(nav ? [nav] : [])]);
    const wantStats = SHOW_STATISTICS_ICON && Boolean(channelSlug());
    if (host && Boolean(host.shadowRoot.querySelector(".stats")) !== wantStats) {
      host.remove();
      host = null;
    }
    if (!host || host.parentElement !== row || host.nextElementSibling !== (anchor || null)) {
      if (!hydrated(item)) {
        host?.remove();
        // Hydration may commit without a DOM mutation. Back off and stop if
        // this is a static error page. A new target gets its own attempts.
        if (!hydrationWait && retries < 64) {
          hydrationWait = setTimeout(() => {
            hydrationWait = 0;
            schedule();
          }, Math.min(16 * 2 ** retries++, 1000));
        }
        return;
      }
      host ||= createButton();
      row.insertBefore(host, anchor || null);
    }
    place(spot);
  }

  function schedule() {
    frame ||= requestAnimationFrame(sync);
  }

  function shutdown() {
    observer?.disconnect();
    resizes.disconnect();
    clearTimeout(hydrationWait);
    cancelAnimationFrame(frame);
    window.removeEventListener("resize", schedule);
    if (alive()) chrome.storage.onChanged.removeListener(onStorage);
    host?.remove();
  }

  async function loadLabel() {
    try {
      const data = await chrome.storage.local.get("kickmod:lang");
      const lang = KickModText.language(data["kickmod:lang"]);
      label = KickModText.get(lang, "settingsButton");
      statsLabel = KickModText.get(lang, "statsButton");
    } catch {
      return;
    }
    if (host) {
      [
        [host.shadowRoot.querySelector(".launcher"), label],
        [host.shadowRoot.querySelector(".stats"), statsLabel]
      ].forEach(([button, text]) => {
        if (button) {
          button.title = text;
          button.setAttribute("aria-label", text);
        }
      });
    }
  }

  // The optional channel counter uses the same visible header, even with the launcher off.
  globalThis.KickModTopBar = {
    anchors() {
      const anchor = host?.isConnected && visible(host) ? host : target()?.anchor;
      return anchor ? [anchor] : [];
    }
  };

  function onStorage(changes, area) {
    if (area !== "local") return;
    if (changes[SETTING_KEY]) {
      enabled = changes[SETTING_KEY].newValue !== false;
      schedule();
    }
    if (changes["kickmod:lang"]) loadLabel();
  }

  // Watch the bars and their ancestor chain for replacement, never the chat
  // subtree. Only search the whole document again when a header can have changed.
  function watch() {
    observer.disconnect();
    headers = [...document.querySelectorAll("header")];
    if (!headers.length) {
      observer.observe(document.documentElement, { childList: true, subtree: true });
      return;
    }
    const parents = new Set();
    for (const header of headers) {
      observer.observe(header, {
        childList: true, subtree: true, characterData: true, attributes: true,
        attributeFilter: ["hidden", "class", "inert", "data-scroll-hidden"]
      });
      for (let node = header.parentElement; node; node = node.parentElement) parents.add(node);
    }
    for (const parent of parents) observer.observe(parent, { childList: true, attributes: true, attributeFilter: ["class", "data-theatre"] });
  }

  function start() {
    if (!alive()) return;
    window.addEventListener("resize", schedule);
    chrome.storage.onChanged.addListener(onStorage);
    observer = new MutationObserver((records) => {
      const added = records.some((r) => r.type === "childList" && !r.target.closest("header") &&
        [...r.addedNodes].some((el) => el.nodeType === 1 && (el.matches("header") || el.querySelector("header"))));
      if (added || headers.some((header) => !header.isConnected)) {
        watch();
      }
      if (headers.length || host?.isConnected) schedule();
    });
    watch();
    sync();
    loadLabel();
  }

  // read the setting first (a few ms) so a switched-off button never flashes
  chrome.storage.local
    .get(SETTING_KEY)
    .then((data) => {
      enabled = data[SETTING_KEY] !== false;
    })
    .catch(() => {})
    .finally(start);
})();
