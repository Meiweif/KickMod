/*
 * KickMod's settings window inside Kick's page. Only the card samples the page behind it.
 * The stream remains usable around the card. pages/options.html runs in a frame
 * inside the card; the frame is KickMod's own extension page, so Kick's scripts and styles cannot
 * reach into it, and it reads and writes settings exactly as it does in a tab.
 *
 * The card has a fixed size and a title bar (drawn here, outside the frame) that drags it. Its
 * position is kept for this browser session (sessionStorage) and is held inside the viewport.
 * While closed nothing of it exists: no element, no frame, no listeners besides the two message
 * listeners below.
 *
 * Opened by the KickMod button in Kick's top bar (kick-button.js) and by the popup's
 * "Open settings" button (runtime message KICKMOD_OPEN_SETTINGS).
 *
 * For the other content scripts (same isolated world), globalThis.KickModSettings:
 *   open(panel?)   panel: a settings page or section, e.g. "home", "chat-filtering", "mod-macros", "hotkeys"
 *   close()
 *   isOpen         true while the window is shown
 */
KickModRuntime.mount((life) => {
  const { requestAnimationFrame } = life;
  if (globalThis.KickModSettings) {
    return;
  }

  const HOST_ATTR = "data-kickmod-settings";
  // a page of the settings (e.g. "changelog", "chat-actions", "hotkeys"); the settings page itself
  // maps older names and falls back to Home, so only the name's shape is checked here
  const PANEL_NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
  const POS_KEY = "kickmod:settingsPos";
  const WIDTH = 960;
  const HEIGHT = 748;
  const MARGIN = 8; // the card never goes closer than this to the viewport's edge
  const BAR = 40; // title bar height
  const TOP_DEFAULT = 64; // first open: just under Kick's top bar

  const alive = () => life.active && Boolean(globalThis.chrome?.runtime?.id);
  const extensionOrigin = () => new URL(chrome.runtime.getURL("")).origin;

  const STYLE = `
    :host { all: initial; }
    .window {
      position: fixed; top: 0; left: 0; z-index: 2147483000;
      display: flex; flex-direction: column;
      box-sizing: border-box;
      overflow: hidden;
      border: 1px solid #ffffff26;
      border-top-color: #ffffff3b;
      border-radius: 16px;
      background: #0c0f12;
      box-shadow: 0 16px 48px #0007, 0 2px 6px #0004;
      color-scheme: dark;
      font: 500 13px/1.2 -apple-system, BlinkMacSystemFont, "Segoe UI", Inter, Roboto, sans-serif;
      color: #f5f6f7;
      opacity: 0;
      transition: opacity 120ms ease;
    }
    .window.show { opacity: 1; }
    /* Keep one material throughout the drag. Desaturate only the video
       behind the window so bright scenes can't tint the controls. */
    @supports (backdrop-filter: blur(1px)) {
      .window {
        background-color: rgb(10 13 16 / 97%);
        backdrop-filter: blur(12px) saturate(20%);
      }
    }
    @media (prefers-reduced-transparency: reduce), (prefers-contrast: more), (forced-colors: active) {
      .window { backdrop-filter: none; background-color: #0c0f12; border-color: #66717a; }
    }
    .bar {
      flex: none;
      display: flex; align-items: center; gap: 10px;
      height: ${BAR}px; padding: 0 6px 0 14px;
      box-sizing: border-box;
      border-bottom: 1px solid rgba(255, 255, 255, 0.07);
      background: linear-gradient(#ffffff08, #ffffff02), #10171838;
      cursor: grab;
      user-select: none; -webkit-user-select: none;
      touch-action: none;
    }
    .dragging .bar { cursor: grabbing; }
    .logo { width: 18px; height: 18px; border-radius: 5px; flex: none; pointer-events: none; }
    .title { font-weight: 600; letter-spacing: -0.005em; color: #f5f6f7; white-space: nowrap; }
    .version { color: #b6c0c8; font-weight: 500; font-variant-numeric: tabular-nums; }
    .spacer { flex: 1; }
    .close {
      display: inline-grid; place-items: center;
      width: 28px; height: 28px; margin: 0; padding: 0;
      border: 1px solid transparent; border-radius: 7px;
      background: transparent; color: #a1a7b0;
      cursor: pointer;
      transition: background-color 120ms ease, color 120ms ease, border-color 120ms ease;
    }
    .close:hover { background: #1a2028; border-color: rgba(255, 255, 255, 0.08); color: #f5f6f7; }
    .close:active { background: #0b0d10; }
    .close:focus-visible { outline: 2px solid rgba(255, 255, 255, 0.35); outline-offset: 1px; }
    iframe {
      flex: 1; display: block; width: 100%; min-height: 0;
      border: 0; background: transparent; color-scheme: dark;
    }
    /* the pointer passes over the frame while dragging: keep it with the bar */
    .dragging iframe { pointer-events: none; }
    @media (prefers-reduced-motion: reduce) {
      .window, .close { transition: none; }
    }
  `;

  const CLOSE_ICON =
    '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M7 7l10 10M17 7 7 17"/></svg>';

  let host = null;
  let box = null;
  let frame = null;
  let titleText = null;
  let closeBtn = null;
  let returnFocus = null;
  let pos = null; // { x, y } of the card's top-left corner
  let drag = null; // { id, dx, dy } while the bar is held
  let bounds;

  // ---------- size and position ----------

  /** The visible viewport (clientWidth leaves out a scrollbar; innerHeight is right in quirks mode too). */
  function viewport() {
    const root = document.documentElement;
    return {
      w: Math.min(root.clientWidth || innerWidth, innerWidth),
      h: innerHeight
    };
  }

  /** The card's size: fixed, shrunk only when the viewport is smaller than it. */
  function size(view = viewport()) {
    return {
      w: Math.min(WIDTH, view.w - MARGIN * 2),
      h: Math.min(HEIGHT, view.h - MARGIN * 2)
    };
  }

  function clamp(x, y) {
    return {
      x: Math.round(Math.max(MARGIN, Math.min(x, bounds.x))),
      y: Math.round(Math.max(MARGIN, Math.min(y, bounds.y)))
    };
  }

  function place() {
    const view = viewport();
    const { w, h } = size(view);
    bounds = { x: view.w - w - MARGIN, y: view.h - h - MARGIN };
    box.style.width = `${w}px`;
    box.style.height = `${h}px`;
    pos = clamp(pos.x, pos.y);
    box.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0)`;
  }

  function loadPosition() {
    try {
      const saved = JSON.parse(sessionStorage.getItem(POS_KEY) || "null");
      if (Number.isFinite(saved?.x) && Number.isFinite(saved?.y)) {
        return saved;
      }
    } catch {
      /* no page storage: start from the default */
    }
    const { w } = size();
    return { x: (viewport().w - w) / 2, y: TOP_DEFAULT };
  }

  function savePosition() {
    try {
      sessionStorage.setItem(POS_KEY, JSON.stringify(pos));
    } catch {
      /* the position is still kept in memory until the tab is reloaded */
    }
  }

  // ---------- dragging by the title bar ----------

  function onPointerDown(event) {
    if (drag || !event.isPrimary || event.button !== 0 || event.target.closest("button")) {
      return; // the close button is not a handle
    }
    event.preventDefault(); // no text selection, no focus change
    drag = { id: event.pointerId, dx: event.clientX - pos.x, dy: event.clientY - pos.y };
    event.currentTarget.setPointerCapture(event.pointerId);
    box.classList.add("dragging");
  }

  function onPointerMove(event) {
    if (!drag || event.pointerId !== drag.id) {
      return;
    }
    const next = clamp(event.clientX - drag.dx, event.clientY - drag.dy);
    if (next.x === pos.x && next.y === pos.y) return;
    pos = next;
    box.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0)`;
  }

  function onPointerUp(event) {
    if (!drag || event.pointerId !== drag.id) {
      return;
    }
    drag = null;
    box.classList.remove("dragging");
    savePosition();
  }

  function onResize() {
    if (box) {
      place();
    }
  }

  // ---------- building and removing ----------

  function frameUrl(panel) {
    const url = new URL(chrome.runtime.getURL("pages/options.html"));
    url.searchParams.set("embed", "1");
    // Share only the rendered dimensions, never the channel or chat text.
    const list = document.getElementById("chatroom-messages");
    const sample = list?.querySelector("[data-index] span.font-normal");
    if (sample && list.clientWidth) {
      url.searchParams.set("chatWidth", list.clientWidth);
      url.searchParams.set("chatFont", parseFloat(getComputedStyle(sample).fontSize));
    }
    url.hash = panel;
    return url.href;
  }

  function build(panel) {
    host = document.createElement("div");
    host.setAttribute(HOST_ATTR, "");
    const root = host.attachShadow({ mode: "open" });
    const style = document.createElement("style");
    style.textContent = STYLE;

    box = document.createElement("div");
    box.className = "window";
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-modal", "false");
    box.setAttribute("aria-label", label());

    const bar = document.createElement("div");
    bar.className = "bar";
    const logo = document.createElement("img");
    logo.className = "logo";
    logo.alt = "";
    logo.draggable = false;
    logo.src = chrome.runtime.getURL("icons/icon128.png");
    titleText = document.createElement("span");
    titleText.className = "title";
    titleText.textContent = label();
    const version = document.createElement("span");
    version.className = "version";
    version.textContent = `v${chrome.runtime.getManifest().version}`;
    const spacer = document.createElement("span");
    spacer.className = "spacer";
    closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "close";
    closeBtn.innerHTML = CLOSE_ICON; // a fixed string written above, never page text
    closeBtn.title = closeLabel();
    closeBtn.setAttribute("aria-label", closeLabel());
    closeBtn.addEventListener("click", close);
    bar.append(logo, titleText, version, spacer, closeBtn);
    bar.addEventListener("pointerdown", onPointerDown);
    bar.addEventListener("pointermove", onPointerMove);
    bar.addEventListener("pointerup", onPointerUp);
    bar.addEventListener("pointercancel", onPointerUp);
    bar.addEventListener("lostpointercapture", onPointerUp);

    frame = document.createElement("iframe");
    frame.title = label();
    frame.src = frameUrl(panel);
    frame.addEventListener("load", () => frame?.focus(), { once: true });

    // Escape on the title bar (inside the frame, the page asks to close by message)
    box.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        close();
      }
    });

    box.append(bar, frame);
    root.append(style, box);
    pos = loadPosition();
    place();
    (document.body || document.documentElement).appendChild(host);
  }

  function texts() {
    try {
      const lang = KickModText.language(currentLang);
      return { title: KickModText.get(lang, "settingsButton"), lang };
    } catch {
      return { title: "KickMod settings", lang: "en" };
    }
  }

  const label = () => texts().title;

  const CLOSE_WORDS = { ru: "Закрыть", tr: "Kapat", zh: "关闭", ja: "閉じる", es: "Cerrar", ar: "إغلاق", pl: "Zamknij" };
  const closeLabel = () => CLOSE_WORDS[texts().lang] || "Close";

  let currentLang = "";
  if (alive()) {
    chrome.storage.local
      .get("kickmod:lang")
      .then((data) => {
        if (!life.active) return;
        currentLang = data["kickmod:lang"] || "";
      })
      .catch(() => {});
  }

  function open(panel) {
    if (!alive()) {
      return;
    }
    const target = typeof panel === "string" && PANEL_NAME.test(panel) ? panel : "home";
    if (host?.isConnected) {
      // already open: switch the panel (only the address's #part changes: no reload)
      frame.src = frameUrl(target);
      return;
    }
    host?.remove();
    returnFocus = document.activeElement?.shadowRoot?.activeElement || document.activeElement;
    build(target);
    closeBtn.focus({ preventScroll: true });
    life.listen(window, "resize", onResize);
    // one frame later, so the opacity change is drawn as a short fade
    requestAnimationFrame(() => box?.classList.add("show"));
  }

  function close() {
    if (!host) {
      return;
    }
    window.removeEventListener("resize", onResize);
    // removing the card also removes its listeners and stops everything in the frame
    host.remove();
    host = box = frame = titleText = closeBtn = null;
    drag = null;
    if (returnFocus?.isConnected) {
      returnFocus.focus({ preventScroll: true });
    }
    returnFocus = null;
  }

  // the settings page asks to close (Escape inside the frame)
  life.listen(window, "message", (event) => {
    if (!frame || event.source !== frame.contentWindow || !alive()) {
      return;
    }
    if (event.origin !== extensionOrigin() || event.data?.source !== "kickmod-options") {
      return;
    }
    if (event.data.type === "close") {
      close();
    }
  });

  if (alive()) {
    life.messages((message, sender, sendResponse) => {
      // only KickMod's own pages (the popup) send this; never a web page
      if (message?.type !== "KICKMOD_OPEN_SETTINGS" || sender.id !== chrome.runtime.id || window.top !== window) {
        return false;
      }
      open(message.panel);
      sendResponse({ ok: true });
      return false;
    });
    life.changes((changes, area) => {
      if (area === "local" && changes["kickmod:lang"]) {
        currentLang = changes["kickmod:lang"].newValue || "";
        if (titleText) {
          titleText.textContent = label();
          box.setAttribute("aria-label", label());
          frame.title = label();
          closeBtn.title = closeLabel();
          closeBtn.setAttribute("aria-label", closeLabel());
        }
      }
    });
  }

  life.provide("KickModSettings", {
    open,
    close,
    get isOpen() {
      return Boolean(host);
    }
  });

  return close;
});
