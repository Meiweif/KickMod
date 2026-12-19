/*
 * Session Chat Stats: two counters in the stream's metadata row, with the viewer count
 * used for sampling and hover details. The first counts the different people who wrote in chat in the last 15
 * minutes ("291 unique"; someone silent for 15 minutes drops out), its digits rolling up the way
 * Kick's viewer count does; the second is how lively chat is: messages in the last minute
 * ("12 msg/m"). Hovering any of the three (Kick's viewer count too) shows a small card with the
 * averages and peaks since the channel was opened. Everything starts over on another channel, or
 * when the page is reloaded.
 *
 * Read from the page as Kick has drawn it; nothing is stored or sent. Kick keys each chat row (the
 * element with data-index) by its message id, so every message is counted once, however often it
 * is redrawn. Rows mounted again while you scroll back are old messages, not new activity.
 */
(() => {
  try {
    if (localStorage.getItem("kickmod:off") === "1") {
      return; // KickMod is switched off in the popup (see kick-runtime-gate.js)
    }
  } catch {
    /* no page storage (sandboxed frame): run as usual */
  }
  if (globalThis.__kickmodSessionStats) {
    return;
  }
  globalThis.__kickmodSessionStats = true;

  const ON_KEY = "kickmod:sessionStats";
  const LANG_KEY = "kickmod:lang";
  const HOST_ATTR = "data-kickmod-stats";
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
  const ROLL_MS = 380;
  const STAT_GAP_PX = 12; // between the viewer count and each counter (was 8; Kick's own count row uses 4)

  const TEXT = {
    en: { unique: "unique", rate: "msg/m", uniqueTitle: "Unique chatters in the last 15 min", viewersTitle: "Viewers this session", rateTitle: "Chat messages per minute", avgViewers: "Average viewers", peakViewers: "Peak viewers", avgUnique: "Average unique", peakUnique: "Peak unique", total: "Messages this session", avgRate: "Average msg/m", peakRate: "Peak msg/m" },
    ru: { unique: "уник.", rate: "сообщ/м", uniqueTitle: "Уникальные пользователи за последние 15 мин", viewersTitle: "Зрители за сеанс", rateTitle: "Сообщений в чате в минуту", avgViewers: "Среднее кол-во зрителей", peakViewers: "Пиковое кол-во зрителей", avgUnique: "Среднее кол-во уник.", peakUnique: "Пиковое кол-во уник.", total: "Сообщений за сеанс", avgRate: "Среднее сообщ/м", peakRate: "Пиковое сообщ/м" },
    tr: { unique: "tekil", rate: "msj/dk", uniqueTitle: "Son 15 dakikadaki tekil sohbet edenler", viewersTitle: "Bu oturumdaki izleyiciler", rateTitle: "Dakikadaki sohbet mesajları", avgViewers: "Ortalama izleyici", peakViewers: "En yüksek izleyici", avgUnique: "Ortalama tekil", peakUnique: "En yüksek tekil", total: "Bu oturumdaki mesajlar", avgRate: "Ortalama msj/dk", peakRate: "En yüksek msj/dk" },
    zh: { unique: "人发言", rate: "条/分", uniqueTitle: "最近 15 分钟内发言的不同用户", viewersTitle: "本次观看人数", rateTitle: "每分钟聊天消息", avgViewers: "平均观看人数", peakViewers: "最高观看人数", avgUnique: "平均发言人数", peakUnique: "最高发言人数", total: "本次消息总数", avgRate: "平均 条/分", peakRate: "最高 条/分" },
    ja: { unique: "人", rate: "件/分", uniqueTitle: "直近15分間にチャットした人数", viewersTitle: "今回の視聴者数", rateTitle: "1分あたりのチャット件数", avgViewers: "平均視聴者数", peakViewers: "最大視聴者数", avgUnique: "平均ユニーク", peakUnique: "最大ユニーク", total: "今回のメッセージ数", avgRate: "平均 件/分", peakRate: "最大 件/分" },
    es: { unique: "únicos", rate: "msj/min", uniqueTitle: "Participantes únicos en los últimos 15 min", viewersTitle: "Espectadores en esta sesión", rateTitle: "Mensajes del chat por minuto", avgViewers: "Espectadores promedio", peakViewers: "Pico de espectadores", avgUnique: "Únicos promedio", peakUnique: "Pico de únicos", total: "Mensajes en esta sesión", avgRate: "Promedio msj/min", peakRate: "Pico msj/min" },
    ar: { unique: "فريد", rate: "رسالة/د", uniqueTitle: "المشاركون الفريدون في آخر 15 دقيقة", viewersTitle: "المشاهدون في هذه الجلسة", rateTitle: "رسائل الدردشة في الدقيقة", avgViewers: "متوسط المشاهدين", peakViewers: "ذروة المشاهدين", avgUnique: "متوسط الفريدين", peakUnique: "ذروة الفريدين", total: "رسائل هذه الجلسة", avgRate: "متوسط رسالة/د", peakRate: "ذروة رسالة/د" },
    pl: { unique: "unik.", rate: "wiad./min", uniqueTitle: "Unikalni piszący w ostatnich 15 min", viewersTitle: "Widzowie w tej sesji", rateTitle: "Wiadomości na czacie na minutę", avgViewers: "Średnio widzów", peakViewers: "Szczyt widzów", avgUnique: "Średnio unik.", peakUnique: "Szczyt unik.", total: "Wiadomości w tej sesji", avgRate: "Średnio wiad./min", peakRate: "Szczyt wiad./min" }
  };

  const USER_ICON =
    '<svg viewBox="0 0 16 16" width="16" height="16" fill="none" aria-hidden="true" focusable="false">' +
    '<circle cx="6" cy="5.25" r="2.5" stroke="currentColor" stroke-width="1.4"/>' +
    '<path d="M1.75 13.25c.4-2.3 2.1-3.75 4.25-3.75s3.85 1.45 4.25 3.75" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>' +
    '<path d="M10.5 3.1a2.4 2.4 0 0 1 0 4.4M12 9.75c1.25.45 2 1.6 2.25 3.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>';
  const CHAT_ICON =
    '<svg viewBox="0 0 16 16" width="16" height="16" fill="none" aria-hidden="true" focusable="false">' +
    '<path d="M2.5 4.25A1.75 1.75 0 0 1 4.25 2.5h7.5a1.75 1.75 0 0 1 1.75 1.75v5a1.75 1.75 0 0 1-1.75 1.75H7.5l-3 2.5V11h-.25A1.75 1.75 0 0 1 2.5 9.25v-5Z" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/>' +
    '<path d="M5.5 6.75h5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>';

  const STYLE = `
    :host { display: inline-flex; align-items: center; gap: ${STAT_GAP_PX}px; }
    .stat {
      display: inline-flex; align-items: center; gap: 4px; white-space: nowrap;
      color: var(--km-fg, #a9adb5); font: inherit; line-height: inherit;
      font-variant-numeric: tabular-nums; cursor: default;
    }
    .stat svg { flex: none; color: var(--km-fg, #a9adb5); }
    .num { display: inline-flex; }
    .slot { position: relative; display: inline-block; height: 1.25em; line-height: 1.25em; overflow: hidden; vertical-align: bottom; }
    .col { display: flex; flex-direction: column; }
    .col > span { height: 1.25em; line-height: 1.25em; text-align: center; }
    .col.roll { transition: transform ${ROLL_MS}ms cubic-bezier(.2,.8,.2,1); transform: translateY(-50%); }
    .slot.up { animation: km-glow ${ROLL_MS * 2}ms ease-out; }
    @keyframes km-glow { 0%, 40% { color: #53fc18; } 100% { color: inherit; } }
    @media (prefers-reduced-motion: reduce) { .col.roll { transition: none; } .slot.up { animation: none; } }
  `;

  const TIP_STYLE = `
    :host { all: initial; }
    .tip {
      position: fixed; z-index: 2147483000; min-width: 200px; max-width: 300px; box-sizing: border-box;
      padding: 10px 12px; border: 1px solid rgba(255,255,255,.1); border-radius: 8px;
      background: #14171a; color: #e8eaed; box-shadow: 0 10px 28px rgba(0,0,0,.5);
      font: 500 12px/17px Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      pointer-events: none;
    }
    .tip[hidden] { display: none; }
    h3 { margin: 0 0 6px; color: #fff; font-size: 12px; font-weight: 700; }
    .row { display: flex; justify-content: space-between; gap: 16px; padding: 2px 0; }
    .row span { color: #a9adb5; }
    .row b { color: #fff; font-weight: 700; font-variant-numeric: tabular-nums; }
  `;

  let on = true;
  let lang = "en";
  let ui = null;
  let tip = null; // { host, box }
  let tipFor = null; // "viewers" | "unique" | "rate" while one is hovered
  let viewers = null; // the viewer count the counters sit after (Kick's or KickMod's), or null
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

  const alive = () => Boolean(globalThis.chrome?.runtime?.id);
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

  // ---------- the numbers, with Kick's rolling digits ----------

  /** Draw a number; digits that changed roll up from the old one to the new one. */
  function setNumber(box, value, roll) {
    const text = format(value);
    const old = box.dataset.value || "";
    if (old === text) {
      return;
    }
    box.dataset.value = text;
    const chars = [...text];
    const before = [...old];
    // compared from the right, so 99 -> 100 rolls the right digits and adds one on the left
    const offset = chars.length - before.length;
    const slots = chars.map((char, index) => {
      const prev = before[index - offset];
      const slot = document.createElement("span");
      slot.className = "slot";
      const col = document.createElement("span");
      col.className = "col";
      if (roll && /\d/.test(char) && prev !== char) {
        const from = document.createElement("span");
        from.textContent = prev && /\d/.test(prev) ? prev : " ";
        const to = document.createElement("span");
        to.textContent = char;
        col.append(from, to);
        slot.classList.add("up");
        // frames wait in a background tab: never roll a column already settled on its new digit
        requestAnimationFrame(() => requestAnimationFrame(() => col.childElementCount === 2 && col.classList.add("roll")));
        setTimeout(() => {
          if (col.isConnected) {
            col.replaceChildren(to);
            col.classList.remove("roll");
          }
        }, ROLL_MS + 40);
      } else {
        const only = document.createElement("span");
        only.textContent = char;
        col.append(only);
      }
      slot.append(col);
      return slot;
    });
    box.replaceChildren(...slots);
  }

  /** Chatters who wrote in the last 15 minutes; the others drop out. */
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

  function render(roll) {
    if (!ui) {
      return;
    }
    const now = Date.now();
    setNumber(ui.unique, activeChatters(now), roll);
    setNumber(ui.rate, rateNow(now), false);
    if (tipFor) {
      renderTip();
    }
  }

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
    if (ui?.host.isConnected) {
      render(false);
    }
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
    const before = activeChatters(now);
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
    render(activeChatters(now) > before);
  });

  const onUserScroll = () => {
    scrolledAt = Date.now();
  };

  function watchList() {
    const next = on ? [...document.querySelectorAll(LIST)].find((element) => !isThreadList(element) && shown(element)) || null : null;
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
    const [first = "", second = ""] = location.pathname.split("/").filter(Boolean);
    const next = (first === "popout" ? second : first).toLowerCase();
    if (next !== channel) {
      channel = next;
      lastSeen = new Map();
      counted = new WeakSet();
      arrivals = [];
      total = 0;
      samples = freshSamples();
      firstLive = 0;
      primed = false;
      if (ui) {
        delete ui.unique.dataset.value;
        delete ui.rate.dataset.value;
        render(false);
      }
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

  // Read the native count independently of the wrapping title card used for display.
  function findSpot() {
    const end = globalThis.KickModChannel?.metadataEnd();
    const native = findViewers();
    if (native) {
      if (!end && !globalThis.KickModHydrated(native)) return null;
      return { after: end || native, count: native, look: native, native: true };
    }
    const injected = [...document.querySelectorAll(INJECTED)].find((host) => !host.closest(LIST) && shown(host));
    if (injected) {
      return { after: injected, count: injected, look: injected.shadowRoot?.querySelector(".words") || injected };
    }
    return end ? { after: end, count: null, look: null } : null;
  }

  // ---------- hover cards ----------

  function ensureTip() {
    if (tip) {
      return tip;
    }
    const host = document.createElement("span");
    host.setAttribute(TIP_ATTR, "");
    const root = host.attachShadow({ mode: "closed" });
    const style = document.createElement("style");
    style.textContent = TIP_STYLE;
    const box = document.createElement("div");
    box.className = "tip";
    box.setAttribute("role", "tooltip");
    box.hidden = true;
    root.append(style, box);
    tip = { host, box };
    return tip;
  }

  const value = (number, digits = 0) => (number === null ? "—" : format(number, digits));

  function tipRows() {
    if (tipFor === "viewers") {
      const current = viewerCount();
      return [tr("viewersTitle"), [tr("avgViewers"), value(average("viewers") ?? current)], [tr("peakViewers"), value(Math.max(peak("viewers") ?? 0, current ?? 0) || null)]];
    }
    if (tipFor === "unique") {
      return [tr("uniqueTitle"), [tr("avgUnique"), value(average("unique"))], [tr("peakUnique"), value(Math.max(peak("unique") ?? 0, lastSeen.size))]];
    }
    // the rate's average: live messages over the minutes watched, once a minute has passed
    const minutes = firstLive ? (Date.now() - firstLive) / 60000 : 0;
    return [
      tr("rateTitle"),
      [tr("total"), value(total)],
      [tr("avgRate"), minutes >= 1 ? value(average("rate"), 1) : "—"],
      [tr("peakRate"), value(Math.max(peak("rate") ?? 0, rateNow(Date.now())))]
    ];
  }

  function renderTip() {
    const { box } = ensureTip();
    const [title, ...rows] = tipRows();
    const heading = document.createElement("h3");
    heading.textContent = title;
    box.replaceChildren(
      heading,
      ...rows.map(([label, number]) => {
        const row = document.createElement("div");
        row.className = "row";
        const name = document.createElement("span");
        name.textContent = label;
        const shownValue = document.createElement("b");
        shownValue.textContent = number;
        row.append(name, shownValue);
        return row;
      })
    );
    box.dir = lang === "ar" ? "rtl" : "ltr";
  }

  const showTip = quietly((kind, anchor) => {
    const { host, box } = ensureTip();
    tipFor = kind;
    if (!host.isConnected) {
      document.body.appendChild(host);
    }
    renderTip();
    box.hidden = false;
    const rect = anchor.getBoundingClientRect();
    const width = box.offsetWidth;
    const left = Math.max(8, Math.min(rect.left + rect.width / 2 - width / 2, innerWidth - width - 8));
    const below = rect.bottom + 8 + box.offsetHeight < innerHeight;
    box.style.left = `${Math.round(left)}px`;
    box.style.top = `${Math.round(below ? rect.bottom + 8 : rect.top - box.offsetHeight - 8)}px`;
  });

  function hideTip() {
    tipFor = null;
    if (tip) {
      tip.box.hidden = true;
      tip.host.remove();
    }
  }

  const onViewersEnter = (event) => showTip("viewers", event.currentTarget);

  let hooked = null; // Kick's count, which gets the viewers card on hover (KickMod's has its own)

  function hookViewers(next, hover) {
    viewers = next;
    const target = hover ? next : null;
    if (hooked === target) {
      return;
    }
    hooked?.removeEventListener("mouseenter", onViewersEnter);
    hooked?.removeEventListener("mouseleave", hideTip);
    hooked = target;
    hooked?.addEventListener("mouseenter", onViewersEnter);
    hooked?.addEventListener("mouseleave", hideTip);
  }

  // ---------- the counters ----------

  function build() {
    const host = document.createElement("span");
    host.setAttribute(HOST_ATTR, "");
    const root = host.attachShadow({ mode: "closed" });
    const style = document.createElement("style");
    style.textContent = STYLE;
    const stat = (icon, kind) => {
      const box = document.createElement("span");
      box.className = "stat";
      box.innerHTML = icon; // constant markup
      const num = document.createElement("span");
      num.className = "num";
      const label = document.createElement("span");
      box.append(num, label);
      box.addEventListener("mouseenter", () => showTip(kind, box));
      box.addEventListener("mouseleave", hideTip);
      return { box, num, label };
    };
    const unique = stat(USER_ICON, "unique");
    const rate = stat(CHAT_ICON, "rate");
    root.append(style, unique.box, rate.box);
    ui = { host, unique: unique.num, rate: rate.num, uniqueLabel: unique.label, rateLabel: rate.label };
    renderText();
  }

  function renderText() {
    if (!ui) {
      return;
    }
    ui.uniqueLabel.textContent = tr("unique");
    ui.rateLabel.textContent = tr("rate");
    render(false);
  }

  /** Same type and colour as the count it sits next to; Kick's count type when there is none. */
  function matchLook(next, first) {
    const look = next
      ? getComputedStyle(next)
      : { fontFamily: "Inter, system-ui, -apple-system, sans-serif", fontSize: "14px", fontWeight: "700", lineHeight: "20px", color: "#a9adb5" };
    // the same gap before the first counter as between the two, whatever gap the row already has
    const rowGap = parseFloat(getComputedStyle(ui.host.parentElement).columnGap) || 0;
    const lead = first ? 0 : Math.max(0, STAT_GAP_PX - rowGap);
    ui.host.style.cssText =
      `display:inline-flex;align-items:center;gap:${STAT_GAP_PX}px;margin-inline-start:${lead}px;font-family:${look.fontFamily};font-size:${look.fontSize};` +
      `font-weight:${look.fontWeight};line-height:${look.lineHeight};--km-fg:${look.color};`;
  }

  function unmount() {
    ui?.host.remove();
    hideTip();
    hookViewers(null, false);
  }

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
    const spot = findSpot();
    if (!spot) {
      unmount();
      return;
    }
    hookViewers(spot.count, Boolean(spot.native));
    if (!ui) {
      build();
    }
    if (ui.host.previousElementSibling !== spot.after) {
      spot.after.after(ui.host);
      matchLook(spot.look, !spot.count);
      render(false);
    }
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
      on = stored[ON_KEY] !== false;
      lang = resolveLang(stored[LANG_KEY] || navigator.language);
      loaded = true;
      runTimers(!restricted());
    })
    .catch(() => {});
  globalThis.KickModPageState?.onChange((blocked) => runTimers(!blocked));
  chrome.storage.onChanged.addListener(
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
        renderText();
      }
    })
  );
})();
