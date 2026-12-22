/*
 * Restricted-page guard. When Kick answers a page with HTTP 403 or shows its "not available in
 * your region / country" screen, there is no player, no rewards button and no chat for KickMod's
 * modules to work on: their timers and observers would only spin and throw. This script notices
 * that state and tells the modules to stand down, then shows one small, dismissible note saying
 * why KickMod is idle on this page.
 *
 * It only reads: the document's own response status (Navigation Timing) and Kick's visible
 * message text. It never changes requests, headers or Kick's layout, and it does nothing to get
 * around the restriction. When you go to another page in the same tab and the message is gone,
 * the modules start again.
 *
 * For the other content scripts (same isolated world), globalThis.KickModPageState:
 *   blocked          true while the page is restricted
 *   onChange(fn)     fn(blocked) on every change; returns a function that unsubscribes
 */
KickModRuntime.mount((life) => {
  const { setTimeout, clearTimeout, requestAnimationFrame } = life;
  if (globalThis.KickModPageState) {
    return;
  }

  const LANG_KEY = "kickmod:lang";
  const HOST_ATTR = "data-kickmod-page-state";
  const CHECK_MS = 1000; // at most one check a second, however busy the page is
  const SETTLE_MS = 20000; // how long after a page opens its message is looked for
  const MAX_TEXT = 240; // Kick's restriction message is short; longer blocks are skipped

  // Kick's own wording, and the generic 403 page's, in KickMod's languages
  const RESTRICTED = [
    /not (?:available|accessible) in your (?:region|country|location|area)/i,
    /unavailable in your (?:region|country|location|area)/i,
    /(?:region|country|geo)[- ]?(?:restricted|blocked|locked)/i,
    /\b403\b.{0,20}\b(?:forbidden|error)\b|\b(?:forbidden|error)\b.{0,20}\b403\b/i,
    /недоступ\p{L}*\s+в\s+ваш\p{L}*\s+(?:регион|стран|местоположен)/iu,
    /(?:регион|стран)\p{L}*\s+огранич/iu,
    /bölgenizde (?:kullanılamıyor|mevcut değil)/i,
    /no (?:está|esta) disponible en tu (?:región|region|país|pais)/i,
    /niedostępn\p{L}* w twoim (?:regionie|kraju)/iu,
    /在您(?:所在)?的(?:地区|国家|地區|國家)不可用/,
    /お住まいの(?:地域|国)ではご利用いただけません/,
    /غير متاح في (?:منطقتك|بلدك)/
  ];

  const TEXT = {
    en: {
      title: "KickMod is paused on this page",
      body: "This stream isn't available in your current location. KickMod's player tools, ad watcher and rewards tracker are switched off here and will start again on the next page.",
      close: "Close"
    },
    ru: {
      title: "KickMod приостановлен на этой странице",
      body: "Эта трансляция недоступна в вашем текущем местоположении. Инструменты плеера, отслеживание рекламы и наград здесь выключены и снова заработают на следующей странице.",
      close: "Закрыть"
    }
  };

  const STYLE = `
    :host { all: initial; }
    .panel {
      position: fixed; right: 16px; bottom: 16px; z-index: 2147483000;
      display: flex; gap: 10px; align-items: flex-start;
      max-width: min(360px, calc(100vw - 32px)); padding: 12px 12px 12px 14px;
      border: 1px solid rgba(83, 252, 24, .35); border-radius: 10px;
      background: rgba(11, 14, 17, .94); color: #f4f6f8;
      font: 13px/18px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      box-shadow: 0 8px 28px rgba(0, 0, 0, .45);
      opacity: 0; transform: translateY(6px); transition: opacity .2s ease, transform .2s ease;
    }
    .panel.show { opacity: 1; transform: none; }
    .dot { flex: none; width: 8px; height: 8px; margin-top: 5px; border-radius: 50%; background: #53fc18; }
    .text { flex: 1; min-width: 0; }
    .title { display: block; font-weight: 700; margin-bottom: 2px; }
    .body { display: block; color: #b8c0c8; font-size: 12px; }
    .x {
      flex: none; width: 22px; height: 22px; padding: 0; border: 0; border-radius: 50%;
      background: transparent; color: #b8c0c8; font: 16px/22px sans-serif; cursor: pointer;
    }
    .x:hover { background: rgba(255, 255, 255, .1); color: #fff; }
  `;

  const listeners = new Set();
  let blocked = false;
  let lang = "en";
  let firstUrl = location.href;
  let lastUrl = location.href;
  let urlAt = Date.now();
  let dismissedUrl = "";
  let checkTimer = 0;
  let host = null;

  const alive = () => life.active && Boolean(globalThis.chrome?.runtime?.id);

  // ---------- detection ----------
  /** The document's own answer was 403 (only true for the URL the tab was first loaded at). */
  function loadedAs403() {
    if (location.href !== firstUrl) {
      return false;
    }
    try {
      const entry = performance.getEntriesByType("navigation")[0];
      return entry?.responseStatus === 403;
    } catch {
      return false;
    }
  }

  /** Kick's restriction message, drawn on the page (chat and KickMod's own nodes are skipped). */
  function restrictionShown() {
    const scope = document.querySelector("main") || document.body;
    if (!scope) {
      return false;
    }
    for (const element of scope.querySelectorAll("h1, h2, h3, h4, p, [role='alert'], [role='status']")) {
      if (element.closest(`#channel-chatroom, [${HOST_ATTR}]`)) {
        continue;
      }
      const text = element.textContent;
      if (text && text.length <= MAX_TEXT && RESTRICTED.some((pattern) => pattern.test(text)) && element.getClientRects().length > 0) {
        return true;
      }
    }
    return false;
  }

  function evaluate() {
    checkTimer = 0;
    if (!alive()) {
      stopWatching();
      return;
    }
    if (location.href !== lastUrl) {
      lastUrl = location.href;
      urlAt = Date.now();
      dismissedUrl = "";
    }
    // the message shows soon after a page opens: after that, an open page is only re-read when the
    // address changes (or while restricted, to see it go), so chat traffic costs next to nothing
    if (!blocked && Date.now() - urlAt > SETTLE_MS) {
      return;
    }
    setBlocked(loadedAs403() || restrictionShown());
  }

  function schedule() {
    checkTimer ||= setTimeout(evaluate, CHECK_MS);
  }

  // ---------- state ----------
  function setBlocked(next) {
    if (next === blocked) {
      if (blocked && !host && dismissedUrl !== location.href) {
        showPanel();
      }
      return;
    }
    blocked = next;
    document.documentElement?.toggleAttribute("data-kickmod-restricted", blocked);
    if (blocked) {
      showPanel();
    } else {
      hidePanel();
    }
    listeners.forEach((fn) => {
      try {
        fn(blocked);
      } catch {
        /* one module's failure never stops the others */
      }
    });
  }

  // ---------- the status panel ----------
  function showPanel() {
    if (host?.isConnected || !document.body || dismissedUrl === location.href) {
      return;
    }
    const words = TEXT[lang] || TEXT.en;
    host = document.createElement("div");
    host.setAttribute(HOST_ATTR, "");
    const shadow = host.attachShadow({ mode: "open" });
    const style = document.createElement("style");
    style.textContent = STYLE;
    const panel = document.createElement("div");
    panel.className = "panel";
    panel.setAttribute("role", "status");
    const dot = document.createElement("span");
    dot.className = "dot";
    const text = document.createElement("span");
    text.className = "text";
    const title = document.createElement("strong");
    title.className = "title";
    title.textContent = words.title;
    const body = document.createElement("span");
    body.className = "body";
    body.textContent = words.body;
    text.append(title, body);
    const close = document.createElement("button");
    close.type = "button";
    close.className = "x";
    close.textContent = "×";
    close.title = words.close;
    close.setAttribute("aria-label", words.close);
    close.addEventListener("click", () => {
      dismissedUrl = location.href;
      hidePanel();
    });
    panel.append(dot, text, close);
    shadow.append(style, panel);
    document.body.appendChild(host);
    requestAnimationFrame(() => panel.classList.add("show"));
  }

  function hidePanel() {
    host?.remove();
    host = null;
  }

  // ---------- watching ----------
  let observer = null;

  function startWatching() {
    if (observer || !document.documentElement) {
      return;
    }
    // childList only: Kick swaps whole screens on navigation; text edits in chat are ignored
    observer = new MutationObserver(schedule);
    observer.observe(document.documentElement, { childList: true, subtree: true });
    schedule();
  }

  function stopWatching() {
    observer?.disconnect();
    observer = null;
    clearTimeout(checkTimer);
    checkTimer = 0;
  }

  life.provide("KickModPageState", {
    get blocked() {
      return blocked;
    },
    onChange(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    }
  });

  // a 403 document is known at once, before any module starts
  blocked = loadedAs403();
  if (blocked) {
    document.documentElement?.setAttribute("data-kickmod-restricted", "");
  }

  startWatching();
  life.listen(window, "pageshow", schedule);

  if (alive()) {
    chrome.storage.local
      .get(LANG_KEY)
      .then((data) => {
        if (!life.active) return;
        const code = String(data[LANG_KEY] || navigator.language || "").toLowerCase().slice(0, 2);
        lang = TEXT[code] ? code : "en";
        if (host) {
          hidePanel();
          showPanel();
        }
      })
      .catch(() => {});
    life.changes((changes, area) => {
      if (area === "local" && changes[LANG_KEY] && alive()) {
        const code = String(changes[LANG_KEY].newValue || navigator.language || "").toLowerCase().slice(0, 2);
        lang = TEXT[code] ? code : "en";
        if (host) {
          hidePanel();
          showPanel();
        }
      }
    });
  }

  if (blocked) {
    // the body may not exist yet at document_start
    life.listen(document, "DOMContentLoaded", showPanel, { once: true });
  }

  return () => {
    stopWatching();
    hidePanel();
    listeners.clear();
    document.documentElement.removeAttribute("data-kickmod-restricted");
  };
});
