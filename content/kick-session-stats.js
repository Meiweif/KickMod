/* Local session statistics, anchored to the viewer count only while hovered
 * or focused. Nothing is inserted in Kick's wrapping metadata row.
 * Read from the page as Kick has drawn it; nothing is stored or sent. Kick keys each chat row (the
 * element with data-index) by its message id, so every message is counted once, however often it
 * is redrawn. Rows mounted again while you scroll back are old messages, not new activity.
 */
KickModRuntime.mount((life) => {
  const { setTimeout, clearTimeout, setInterval, clearInterval } = life;
  if (globalThis.__kickmodSessionStats) {
    return;
  }
  life.provide("__kickmodSessionStats", true);

  const ON_KEY = "kickmod:sessionStats";
  const LANG_KEY = "kickmod:lang";
  const TIP_ATTR = "data-kickmod-stats-tip";
  const LIST = "#chatroom-messages";
  const NAME_BUTTON = "button.font-bold[data-prevent-expand], button.font-bold[title]";
  const SYSTEM_NOTICE = ".bg-surface-bg-highest";
  const ROW = "[data-index]";
  // Kick's viewer count under the player: "26,799 watching"
  const VIEWERS = '#channel-content [data-testid="viewer-count"]';
  // KickMod's count where the streamer hid Kick's (kick-viewers.js): its number is in .n
  const INJECTED = "[data-kickmod-viewers]";
  const MOUNT_MS = 1000;
  const SAMPLE_MS = 5000; // counters redrawn, and averages sampled, this often
  const RATE_WINDOW_MS = 60000;
  const UNIQUE_WINDOW_MS = 15 * 60000;
  const FRESH_ROWS = 12; // a new message is drawn at the bottom
  const SCROLL_QUIET_MS = 900;
  const TEXT = {
    en: { uniqueTitle: "Unique chatters in the last 15 min", viewersTitle: "Viewers this session", rateTitle: "Chat messages per minute", avgViewers: "Average viewers", peakViewers: "Peak viewers", avgUnique: "Average unique", peakUnique: "Peak unique", total: "Messages this session", avgRate: "Average msg/m", peakRate: "Peak msg/m" },
    ru: { uniqueTitle: "Уникальные пользователи за последние 15 мин", viewersTitle: "Зрители за сеанс", rateTitle: "Сообщений в чате в минуту", avgViewers: "Среднее кол-во зрителей", peakViewers: "Пиковое кол-во зрителей", avgUnique: "Среднее кол-во уник.", peakUnique: "Пиковое кол-во уник.", total: "Сообщений за сеанс", avgRate: "Среднее сообщ/м", peakRate: "Пиковое сообщ/м" },
    tr: { uniqueTitle: "Son 15 dakikadaki tekil sohbet edenler", viewersTitle: "Bu oturumdaki izleyiciler", rateTitle: "Dakikadaki sohbet mesajları", avgViewers: "Ortalama izleyici", peakViewers: "En yüksek izleyici", avgUnique: "Ortalama tekil", peakUnique: "En yüksek tekil", total: "Bu oturumdaki mesajlar", avgRate: "Ortalama msj/dk", peakRate: "En yüksek msj/dk" },
    zh: { uniqueTitle: "最近 15 分钟内发言的不同用户", viewersTitle: "本次观看人数", rateTitle: "每分钟聊天消息", avgViewers: "平均观看人数", peakViewers: "最高观看人数", avgUnique: "平均发言人数", peakUnique: "最高发言人数", total: "本次消息总数", avgRate: "平均 条/分", peakRate: "最高 条/分" },
    ja: { uniqueTitle: "直近15分間にチャットした人数", viewersTitle: "今回の視聴者数", rateTitle: "1分あたりのチャット件数", avgViewers: "平均視聴者数", peakViewers: "最大視聴者数", avgUnique: "平均ユニーク", peakUnique: "最大ユニーク", total: "今回のメッセージ数", avgRate: "平均 件/分", peakRate: "最大 件/分" },
    es: { uniqueTitle: "Participantes únicos en los últimos 15 min", viewersTitle: "Espectadores en esta sesión", rateTitle: "Mensajes del chat por minuto", avgViewers: "Espectadores promedio", peakViewers: "Pico de espectadores", avgUnique: "Únicos promedio", peakUnique: "Pico de únicos", total: "Mensajes en esta sesión", avgRate: "Promedio msj/min", peakRate: "Pico msj/min" },
    ar: { uniqueTitle: "المشاركون الفريدون في آخر 15 دقيقة", viewersTitle: "المشاهدون في هذه الجلسة", rateTitle: "رسائل الدردشة في الدقيقة", avgViewers: "متوسط المشاهدين", peakViewers: "ذروة المشاهدين", avgUnique: "متوسط الفريدين", peakUnique: "ذروة الفريدين", total: "رسائل هذه الجلسة", avgRate: "متوسط رسالة/د", peakRate: "ذروة رسالة/د" },
    pl: { uniqueTitle: "Unikalni piszący w ostatnich 15 min", viewersTitle: "Widzowie w tej sesji", rateTitle: "Wiadomości na czacie na minutę", avgViewers: "Średnio widzów", peakViewers: "Szczyt widzów", avgUnique: "Średnio unik.", peakUnique: "Szczyt unik.", total: "Wiadomości w tej sesji", avgRate: "Średnio wiad./min", peakRate: "Szczyt wiad./min" }
  };

  const TIP_STYLE = `
    :host { all: initial; }
    .tip {
      position: fixed; z-index: 2147483000; width: min(328px, 100vw - 16px);
      box-sizing: border-box; padding: 12px 14px; border: 1px solid #34393d; border-radius: 12px;
      background: #161b1f; color: #f5f7f6; box-shadow: 0 12px 32px #0007;
      font: 400 13px/18px "Segoe UI", Inter, system-ui, sans-serif; pointer-events: none;
    }
    h3 { margin: 0 0 6px; font-size: 13px; font-weight: 650; }
    .row { display: flex; justify-content: space-between; gap: 12px; padding: 2px 0; color: #b6c0c8; }
    .row b { color: #f5f7f6; font-variant-numeric: tabular-nums; }
    .current { color: #f5f7f6; }
    .current b { color: #89ec77; }
    .current + .row:not(.current), p { border-top: 1px solid #ffffff20; margin: 7px 0 0; padding-top: 8px; }
    p { font-size: 12px; color: #b6c0c8; }
  `;

  let on = true;
  let lang = "en";
  let viewers = null;
  let hooked = null;
  let addedTabIndex = false;
  let tip = null;
  let list = null;
  let observer = null;
  let channel = null;
  let lastSeen = new Map(); // lower-case name -> when they last wrote
  let counted = new WeakSet(); // message rows already counted
  let arrivals = []; // times of messages that arrived live, newest last
  let total = 0; // messages this session
  let samples = null; // { viewers: [sum, n, peak], unique: [...], rate: [...] }
  let firstLive = 0; // when live counting began, for the average rate
  let primed = false;
  let scrolledAt = 0;
  let scanTimer = 0;

  const alive = () => life.active && Boolean(globalThis.chrome?.runtime?.id);
  const tr = (key) => (TEXT[lang] || TEXT.en)[key] ?? TEXT.en[key];
  const resolveLang = (code) => {
    if (globalThis.KickModLang?.resolve) {
      return globalThis.KickModLang.resolve(code);
    }
    const short = String(code || "").toLowerCase().slice(0, 2);
    return TEXT[short] ? short : "en";
  };
  const quietly = (work) => (...args) => {
    try {
      return work(...args);
    } catch {
      return undefined; // Kick changed something: do nothing rather than break the page
    }
  };
  const shown = (element) => {
    if (!element?.isConnected || (typeof element.checkVisibility === "function" && !element.checkVisibility())) {
      return false;
    }
    const box = element.getBoundingClientRect();
    return box.width > 0 && box.height > 0;
  };
  const isThreadList = (element) =>
    Boolean(element.parentElement?.classList.contains("flex-1") && element.parentElement.parentElement?.querySelector(":scope > div > h2"));
  const format = (value, digits = 0) => {
    try {
      return new Intl.NumberFormat(document.documentElement.lang || undefined, { maximumFractionDigits: digits }).format(value);
    } catch {
      return String(Math.round(value));
    }
  };
  const freshSamples = () => ({ viewers: [0, 0, 0], unique: [0, 0, 0], rate: [0, 0, 0] });
  const addSample = (name, value) => {
    const entry = samples[name];
    entry[0] += value;
    entry[1] += 1;
    entry[2] = Math.max(entry[2], value);
  };
  const average = (name) => (samples[name][1] ? samples[name][0] / samples[name][1] : null);
  const peak = (name) => (samples[name][1] ? samples[name][2] : null);

  function activeChatters(now) {
    lastSeen.forEach((at, name) => {
      if (now - at >= UNIQUE_WINDOW_MS) {
        lastSeen.delete(name);
      }
    });
    return lastSeen.size;
  }

  const rateNow = (now) => {
    arrivals = arrivals.filter((at) => now - at < RATE_WINDOW_MS);
    return arrivals.length;
  };

  /** Every few seconds: the averages and peaks, and the counters redrawn as people drop out. */
  const sample = quietly(() => {
    if (!samples) {
      return;
    }
    const now = Date.now();
    const count = viewerCount();
    if (count !== null) {
      addSample("viewers", count);
    }
    if (list) {
      addSample("unique", activeChatters(now));
      // a full minute of chat has to be watched before a rate means anything
      if (firstLive && now - firstLive >= RATE_WINDOW_MS) {
        addSample("rate", rateNow(now));
      }
    }
    if (tip) renderTip();
  });

  // ---------- reading chat ----------

  const scan = quietly(() => {
    clearTimeout(scanTimer);
    scanTimer = 0;
    if (!list?.isConnected) {
      return;
    }
    const buttons = [...list.querySelectorAll(NAME_BUTTON)].filter((button) => !button.closest(SYSTEM_NOTICE));
    const now = Date.now();
    const live = primed && now - scrolledAt > SCROLL_QUIET_MS;
    let fresh = 0;
    buttons.forEach((button, index) => {
      const line = button.closest(".break-words, .wrap-break-word");
      const row = button.closest(ROW) || line;
      if (!row || counted.has(row)) {
        return;
      }
      counted.add(row);
      const name = button.textContent.trim().toLowerCase();
      const isFresh = live && index >= buttons.length - FRESH_ROWS;
      // the chat shown on arrival counts as just now; rows scrolled back into view do not make
      // anyone active again
      if (name && (!primed || isFresh || (live && !lastSeen.has(name)))) {
        lastSeen.set(name, now);
      }
      total += 1;
      if (isFresh) {
        fresh += 1;
      }
    });
    for (let i = 0; i < fresh; i += 1) {
      arrivals.push(now);
    }
    if (primed && !firstLive) {
      firstLive = now;
    }
    primed = true;
    if (tip && fresh) renderTip();
  });

  const onUserScroll = () => {
    scrolledAt = Date.now();
  };

  function watchList() {
    const next = on && channel ? [...document.querySelectorAll(LIST)].find((element) => !isThreadList(element) && shown(element)) || null : null;
    if (next === list) {
      return;
    }
    observer?.disconnect();
    ["wheel", "touchmove", "keydown", "pointerdown"].forEach((type) => list?.removeEventListener(type, onUserScroll, true));
    list = next;
    observer = null;
    primed = false; // the messages already there when chat appears are counted, but not as live activity
    if (!list) {
      return;
    }
    ["wheel", "touchmove", "keydown", "pointerdown"].forEach((type) => list.addEventListener(type, onUserScroll, { capture: true, passive: true }));
    observer = new MutationObserver(() => {
      scanTimer ||= setTimeout(scan, 80);
    });
    observer.observe(list, { childList: true, subtree: true });
    scan();
  }

  /** Another channel, or none: start over. */
  function checkChannel() {
    const next = KickModRoutes.channel();
    if (next !== channel) {
      channel = next;
      lastSeen = new Map();
      counted = new WeakSet();
      arrivals = [];
      total = 0;
      samples = freshSamples();
      firstLive = 0;
      primed = false;
      unmount();
    }
  }

  // ---------- Kick's viewer count ----------

  /** "26,799 watching" / "26 799" / "26.8K" -> 26799; null when there is no number. */
  function viewerCount() {
    if (!viewers?.isConnected) {
      return null;
    }
    // KickMod's count keeps its number in its (open) shadow root
    const text = (viewers.shadowRoot?.querySelector(".n") || viewers).textContent.replace(/\s+/g, " ");
    const short = /(\d+(?:[.,]\d+)?)\s*([KkMmКкМм])/.exec(text);
    if (short) {
      const value = Number(short[1].replace(",", "."));
      return Math.round(value * (/[KkКк]/.test(short[2]) ? 1000 : 1000000));
    }
    const digits = /\d[\d\s.,  ]*/.exec(text)?.[0].replace(/\D/g, "");
    return digits ? Number(digits) : null;
  }

  /** Kick's viewer count: the shown one with a number in it. */
  function findViewers() {
    return (
      [...document.querySelectorAll(VIEWERS)].find(
        (span) => /\d/.test(span.textContent) && !span.closest("[inert]") && shown(span)
      ) || null
    );
  }


  const value = (number, digits = 0) => (number === null ? "—" : format(number, digits));

  function tipRows() {
    const now = Date.now();
    const current = viewerCount();
    const minutes = firstLive ? (now - firstLive) / 60000 : 0;
    const unique = activeChatters(now);
    const rate = rateNow(now);
    return [
      [tr("uniqueTitle"), value(unique)],
      [tr("rateTitle"), value(rate)],
      [tr("avgViewers"), value(average("viewers") ?? current)],
      [tr("peakViewers"), value(Math.max(peak("viewers") ?? 0, current ?? 0) || null)],
      [tr("avgUnique"), value(average("unique"))],
      [tr("peakUnique"), value(Math.max(peak("unique") ?? 0, unique))],
      [tr("total"), value(total)],
      [tr("avgRate"), minutes >= 1 ? value(average("rate"), 1) : "—"],
      [tr("peakRate"), value(Math.max(peak("rate") ?? 0, rate))]
    ];
  }

  function renderTip() {
    if (!tip || !hooked?.isConnected) return hideTip();
    const { box, heading, rows } = tip;
    heading.textContent = tr("viewersTitle");
    box.dir = lang === "ar" ? "rtl" : "ltr";
    tipRows().forEach(([label, number], index) => {
      const row = rows[index];
      if (row.firstChild.textContent !== label) row.firstChild.textContent = label;
      if (row.lastChild.textContent !== number) row.lastChild.textContent = number;
    });
  }

  const showTip = quietly(() => {
    if (tip || !hooked || !samples) return;
    const host = document.createElement("span");
    host.setAttribute(TIP_ATTR, "");
    const root = host.attachShadow({ mode: "closed" });
    const style = document.createElement("style");
    style.textContent = TIP_STYLE;
    const box = document.createElement("div");
    box.className = "tip";
    box.setAttribute("role", "tooltip");
    const heading = document.createElement("h3");
    const rows = tipRows().map((_, index) => {
      const row = document.createElement("div");
      row.className = index < 2 ? "row current" : "row";
      row.append(document.createElement("span"), document.createElement("b"));
      return row;
    });
    box.append(heading, ...rows);
    const explanation = viewers.shadowRoot?.querySelector(".tip span");
    if (explanation) {
      const note = document.createElement("p");
      note.textContent = explanation.textContent;
      box.append(note);
    }
    root.append(style, box);
    tip = { host, box, rows, heading };
    document.body.appendChild(host);
    renderTip();
    const rect = hooked.getBoundingClientRect();
    const left = Math.max(8, Math.min(rect.left + (rect.width - box.offsetWidth) / 2, innerWidth - box.offsetWidth - 8));
    const maxTop = innerHeight - box.offsetHeight - 8;
    const top = rect.bottom + 8 <= maxTop ? rect.bottom + 8 : rect.top - box.offsetHeight - 8;
    box.style.left = Math.round(left) + "px";
    box.style.top = Math.max(8, Math.round(top)) + "px";
  });

  function hideTip() {
    tip?.host.remove();
    tip = null;
  }

  function unmount() {
    hideTip();
    if (!hooked) return;
    hooked.removeEventListener("mouseenter", showTip);
    hooked.removeEventListener("focus", showTip);
    hooked.removeEventListener("mouseleave", hideTip);
    hooked.removeEventListener("blur", hideTip);
    if (addedTabIndex) hooked.removeAttribute("tabindex");
    viewers.removeAttribute("data-km-stats-anchor");
    hooked = viewers = null;
  }

  function hookViewers(next) {
    if (viewers === next && hooked?.isConnected) return;
    unmount();
    if (!next) return;
    viewers = next;
    hooked = viewers.shadowRoot?.querySelector(".count") || viewers;
    viewers.setAttribute("data-km-stats-anchor", "");
    addedTabIndex = !hooked.hasAttribute("tabindex");
    if (addedTabIndex) hooked.tabIndex = 0;
    hooked.addEventListener("mouseenter", showTip);
    hooked.addEventListener("focus", showTip);
    hooked.addEventListener("mouseleave", hideTip);
    hooked.addEventListener("blur", hideTip);
  }

  life.listen(window, "resize", hideTip);
  life.listen(window, "scroll", (event) => {
    if (tip && (event.target === document || event.target.contains?.(viewers))) hideTip();
  }, true);
  life.listen(document, "keydown", (event) => { if (event.key === "Escape") hideTip(); });

  const mount = quietly(() => {
    if (!alive()) {
      clearInterval(mountTimer);
      clearInterval(sampleTimer);
      observer?.disconnect();
      unmount();
      return;
    }
    checkChannel();
    watchList();
    if (!on || !list) {
      unmount();
      return;
    }
    const native = findViewers();
    const injected = !native && [...document.querySelectorAll(INJECTED)].find((host) => !host.closest(LIST) && shown(host));
    hookViewers(native || injected || null);
  });

  let mountTimer = 0;
  let sampleTimer = 0;
  let loaded = false;
  // a region-restricted / 403 page has no chat: the timers rest there (kick-page-state.js)
  const restricted = () => globalThis.KickModPageState?.blocked === true;

  function runTimers(want) {
    if (want && loaded && !mountTimer) {
      mountTimer = setInterval(mount, MOUNT_MS);
      sampleTimer = setInterval(sample, SAMPLE_MS);
      mount();
      sample();
    } else if (!want && mountTimer) {
      clearInterval(mountTimer);
      clearInterval(sampleTimer);
      mountTimer = 0;
      sampleTimer = 0;
    }
  }
  chrome.storage.local
    .get([ON_KEY, LANG_KEY])
    .then((stored) => {
      if (!life.active) return;
      on = stored[ON_KEY] !== false;
      lang = resolveLang(stored[LANG_KEY] || navigator.language);
      loaded = true;
      runTimers(!restricted());
    })
    .catch(() => {});
  globalThis.KickModPageState?.onChange((blocked) => runTimers(!blocked));
  life.changes(
    quietly((changes, area) => {
      if (area !== "local") {
        return;
      }
      if (changes[ON_KEY]) {
        on = changes[ON_KEY].newValue !== false;
        mount();
      }
      if (changes[LANG_KEY]) {
        lang = resolveLang(changes[LANG_KEY].newValue || navigator.language);
        hideTip();
      }
    })
  );

  return () => {
    on = false;
    watchList();
    unmount();
  };
});
