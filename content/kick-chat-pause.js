/*
 * Hold Alt to freeze the chat. Kick keeps receiving and rendering messages; we keep the rows
 * that were on screen exactly where they were, so buttons and names stay under the cursor.
 * Only on live channel pages and the stream / moderator dashboards (never on a VOD, whose
 * "Chat Replay" follows the video's timeline), and never while a dialog,
 * menu, chat drawer, reply Thread or KickMod's emote picker is open, or while the player is fullscreen.
 */
(() => {
  try {
    if (localStorage.getItem("kickmod:off") === "1") {
      return; // KickMod is switched off in the popup (see kick-runtime-gate.js)
    }
  } catch {
    /* no page storage (sandboxed frame): run as usual */
  }
  const SETTING_KEY = "kickmod:altPause";
  const LANG_KEY = "kickmod:lang";
  const CHAT_ID = "chatroom-messages";
  const ROW = "[data-index]";
  const BOTTOM_PX = 10; // what Kick itself counts as the bottom

  // first path segments on kick.com that are not channels
  const NOT_CHANNELS = new Set([
    "browse", "following", "categories", "category", "search", "settings", "dashboard",
    "subscriptions", "transactions", "clips", "videos", "auth", "login", "signup", "wallet",
    "drops", "rewards-hub", "events", "about", "help", "terms-of-service", "privacy-policy", "community-guidelines"
  ]);
  // Radix modals and dropdowns (also Kick's bottom-sheet drawers on narrow windows), and our emote picker
  const OVERLAYS = '[role="dialog"][data-state="open"], [role="menu"][data-state="open"], .km-7tv-panel';
  // In-chat drawers. Kick keeps some of them in the page while closed, collapsed to no height.
  const DRAWERS = [
    // the wrapper the sliding chat panels share, and the known panels by name
    "div.absolute.inset-x-0.z-popover.h-fit",
    "#chat-settings-panel",
    "#rewards-panel",
    "#drops-panel",
    "#gift-shop-panel",
    "#predictions-panel",
    "#chat-rules-panel",
    "#chat-emotes-picker-panel",
    '[data-testid="drops-panel"]',
    '[data-testid="gift-shop-panel"]',
    // "You're banned from chat / Request unban" in place of the chat input (any language)
    "div.flex.flex-col.gap-2.p-6 > div > input.bg-transparent:disabled",
    "div.flex.flex-col.gap-2.p-4 > div > input.bg-transparent:disabled",
    // Chatters covers the whole chat instead of sliding up
    "div.absolute.inset-0.z-dropdown > section"
  ].join(", ");
  const MIN_OPEN_PX = 8;
  const CHECK_MS = 100; // how often a held pause looks for a dialog, drawer or navigation

  // Kick's "Thread" drawer re-uses the chat list, id and all, and can come first on the page:
  // its list sits right under a titled panel, the chat's own does not
  const isThreadList = (list) =>
    Boolean(list.parentElement?.classList.contains("flex-1") && list.parentElement.parentElement?.querySelector(":scope > div > h2"));
  const chatLists = () => [...document.querySelectorAll(`[id="${CHAT_ID}"]`)];
  const mainChat = () => chatLists().find((list) => !isThreadList(list)) || null;

  let enabled = true;
  let lang = "en";
  let session = null; // { chat, anchors, observer, frame, checkedAt, userScroll, held }
  let pill = null; // { host, label, left, top }: made once, then only shown and hidden
  let pointer = null;
  let pressUsed = false; // this Alt press paused the chat, even if something has released it since
  let returning = 0; // the pending frame of the scroll back to the newest message

  const isTyping = (target) =>
    Boolean(target?.closest?.('input, textarea, select, [contenteditable=""], [contenteditable="true"]'));

  // A VOD's chat is a replay synced to the video timeline: holding it would put it out of step.
  // Kick titles that chat "Chat Replay" in a short header bar above the list (English only, so
  // the URL test below is the main one; the header catches a replay chat anywhere else).
  const REPLAY_HEADER = "div.relative.flex";
  const REPLAY_TEXT = /\bchat replay\b/i;
  const isVodPath = (parts) =>
    parts.length >= 2 && ["videos", "video", "clips", "clip"].includes(parts[1].toLowerCase());
  function isReplayChat() {
    // the header is a sibling of one of the list's first few ancestors: only those are looked at
    let level = mainChat();
    for (let depth = 0; level?.parentElement && depth < 6; depth += 1) {
      const parent = level.parentElement;
      for (const child of parent.children) {
        if (child !== level && child.matches(REPLAY_HEADER) && child.textContent.length < 60 && REPLAY_TEXT.test(child.textContent)) {
          return true;
        }
      }
      level = parent;
    }
    return false;
  }

  function pauseAllowedHere() {
    const parts = location.pathname.split("/").filter(Boolean);
    const [first = "", second] = parts;
    if (location.hostname === "dashboard.kick.com") {
      return (first === "stream" && !second) || (first === "moderator" && Boolean(second));
    }
    // the home page has an embedded chat too, but is not a channel page; VODs only replay a chat
    return first !== "" && !NOT_CHANNELS.has(first.toLowerCase()) && !isVodPath(parts);
  }

  function isShown(element) {
    const box = element.getBoundingClientRect();
    return box.width > MIN_OPEN_PX && box.height > MIN_OPEN_PX && element.checkVisibility({ checkVisibilityCSS: true });
  }

  const overlayOpen = () =>
    Boolean(document.querySelector(OVERLAYS)) || [...document.querySelectorAll(DRAWERS)].some(isShown);

  const isFullscreen = () => Boolean(document.fullscreenElement || document.webkitFullscreenElement);
  const threadOpen = () => chatLists().some((list) => isThreadList(list) && isShown(list));
  // the chat sidebar may be collapsed: its list is still in the page, but has no size
  const chatOpen = () => {
    const chat = mainChat();
    return Boolean(chat) && isShown(chat);
  };
  const canPause = () =>
    enabled && pauseAllowedHere() && chatOpen() && !isFullscreen() && !overlayOpen() && !threadOpen() && !isReplayChat();

  /** Remember where the visible rows are: nearest the cursor first, else nearest the middle. */
  function capture() {
    const { chat } = session;
    const box = chat.getBoundingClientRect();
    const rows = [...chat.querySelectorAll(ROW)]
      .map((element) => ({ element, rect: element.getBoundingClientRect() }))
      .filter(({ rect }) => rect.bottom > box.top && rect.top < box.bottom);
    const aim = pointer && pointer.y >= box.top && pointer.y <= box.bottom ? pointer.y : box.top + box.height / 2;
    const distance = (rect) => (rect.top > aim ? rect.top - aim : Math.max(0, aim - rect.bottom));
    rows.sort((a, b) => distance(a.rect) - distance(b.rect));
    session.anchors = rows.map(({ element, rect }) => ({ element, offset: rect.top - box.top }));
  }

  /** Move the scroll position so the first surviving anchor row is where it was. */
  function restore() {
    if (!session || session.userScroll) {
      return;
    }
    const { chat, anchors } = session;
    const anchor = anchors.find((item) => item.element.isConnected && chat.contains(item.element));
    if (!anchor) {
      capture();
      return;
    }
    const delta = anchor.element.getBoundingClientRect().top - chat.getBoundingClientRect().top - anchor.offset;
    if (Math.abs(delta) >= 0.5) {
      chat.scrollTop += delta;
    }
  }

  function tick(now) {
    if (!session) {
      return;
    }
    // also when a dialog or drawer opens, or the site navigates, while Alt is held
    // (searching the whole page for those costs too much to do on every frame)
    const check = now - session.checkedAt >= CHECK_MS;
    if (!session.chat.isConnected || (check && !canPause())) {
      resume();
      return;
    }
    if (check) {
      session.checkedAt = now;
    }
    restore();
    placePill();
    session.frame = requestAnimationFrame(tick);
  }

  // the user may still scroll by hand while paused: follow them, then hold the new position
  function onWheel() {
    if (!session) {
      return;
    }
    session.userScroll = true;
    clearTimeout(session.wheelTimer);
    session.wheelTimer = setTimeout(() => {
      if (session) {
        session.userScroll = false;
        capture();
      }
    }, 120);
  }

  function createPill() {
    const host = document.createElement("div");
    host.setAttribute("data-kickmod-paused", "");
    host.style.cssText = "position:fixed;z-index:2147483000;transform:translate(-50%,-100%);pointer-events:none;visibility:hidden;";
    const root = host.attachShadow({ mode: "open" });
    const style = document.createElement("style");
    style.textContent = `
      span {
        display: block; white-space: nowrap; padding: 4px 12px; border-radius: 9999px;
        font: 600 12px/16px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        color: #f4f6f8; background: #1b2026; border: 1px solid rgba(83,252,24,0.45);
        box-shadow: 0 4px 12px rgba(0,0,0,0.35);
      }
    `;
    const label = document.createElement("span");
    label.setAttribute("role", "status");
    label.dir = "auto";
    root.append(style, label);
    return { host, label, left: "", top: "" };
  }

  // written only on a change: with DevTools open every DOM write is costly
  function placePill() {
    const box = session.chat.getBoundingClientRect();
    const left = `${Math.round(box.left + box.width / 2)}px`;
    const top = `${Math.round(box.bottom - 8)}px`;
    if (pill.left !== left) {
      pill.host.style.left = pill.left = left;
    }
    if (pill.top !== top) {
      pill.host.style.top = pill.top = top;
    }
  }

  function showPill() {
    pill ||= createPill();
    const text = KickModText.get(lang, "paused");
    if (pill.label.textContent !== text) {
      pill.label.textContent = text;
    }
    // on <body>, outside Kick's own component tree; it stays there between presses
    if (!pill.host.isConnected) {
      document.body.appendChild(pill.host);
    }
    placePill();
    pill.host.style.visibility = "visible";
  }

  function pause() {
    const chat = mainChat();
    if (session || !chat || !canPause()) {
      return;
    }
    // Alt again before the last release has finished scrolling down: stay where we are
    cancelAnimationFrame(returning);
    // how the list stood, so a release with nothing new can leave it exactly there
    const held = { top: chat.scrollTop, height: chat.scrollHeight, client: chat.clientHeight };
    session = { chat, anchors: [], userScroll: false, checkedAt: performance.now(), held };
    capture();
    chat.dispatchEvent(new Event("kickmod:freeze-chat", { bubbles: true }));
    session.observer = new MutationObserver(restore);
    session.observer.observe(chat, { childList: true, subtree: true, attributes: true, attributeFilter: ["style"] });
    chat.addEventListener("scroll", restore);
    chat.addEventListener("wheel", onWheel, { passive: true });
    showPill();
    session.frame = requestAnimationFrame(tick);
  }

  function resume() {
    if (!session) {
      return;
    }
    const { chat, observer, frame, wheelTimer, held } = session;
    session = null;
    observer.disconnect();
    cancelAnimationFrame(frame);
    clearTimeout(wheelTimer);
    chat.removeEventListener("scroll", restore);
    chat.removeEventListener("wheel", onWheel);
    pill.host.style.visibility = "hidden";
    chat.dispatchEvent(new Event("kickmod:thaw-chat", { bubbles: true }));
    // At the bottom before and nothing has changed: do not scroll. The list can rest a few pixels
    // short of its very end (a row that grew after Kick scrolled), and snapping there is a jump.
    // The same test is in kick-chat-pause-page.js, which holds Kick back from doing it too.
    const still =
      held.height - held.top - held.client < BOTTOM_PX &&
      Math.abs(chat.scrollTop - held.top) < 1 &&
      chat.scrollHeight === held.height &&
      chat.clientHeight === held.client;
    if (still) {
      return;
    }
    // back to the newest message; repeated because the list re-measures over a few frames
    let passes = 3;
    const toBottom = () => {
      if (session) {
        return;
      }
      chat.scrollTop = chat.scrollHeight;
      chat.dispatchEvent(new Event("scroll"));
      passes -= 1;
      if (passes > 0) {
        returning = requestAnimationFrame(toBottom);
      }
    };
    toBottom();
  }

  function onKey(event) {
    // AltGr arrives as Ctrl+Alt and types characters: leave it alone
    if (event.key !== "Alt" || event.ctrlKey) {
      return;
    }
    const down = event.type === "keydown";
    const usable = Boolean(session) || (Boolean(mainChat()) && canPause());
    // where pausing is off, Alt is left to the page and the browser
    if (!usable && (down || !pressUsed)) {
      return;
    }
    pressUsed = down;
    // stops the browser menu from taking focus when Alt is released
    if (!isTyping(event.target)) {
      event.preventDefault();
    }
    if (down) {
      pause();
    } else {
      resume();
    }
  }

  window.addEventListener("keydown", onKey, true);
  window.addEventListener("keyup", onKey, true);
  window.addEventListener("blur", resume);
  // Alt already held when going fullscreen: let go at once
  ["fullscreenchange", "webkitfullscreenchange"].forEach((type) => {
    document.addEventListener(type, () => isFullscreen() && resume());
  });
  document.addEventListener("visibilitychange", () => document.hidden && resume());
  window.addEventListener(
    "mousemove",
    (event) => {
      // Home, Browse, ...: nothing to pause, nothing to remember
      if (!session && !pauseAllowedHere()) {
        return;
      }
      pointer = { y: event.clientY };
      // the keyup can get lost (another window or frame took focus)
      if (session && !event.altKey) {
        resume();
      }
    },
    { passive: true, capture: true }
  );

  chrome.storage.local
    .get([SETTING_KEY, LANG_KEY])
    .then((data) => {
      enabled = data[SETTING_KEY] !== false;
      lang = KickModText.language(data[LANG_KEY]);
    })
    .catch(() => {});
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local") {
      return;
    }
    if (changes[SETTING_KEY]) {
      enabled = changes[SETTING_KEY].newValue !== false;
      if (!enabled) {
        resume();
      }
    }
    if (changes[LANG_KEY]) {
      lang = KickModText.language(changes[LANG_KEY].newValue);
    }
  });
})();
