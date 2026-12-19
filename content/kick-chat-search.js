/*
 * Chat Search: a magnifier at the left of the chat's header bar (just right of Kick's collapse
 * button) opens a panel over the top of the chat. It filters the live chat by message text, by
 * username, and by kind (your messages, @mentions, links, replies, moderators, subscribers, OG,
 * VIP). Matching rows on screen are marked and the others dimmed; the panel lists every match seen
 * since the page was opened, 20 to a page. Clicking a match opens it in full, with a button that
 * scrolls the chat to it while Kick still has it drawn. × or Escape clears it all.
 *
 * Kick switches channels without a page load and keeps the old chat mounted but hidden, so the
 * icon follows the chat on screen: on the address changing (popstate, the Navigation API, a poll
 * as backstop) and on DOM changes, it looks for the shown chat again, as kick-quick-macros.js does.
 *
 * Self-contained: its own strings and Shadow DOM. Reads only what Kick has drawn in the chat; no
 * requests, no cookies. Rows are never removed or hidden, only dimmed, so Kick's list keeps its
 * own heights and scrolling.
 */
(() => {
  try {
    if (localStorage.getItem("kickmod:off") === "1") {
      return; // KickMod is switched off in the popup (see kick-runtime-gate.js)
    }
  } catch {
    /* no page storage (sandboxed frame): run as usual */
  }
  if (globalThis.__kickmodChatSearch) {
    return;
  }
  globalThis.__kickmodChatSearch = true;

  const ON_KEY = "kickmod:chatSearch";
  const LANG_KEY = "kickmod:lang";
  const HOST_ATTR = "data-kickmod-search";
  const STYLE_ATTR = "data-kickmod-search-style";
  const LAYER_ATTR = "data-kickmod-search-panel";
  const QUICK_ATTR = "data-kickmod-quick";
  const ROW_ATTR = "data-km-search";
  const LIST = "#chatroom-messages";
  const CHATROOM = "#channel-chatroom";
  const NAME_BUTTON = "button.font-bold[data-prevent-expand], button.font-bold[title]";
  const SYSTEM_NOTICE = ".bg-surface-bg-highest";
  const KNOWN_HEADER = 'div[class*="min-h-[38px]"], div.shrink-0.items-center.justify-between';
  const KEEP = 3000; // messages remembered this page visit
  const PAGE_SIZE = 20;
  const MIN_WIDTH = 260;
  const COMPACT_WIDTH = 340; // px; expanded, the panel takes nearly the whole chat column
  const BIG_SHARE = 0.72; // expanded height: this much of the chat column...
  const BIG_MIN_HEIGHT = 420;
  const BIG_MAX_HEIGHT = 650; // ...between these, and never past the bottom of the window
  const GAP = 6; // between the collapse button and the icon
  const SCAN_MS = 300;
  const POLL_MS = 1000;
  const ROUTE_RESCANS_MS = [150, 600, 1500, 3000]; // the new chat comes in over a moment
  const FILTERS = ["all", "own", "mention", "link", "reply", "mod", "sub", "og", "vip"];
  const BADGES = ["mod", "sub", "og", "vip", "reply", "link"];
  const LINK = /\b(?:https?:\/\/|www\.)\S+|\b[\w-]{2,}\.(?:com|net|org|tv|gg|io|ru|me|ly|co|app|dev|xyz|link)\b/i;
  const MENTION = /(^|[^\w@])@[\w.-]{2,}/;

  const TEXT = {
    en: { title: "Search chat", text: "Message text", user: "Username", all: "All", own: "From Me", mention: "@Mentions", link: "Links", reply: "Replies", mod: "Mods", sub: "Subs", og: "OG", vip: "VIP", clear: "Clear", close: "Close", found: "{n} found", none: "No matches yet", idle: "Type a word or a name, or pick a filter", gone: "No longer on screen", prev: "Prev", next: "Next", page: "Page {x} / {y}", expand: "Expand", collapse: "Collapse", jump: "Show in chat" },
    ru: { title: "Поиск по чату", text: "Текст сообщения", user: "Имя пользователя", all: "Все", own: "Мои", mention: "@Упоминания", link: "Ссылки", reply: "Ответы", mod: "Модеры", sub: "Сабы", og: "OG", vip: "VIP", clear: "Очистить", close: "Закрыть", found: "Найдено: {n}", none: "Совпадений пока нет", idle: "Введите слово или имя, или выберите фильтр", gone: "Уже не на экране", prev: "Назад", next: "Далее", page: "Стр. {x} / {y}", expand: "Развернуть", collapse: "Свернуть", jump: "Показать в чате" },
    tr: { title: "Sohbette ara", text: "Mesaj metni", user: "Kullanıcı adı", all: "Tümü", own: "Benim", mention: "@Bahsetmeler", link: "Bağlantılar", reply: "Yanıtlar", mod: "Modlar", sub: "Aboneler", og: "OG", vip: "VIP", clear: "Temizle", close: "Kapat", found: "{n} sonuç", none: "Henüz eşleşme yok", idle: "Bir kelime veya ad yazın ya da filtre seçin", gone: "Artık ekranda değil", prev: "Önceki", next: "Sonraki", page: "Sayfa {x} / {y}", expand: "Genişlet", collapse: "Daralt", jump: "Sohbette göster" },
    zh: { title: "搜索聊天", text: "消息内容", user: "用户名", all: "全部", own: "我的", mention: "@提及", link: "链接", reply: "回复", mod: "管理员", sub: "订阅者", og: "OG", vip: "VIP", clear: "清除", close: "关闭", found: "找到 {n} 条", none: "暂无匹配", idle: "输入文字或用户名，或选择筛选", gone: "已不在屏幕上", prev: "上一页", next: "下一页", page: "第 {x} / {y} 页", expand: "展开", collapse: "收起", jump: "在聊天中显示" },
    ja: { title: "チャット検索", text: "メッセージ本文", user: "ユーザー名", all: "すべて", own: "自分", mention: "@メンション", link: "リンク", reply: "返信", mod: "モデレーター", sub: "サブスク", og: "OG", vip: "VIP", clear: "クリア", close: "閉じる", found: "{n} 件", none: "まだ一致なし", idle: "語句か名前を入力するか、フィルターを選択", gone: "画面から消えました", prev: "前へ", next: "次へ", page: "{x} / {y} ページ", expand: "広げる", collapse: "縮める", jump: "チャットで表示" },
    es: { title: "Buscar en el chat", text: "Texto del mensaje", user: "Usuario", all: "Todo", own: "Míos", mention: "@Menciones", link: "Enlaces", reply: "Respuestas", mod: "Mods", sub: "Subs", og: "OG", vip: "VIP", clear: "Borrar", close: "Cerrar", found: "{n} encontrados", none: "Aún sin coincidencias", idle: "Escribe una palabra o un nombre, o elige un filtro", gone: "Ya no está en pantalla", prev: "Anterior", next: "Siguiente", page: "Página {x} / {y}", expand: "Ampliar", collapse: "Reducir", jump: "Ver en el chat" },
    ar: { title: "البحث في الدردشة", text: "نص الرسالة", user: "اسم المستخدم", all: "الكل", own: "رسائلي", mention: "@الإشارات", link: "روابط", reply: "ردود", mod: "المشرفون", sub: "المشتركون", og: "OG", vip: "VIP", clear: "مسح", close: "إغلاق", found: "{n} نتيجة", none: "لا نتائج بعد", idle: "اكتب كلمة أو اسمًا، أو اختر فلترًا", gone: "لم تعد على الشاشة", prev: "السابق", next: "التالي", page: "صفحة {x} / {y}", expand: "توسيع", collapse: "تصغير", jump: "عرض في الدردشة" },
    pl: { title: "Szukaj w czacie", text: "Treść wiadomości", user: "Nazwa użytkownika", all: "Wszystko", own: "Moje", mention: "@Wzmianki", link: "Linki", reply: "Odpowiedzi", mod: "Mody", sub: "Suby", og: "OG", vip: "VIP", clear: "Wyczyść", close: "Zamknij", found: "Znaleziono: {n}", none: "Brak wyników", idle: "Wpisz słowo lub nazwę albo wybierz filtr", gone: "Już nie na ekranie", prev: "Wstecz", next: "Dalej", page: "Strona {x} / {y}", expand: "Rozwiń", collapse: "Zwiń", jump: "Pokaż w czacie" }
  };

  const ICON =
    '<svg viewBox="0 0 20 20" width="18" height="18" fill="none" aria-hidden="true" focusable="false">' +
    '<circle cx="8.75" cy="8.75" r="5.25" stroke="currentColor" stroke-width="1.7"/>' +
    '<path d="m12.75 12.75 4 4" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>';
  const EXPAND_ICON =
    '<svg viewBox="0 0 16 16" width="14" height="14" fill="none" aria-hidden="true" focusable="false">' +
    '<path d="M9.5 2.5h4v4M6.5 13.5h-4v-4M13.5 2.5 9 7M2.5 13.5 7 9" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const COLLAPSE_ICON =
    '<svg viewBox="0 0 16 16" width="14" height="14" fill="none" aria-hidden="true" focusable="false">' +
    '<path d="M13 7H9V3M3 9h4v4M9 7l4.5-4.5M7 9l-4.5 4.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const CLOSE_ICON =
    '<svg viewBox="0 0 16 16" width="14" height="14" fill="none" aria-hidden="true" focusable="false">' +
    '<path d="m4 4 8 8M12 4l-8 8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';

  const STYLE = `
    :host { display: block; }
    * { box-sizing: border-box; }
    .trigger {
      display: grid; place-items: center; width: 28px; height: 28px; padding: 0; margin: 0;
      border: 0; border-radius: 6px; background: transparent; color: #a8aeb6; cursor: pointer;
      transition: background-color .15s ease, color .15s ease;
    }
    .trigger:hover, .trigger.open { background: rgba(255,255,255,.08); color: #fff; }
    .trigger.active { color: #53fc18; }
    .trigger:focus-visible { outline: 2px solid #53fc18; outline-offset: 1px; }
    .panel {
      display: flex; flex-direction: column; gap: 10px; padding: 12px;
      border: 1px solid #2f3339; border-radius: 10px; background: #191b1f; color: #e8eaed;
      box-shadow: 0 12px 32px rgba(0,0,0,.5);
      font: 500 13px/18px Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      opacity: 0; transform: translateY(-4px); transition: opacity .14s ease, transform .14s ease;
      pointer-events: auto;
    }
    .panel.open { opacity: 1; transform: none; }
    .top { display: flex; align-items: center; gap: 4px; }
    .top h2 { flex: 1; margin: 0; color: #fff; font-size: 13px; font-weight: 700; }
    .icon {
      display: grid; place-items: center; width: 26px; height: 26px; padding: 0; border: 0; border-radius: 6px;
      background: transparent; color: #a8aeb6; cursor: pointer;
    }
    .icon:hover { background: #24272c; color: #fff; }
    .fields { display: grid; grid-template-columns: 1fr 1fr auto; gap: 6px; }
    .field { position: relative; min-width: 0; }
    input {
      width: 100%; height: 32px; padding: 0 10px; border: 1px solid #2f3339; border-radius: 6px;
      background: #14171a; color: #fff; font: inherit; outline: none;
    }
    input::placeholder { color: #6f757d; }
    input:focus { border-color: #53fc18; }
    .x {
      display: grid; place-items: center; width: 32px; height: 32px; padding: 0; border: 1px solid #2f3339;
      border-radius: 6px; background: #14171a; color: #a8aeb6; cursor: pointer; font-size: 16px; font-weight: 600; line-height: 1;
    }
    .x:hover { color: #fff; background: #24272c; }
    .chips { display: flex; flex-wrap: wrap; gap: 5px; }
    .chip {
      height: 26px; padding: 0 10px; border: 1px solid #2f3339; border-radius: 9999px;
      background: #14171a; color: #a8aeb6; font: 600 12px/24px Inter, -apple-system, "Segoe UI", sans-serif;
      cursor: pointer; white-space: nowrap;
    }
    .chip:hover { color: #fff; border-color: #3a3f46; }
    .chip[aria-pressed="true"] { background: rgba(83,252,24,.12); border-color: rgba(83,252,24,.5); color: #53fc18; }
    .chip:focus-visible, .x:focus-visible, .hit:focus-visible, .icon:focus-visible, .pager button:focus-visible, .jump:focus-visible {
      outline: 2px solid #53fc18; outline-offset: 1px;
    }
    .count { color: #8b9199; font-size: 11px; font-weight: 700; letter-spacing: .03em; text-transform: uppercase; }
    .hits {
      display: flex; flex-direction: column; gap: 2px; max-height: min(300px, 40vh); overflow-y: auto;
      margin: 0 -6px; padding: 0 2px; scrollbar-width: thin; scrollbar-color: #3a3f46 transparent;
    }
    /* expanded: the panel gets a height of its own and the list takes all of it that is left */
    .panel.big { overflow: hidden; }
    .panel.big .hits { flex: 1 1 auto; min-height: 0; max-height: none; }
    .hits:empty { display: none; }
    .item { flex-shrink: 0; border-radius: 6px; }
    .item.open { background: #202328; }
    .hit {
      display: block; flex-shrink: 0; width: 100%; min-height: 30px; margin: 0; padding: 6px 8px; border: 0; border-radius: 6px;
      background: transparent; color: #d7dadf; font: 500 13px/1.35 Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      text-align: start; cursor: pointer; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
    }
    .hit:hover { background: #24272c; }
    .item.open .preview { display: none; }
    .item[data-gone] .hit { opacity: .6; }
    .hit b { color: #fff; font-weight: 700; }
    .hit time { margin-inline-end: 6px; color: #6f757d; font-size: 11px; font-variant-numeric: tabular-nums; }
    .detail { padding: 0 8px 8px; }
    .full { margin: 0 0 8px; color: #e8eaed; font-size: 13px; line-height: 1.45; white-space: pre-wrap; overflow-wrap: anywhere; }
    .meta { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
    .meta time { color: #8b9199; font-size: 11px; font-variant-numeric: tabular-nums; }
    .badge {
      padding: 1px 7px; border-radius: 9999px; background: #14171a; border: 1px solid #2f3339;
      color: #a8aeb6; font-size: 11px; font-weight: 700; line-height: 16px;
    }
    .jump {
      margin-inline-start: auto; height: 24px; padding: 0 10px; border: 1px solid rgba(83,252,24,.5); border-radius: 6px;
      background: rgba(83,252,24,.12); color: #53fc18; font: 600 12px/22px Inter, -apple-system, "Segoe UI", sans-serif; cursor: pointer;
    }
    .jump:disabled { border-color: #2f3339; background: #14171a; color: #6f757d; cursor: default; }
    .pager { display: flex; align-items: center; justify-content: space-between; gap: 8px; color: #8b9199; font-size: 12px; font-weight: 600; }
    .pager[hidden] { display: none; }
    .pager button {
      height: 26px; padding: 0 10px; border: 1px solid #2f3339; border-radius: 6px; background: #14171a;
      color: #d7dadf; font: 600 12px/24px Inter, -apple-system, "Segoe UI", sans-serif; cursor: pointer;
    }
    .pager button:hover:not(:disabled) { color: #fff; background: #24272c; }
    .pager button:disabled { opacity: .4; cursor: default; }
  `;

  // marks on Kick's own rows: a stylesheet of ours, not styles written into Kick's elements
  const PAGE_STYLE = `
    ${LIST} [${ROW_ATTR}="dim"] { opacity: .22; transition: opacity .12s ease; }
    ${LIST} [${ROW_ATTR}="dim"]:hover { opacity: .6; }
    ${LIST} [${ROW_ATTR}="hit"] { box-shadow: inset 2px 0 0 #53fc18; }
    ${LIST} [${ROW_ATTR}="flash"] { box-shadow: inset 2px 0 0 #53fc18; background: rgba(83,252,24,.14) !important; transition: background .6s ease; }
  `;

  let on = true;
  let lang = "en";
  let ui = null;
  let mounted = null; // { row, list, href }: the header bar the icon sits in, above which chat
  let list = null;
  let listObserver = null;
  let channel = null;
  let query = { text: "", user: "", filter: "all" };
  let messages = []; // [{ id, sender, text, at, flags, row: WeakRef }] newest last
  let records = new WeakMap(); // Kick's row -> its message in `messages`
  let nextId = 1;
  let page = 0; // shown page of matches, 0 = newest
  let openId = 0; // the match opened in full
  let drawn = ""; // what the list shows now, so a re-scan without changes draws nothing
  let listTimer = 0;
  let scanTimer = 0;
  let pageStyle = null;
  let placeTimer = 0;
  let pollTimer = 0;
  let routeTimers = [];
  let lastHref = location.href;

  const alive = () => Boolean(globalThis.chrome?.runtime?.id);
  const tr = (key, vars = {}) =>
    Object.entries(vars).reduce((text, [name, value]) => text.replace(`{${name}}`, value), (TEXT[lang] || TEXT.en)[key] ?? TEXT.en[key]);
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
  /** On screen: Kick keeps the last channel's chat mounted after a switch, hidden or 0×0. */
  const shown = (element) => {
    if (!element?.isConnected) {
      return false;
    }
    if (typeof element.checkVisibility === "function" && !element.checkVisibility()) {
      return false;
    }
    const box = element.getBoundingClientRect();
    return box.width > 0 && box.height > 0;
  };
  const isThreadList = (element) =>
    Boolean(element.parentElement?.classList.contains("flex-1") && element.parentElement.parentElement?.querySelector(":scope > div > h2"));
  const searching = () => Boolean(query.text || query.user || query.filter !== "all");

  // ---------- reading a message ----------

  /** The sender's line, the outlined row (a reply's card), and the row Kick keys by message id. */
  function partsOf(button) {
    const line = button.closest(".break-words, .wrap-break-word");
    if (!line) {
      return null;
    }
    const card = line.parentElement;
    const reply = Boolean(card?.classList.contains("flex-col") && card.querySelector(":scope > button") && card.closest(LIST));
    return { line, reply, row: button.closest("[data-index]") || (reply ? card : line) };
  }

  function messageText(button, line) {
    const range = document.createRange();
    range.setStartAfter(button);
    range.setEnd(line, line.childNodes.length);
    const part = range.cloneContents();
    part.querySelectorAll("img").forEach((img) => img.replaceWith(img.alt ? ` ${img.alt.trim()} ` : ""));
    return part.textContent.replace(/^\s*:\s*/, "").replace(/\s+/g, " ").trim();
  }

  /** What the badges before the name say: Kick's test ids, and their pictures' names. */
  function badgeWords(button) {
    const words = [];
    for (let node = button.previousElementSibling; node; node = node.previousElementSibling) {
      [node, ...node.querySelectorAll("[data-testid], img, svg, [title], [aria-label]")].forEach((element) => {
        words.push(element.getAttribute("data-testid"), element.getAttribute("alt"), element.getAttribute("title"), element.getAttribute("aria-label"));
      });
    }
    return words.filter(Boolean).join(" ").toLowerCase();
  }

  function read(button) {
    const parts = partsOf(button);
    if (!parts) {
      return null;
    }
    const sender = button.textContent.trim();
    const text = messageText(button, parts.line);
    const badges = badgeWords(button);
    const own = (globalThis.KickModChat?.name?.() || "").toLowerCase();
    return {
      sender,
      text,
      row: parts.row,
      flags: {
        own: Boolean(own) && sender.toLowerCase() === own,
        mention: MENTION.test(text),
        link: LINK.test(text) || Boolean(parts.line.querySelector("a[href]")),
        reply: parts.reply,
        mod: /identity-badge-moderator|\bmoderator\b|модератор/.test(badges),
        sub: /identity-badge-(sub|founder)|subscri|\bsub\b|founder|подпис|сабскр/.test(badges),
        og: /identity-badge-og|\bog\b/.test(badges),
        vip: /identity-badge-vip|\bvip\b/.test(badges)
      }
    };
  }

  function matches(message) {
    if (query.filter !== "all" && !message.flags[query.filter]) {
      return false;
    }
    if (query.user && !message.sender.toLowerCase().includes(query.user)) {
      return false;
    }
    return !query.text || message.text.toLowerCase().includes(query.text);
  }

  // ---------- the chat ----------

  function findList() {
    return [...document.querySelectorAll(LIST)].find((element) => !isThreadList(element) && shown(element)) || null;
  }

  /** Record new rows, and mark every row on screen while a search is on. */
  const scanList = quietly(() => {
    clearTimeout(listTimer);
    listTimer = 0;
    if (!list?.isConnected) {
      return;
    }
    const active = searching();
    const rows = new Map(); // row -> matches
    list.querySelectorAll(NAME_BUTTON).forEach((button) => {
      if (button.closest(SYSTEM_NOTICE)) {
        return;
      }
      const row = partsOf(button)?.row;
      if (!row) {
        return;
      }
      // each message is read once: Kick keys its rows by message id
      let message = records.get(row);
      if (!message || message.sender !== button.textContent.trim()) {
        const found = read(button);
        if (!found) {
          return;
        }
        message = { id: nextId++, sender: found.sender, text: found.text, flags: found.flags, at: Date.now(), row: new WeakRef(row) };
        records.set(row, message);
        messages.push(message);
        if (messages.length > KEEP) {
          messages = messages.slice(-KEEP);
        }
      }
      // a reply's card holds the quoted name too: the sender's own name comes last and wins
      rows.set(row, active && matches(message));
    });
    rows.forEach((hit, row) => {
      const want = !active ? null : hit ? "hit" : "dim";
      if (row.getAttribute(ROW_ATTR) === "flash") {
        return;
      }
      if (want && row.getAttribute(ROW_ATTR) !== want) {
        row.setAttribute(ROW_ATTR, want);
      } else if (!want && row.hasAttribute(ROW_ATTR)) {
        row.removeAttribute(ROW_ATTR);
      }
    });
    if (ui?.panelOpen) {
      renderHits();
    }
  });

  function clearMarks() {
    document.querySelectorAll(`[${ROW_ATTR}]`).forEach((row) => row.removeAttribute(ROW_ATTR));
  }

  function watchList() {
    const next = on ? findList() : null;
    if (next === list) {
      return;
    }
    listObserver?.disconnect();
    listObserver = null;
    list = next;
    if (!list) {
      return;
    }
    // a burst of changes is read once, a moment later
    listObserver = new MutationObserver(() => {
      listTimer ||= setTimeout(scanList, 60);
    });
    listObserver.observe(list, { childList: true, subtree: true, characterData: true });
    scanList();
  }

  /** Another channel: what was seen in the last one is not this chat's. */
  function checkChannel() {
    const [first = "", second = ""] = location.pathname.split("/").filter(Boolean);
    const next = `${location.hostname}/${first === "popout" || first === "moderator" ? second : first}`.toLowerCase();
    if (next !== channel) {
      channel = next;
      messages = [];
      records = new WeakMap();
      page = 0;
      openId = 0;
      drawn = "";
      if (ui?.panelOpen) {
        renderHits();
      }
    }
  }

  // ---------- where the icon goes ----------

  const isLabel = (element) =>
    element.tagName !== "BUTTON" && !element.querySelector("button, svg, img") && element.textContent.trim().length > 0 && element.textContent.trim().length <= 24;

  function looksLikeHeader(element) {
    if (!(element instanceof HTMLElement) || element.hasAttribute(HOST_ATTR) || element.querySelector(`${LIST}, #chat-input-wrapper`)) {
      return false;
    }
    if (!element.querySelector("button") || getComputedStyle(element).display !== "flex") {
      return false;
    }
    const hasTitle = [...element.children].some((child) => isLabel(child) || [...child.children].some(isLabel));
    const height = element.getBoundingClientRect().height;
    return hasTitle && height >= 20 && height <= 90;
  }

  function findHeader(anchor) {
    const toolbar = globalThis.KickModChatTools?.headerAbove(anchor);
    if (toolbar && shown(toolbar)) return toolbar;
    const scope = anchor.closest(CHATROOM) || anchor.parentElement?.parentElement?.parentElement || anchor;
    const known = [...scope.querySelectorAll(KNOWN_HEADER)].find(
      (row) => row.compareDocumentPosition(anchor) & Node.DOCUMENT_POSITION_FOLLOWING && looksLikeHeader(row) && shown(row)
    );
    if (known) {
      return known;
    }
    const start = anchor.closest(CHATROOM) || anchor;
    for (let node = start, depth = 0; node && node !== document.body && depth < 10; node = node.parentElement, depth += 1) {
      for (let sibling = node.previousElementSibling; sibling; sibling = sibling.previousElementSibling) {
        const row = looksLikeHeader(sibling) ? sibling : [...sibling.children].find(looksLikeHeader);
        if (row && shown(row)) {
          return row;
        }
      }
    }
    return null;
  }

  const ICON_BOX = "width:28px;height:28px;flex:0 0 28px;box-sizing:border-box;z-index:1;";

  /** Kick's collapse button: the bar's first button, in its left half. */
  function leftButton(row) {
    const middle = row.getBoundingClientRect().left + row.getBoundingClientRect().width / 2;
    for (const child of row.children) {
      if (child === ui.host || child.hasAttribute(QUICK_ATTR)) {
        continue;
      }
      const button = child.tagName === "BUTTON" ? child : child.querySelector("button");
      if (!button) {
        continue;
      }
      const box = button.getBoundingClientRect();
      return box.width && box.left + box.width / 2 < middle ? { child, box } : null;
    }
    return null;
  }

  /**
   * Just right of Kick's collapse button, 6px from it: laid over the bar, so the centred "Chat"
   * title and the icons on the right never move. With no collapse button (the dashboard's panels),
   * in the bar's flow before its right-hand buttons.
   */
  function place(row) {
    const host = ui.host;
    const left = leftButton(row);
    if (left && !row.querySelector(":scope > h2")) {
      if (host.parentElement !== row) {
        row.appendChild(host);
      }
      if (getComputedStyle(row).position === "static") {
        row.style.position = "relative";
      }
      const rowBox = row.getBoundingClientRect();
      const x = Math.round(left.box.right - rowBox.left + GAP);
      host.style.cssText = `position:absolute;top:50%;margin-top:-14px;left:${x}px;${ICON_BOX}`;
      return;
    }
    const quick = [...row.querySelectorAll(`[${QUICK_ATTR}]`)].find((element) => getComputedStyle(element).position !== "absolute");
    let before = quick || null;
    if (!before) {
      const items = [...row.children].filter((child) => child !== host && !child.hasAttribute(QUICK_ATTR) && (child.tagName === "BUTTON" || child.querySelector("button")));
      before = items.length ? items[items.length - 1] : null;
    }
    const parent = before ? before.parentElement : row;
    if (host.parentElement !== parent || (before && host.nextSibling !== before)) {
      parent.insertBefore(host, before);
    }
    host.style.cssText = `position:relative;margin-inline:auto ${GAP}px;align-self:center;${ICON_BOX}`;
  }

  // ---------- the icon and its panel ----------

  function iconButton(svg) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "icon";
    button.innerHTML = svg; // constant markup
    return button;
  }

  function build() {
    const host = document.createElement("span");
    host.setAttribute(HOST_ATTR, "");
    const root = host.attachShadow({ mode: "closed" });
    const style = document.createElement("style");
    style.textContent = STYLE;
    const trigger = document.createElement("button");
    trigger.type = "button";
    trigger.className = "trigger";
    trigger.setAttribute("aria-expanded", "false");
    trigger.innerHTML = ICON; // constant markup
    root.append(style, trigger);

    // the panel lives in a layer of its own on <body>, over the top of the chat
    const layer = document.createElement("span");
    layer.setAttribute(LAYER_ATTR, "");
    const layerRoot = layer.attachShadow({ mode: "closed" });
    const layerStyle = document.createElement("style");
    layerStyle.textContent = STYLE;
    const panel = document.createElement("div");
    panel.className = "panel";
    panel.setAttribute("role", "search");

    const top = document.createElement("div");
    top.className = "top";
    const heading = document.createElement("h2");
    const expand = iconButton(EXPAND_ICON);
    const shut = iconButton(CLOSE_ICON);
    top.append(heading, expand, shut);

    const fields = document.createElement("div");
    fields.className = "fields";
    const input = (max) => {
      const element = document.createElement("input");
      element.type = "text";
      element.maxLength = max;
      element.spellcheck = false;
      element.autocomplete = "off";
      return element;
    };
    const textInput = input(100);
    const userInput = input(40);
    const clear = document.createElement("button");
    clear.type = "button";
    clear.className = "x";
    clear.textContent = "×";
    const textField = document.createElement("div");
    textField.className = "field";
    textField.append(textInput);
    const userField = document.createElement("div");
    userField.className = "field";
    userField.append(userInput);
    fields.append(userField, textField, clear); // username first (start side), message text after it

    const chips = document.createElement("div");
    chips.className = "chips";
    chips.setAttribute("role", "group");
    const chipButtons = FILTERS.map((filter) => {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "chip";
      chip.dataset.filter = filter;
      chip.setAttribute("aria-pressed", String(filter === "all"));
      chip.addEventListener("click", () => {
        query.filter = filter;
        update();
      });
      return chip;
    });
    chips.append(...chipButtons);

    const count = document.createElement("div");
    count.className = "count";
    count.setAttribute("role", "status");
    const hits = document.createElement("div");
    hits.className = "hits";
    const pager = document.createElement("div");
    pager.className = "pager";
    pager.hidden = true;
    const prev = document.createElement("button");
    prev.type = "button";
    const pageLabel = document.createElement("span");
    const next = document.createElement("button");
    next.type = "button";
    pager.append(prev, pageLabel, next);
    panel.append(top, fields, chips, count, hits, pager);
    layerRoot.append(layerStyle, panel);

    trigger.addEventListener("click", (event) => {
      event.stopPropagation();
      toggle();
    });
    expand.addEventListener("click", () => {
      panel.classList.toggle("big");
      renderExpand();
      placePanel();
    });
    shut.addEventListener("click", () => {
      close();
      trigger.focus();
    });
    textInput.addEventListener("input", () => {
      query.text = textInput.value.trim().toLowerCase();
      update();
    });
    userInput.addEventListener("input", () => {
      query.user = userInput.value.trim().replace(/^@/, "").toLowerCase();
      update();
    });
    clear.addEventListener("click", () => {
      reset();
      textInput.focus();
    });
    prev.addEventListener("click", () => turn(-1));
    next.addEventListener("click", () => turn(1));
    layerRoot.addEventListener("keydown", (event) => {
      event.stopPropagation(); // Kick's own shortcuts should not see keys typed here
      if (event.key === "Escape") {
        event.preventDefault();
        reset();
        close();
        trigger.focus();
      }
    });
    root.addEventListener("keydown", (event) => event.stopPropagation());

    ui = { host, trigger, layer, panel, heading, expand, shut, textInput, userInput, clear, chipButtons, count, hits, pager, prev, next, pageLabel, panelOpen: false };
    renderText();
  }

  function renderExpand() {
    const big = ui.panel.classList.contains("big");
    ui.expand.innerHTML = big ? COLLAPSE_ICON : EXPAND_ICON; // constant markup
    ui.expand.title = tr(big ? "collapse" : "expand");
    ui.expand.setAttribute("aria-label", ui.expand.title);
    ui.expand.setAttribute("aria-pressed", String(big));
  }

  function renderText() {
    if (!ui) {
      return;
    }
    ui.trigger.title = tr("title");
    ui.trigger.setAttribute("aria-label", tr("title"));
    ui.panel.setAttribute("aria-label", tr("title"));
    ui.heading.textContent = tr("title");
    ui.shut.title = tr("close");
    ui.shut.setAttribute("aria-label", tr("close"));
    ui.textInput.placeholder = tr("text");
    ui.textInput.setAttribute("aria-label", tr("text"));
    ui.userInput.placeholder = tr("user");
    ui.userInput.setAttribute("aria-label", tr("user"));
    ui.clear.title = tr("clear");
    ui.clear.setAttribute("aria-label", tr("clear"));
    ui.chipButtons.forEach((chip) => {
      chip.textContent = tr(chip.dataset.filter);
    });
    ui.prev.textContent = `‹ ${tr("prev")}`;
    ui.next.textContent = `${tr("next")} ›`;
    ui.panel.dir = lang === "ar" ? "rtl" : "ltr";
    renderExpand();
    drawn = "";
    renderHits();
  }

  const clock = (at, seconds) =>
    new Date(at).toLocaleTimeString([], seconds ? { hour: "2-digit", minute: "2-digit", second: "2-digit" } : { hour: "2-digit", minute: "2-digit" });

  const found = () => messages.filter(matches).reverse(); // newest first

  function turn(step) {
    page += step;
    openId = 0;
    drawn = "";
    renderHits();
    ui.hits.scrollTop = 0;
  }

  /** The full message under its row: all its text, the time, the name, its badges, and a jump. */
  function detail(message) {
    const box = document.createElement("div");
    box.className = "detail";
    const full = document.createElement("p");
    full.className = "full";
    full.dir = "auto";
    full.textContent = message.text;
    const meta = document.createElement("div");
    meta.className = "meta";
    const time = document.createElement("time");
    time.textContent = clock(message.at, true);
    meta.append(time);
    BADGES.filter((badge) => message.flags[badge]).forEach((badge) => {
      const chip = document.createElement("span");
      chip.className = "badge";
      chip.textContent = tr(badge);
      meta.append(chip);
    });
    const jumpButton = document.createElement("button");
    jumpButton.type = "button";
    jumpButton.className = "jump";
    const there = Boolean(message.row.deref()?.isConnected);
    jumpButton.disabled = !there;
    jumpButton.textContent = there ? tr("jump") : tr("gone");
    jumpButton.addEventListener("click", () => jump(message, jumpButton));
    meta.append(jumpButton);
    box.append(full, meta);
    return box;
  }

  function renderHits() {
    if (!ui) {
      return;
    }
    if (!searching()) {
      if (drawn !== "idle") {
        drawn = "idle";
        ui.count.textContent = tr("idle");
        ui.hits.replaceChildren();
        ui.pager.hidden = true;
      }
      return;
    }
    const all = found();
    const pages = Math.max(1, Math.ceil(all.length / PAGE_SIZE));
    page = Math.min(Math.max(0, page), pages - 1);
    const shownHits = all.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE);
    // nothing new: leave the list (and where it is scrolled to) alone
    const state = `${all.length}|${page}|${openId}|${shownHits.map((message) => message.id).join(",")}`;
    if (state === drawn) {
      return;
    }
    drawn = state;
    ui.count.textContent = all.length ? tr("found", { n: all.length }) : tr("none");
    const scroll = ui.hits.scrollTop;
    ui.hits.replaceChildren(
      ...shownHits.map((message) => {
        const item = document.createElement("div");
        item.className = "item";
        const row = document.createElement("button");
        row.type = "button";
        row.className = "hit";
        row.dir = "auto";
        row.setAttribute("aria-expanded", String(message.id === openId));
        const time = document.createElement("time");
        time.textContent = clock(message.at, false);
        const name = document.createElement("b");
        name.textContent = message.sender;
        const preview = document.createElement("span");
        preview.className = "preview";
        preview.textContent = `: ${message.text}`;
        row.append(time, name, preview);
        row.addEventListener("click", () => {
          openId = openId === message.id ? 0 : message.id;
          renderHits();
        });
        item.append(row);
        if (!message.row.deref()?.isConnected) {
          item.dataset.gone = "";
        }
        if (message.id === openId) {
          item.classList.add("open");
          item.append(detail(message));
        }
        return item;
      })
    );
    ui.hits.scrollTop = scroll;
    ui.pager.hidden = pages <= 1;
    ui.prev.disabled = page === 0;
    ui.next.disabled = page >= pages - 1;
    ui.pageLabel.textContent = tr("page", { x: page + 1, y: pages });
  }

  /** Scroll Kick's chat to a match while it is still drawn, and flash it. */
  function jump(message, button) {
    const row = message.row.deref();
    if (!row?.isConnected) {
      button.disabled = true;
      button.textContent = tr("gone");
      return;
    }
    row.scrollIntoView({ block: "center", behavior: "smooth" });
    row.setAttribute(ROW_ATTR, "flash");
    setTimeout(() => {
      if (row.getAttribute(ROW_ATTR) === "flash") {
        row.removeAttribute(ROW_ATTR);
        scanList();
      }
    }, 1400);
  }

  function update() {
    ui.chipButtons.forEach((chip) => chip.setAttribute("aria-pressed", String(chip.dataset.filter === query.filter)));
    ui.trigger.classList.toggle("active", searching());
    page = 0;
    openId = 0;
    drawn = "";
    scanList();
    renderHits();
    ui.hits.scrollTop = 0;
    if (!searching()) {
      clearMarks();
    }
  }

  function reset() {
    query = { text: "", user: "", filter: "all" };
    if (ui) {
      ui.textInput.value = "";
      ui.userInput.value = "";
      update();
    }
  }

  /** Over the top of the chat list, as wide as the chat. */
  const placePanel = quietly(() => {
    if (!ui?.panelOpen) {
      return;
    }
    if (!ui.host.isConnected) {
      close();
      return;
    }
    const header = mounted?.row?.getBoundingClientRect();
    // the whole chat column: the panel is measured against it, not against the message list
    const column = (ui.host.closest(CHATROOM) || list?.parentElement || list || ui.host.parentElement).getBoundingClientRect();
    const big = ui.panel.classList.contains("big");
    const top = Math.max(header ? header.bottom : column.top, 0) + 6;
    // compact: a comfortable card at the column's left; expanded: nearly the full column
    const wanted = big ? column.width - 8 : Math.min(column.width - 8, COMPACT_WIDTH);
    const left = Math.max(8, Math.min(column.left + 4, innerWidth - MIN_WIDTH - 8));
    const width = Math.max(MIN_WIDTH, Math.min(wanted, innerWidth - left - 8));
    let height = "";
    if (big) {
      const room = innerHeight - top - 8;
      const tall = Math.min(BIG_MAX_HEIGHT, Math.max(BIG_MIN_HEIGHT, (column.bottom - column.top) * BIG_SHARE));
      height = `height:${Math.round(Math.min(tall, room))}px;`;
    }
    ui.panel.style.cssText = height;
    ui.layer.style.cssText = `position:fixed;top:${Math.round(top)}px;left:${Math.round(left)}px;width:${Math.round(width)}px;z-index:2147483000;`;
  });

  function open() {
    if (!ui || ui.panelOpen) {
      return;
    }
    ui.panelOpen = true;
    document.body.appendChild(ui.layer);
    placePanel();
    drawn = "";
    renderHits();
    requestAnimationFrame(() => ui?.panel.classList.add("open"));
    ui.trigger.classList.add("open");
    ui.trigger.setAttribute("aria-expanded", "true");
    clearInterval(placeTimer);
    placeTimer = setInterval(placePanel, 400);
    setTimeout(() => ui?.textInput.focus(), 30);
  }

  function close() {
    if (!ui?.panelOpen) {
      return;
    }
    ui.panelOpen = false;
    ui.panel.classList.remove("open");
    ui.layer.remove();
    ui.trigger.classList.remove("open");
    ui.trigger.setAttribute("aria-expanded", "false");
    clearInterval(placeTimer);
  }

  function toggle() {
    if (ui?.panelOpen) {
      close();
    } else {
      open();
    }
  }

  // ---------- keeping it in place ----------

  function unmount() {
    close();
    reset();
    clearMarks();
    ui?.host.remove();
    mounted = null;
  }

  /**
   * The icon's place, checked after DOM changes and route changes. While it still sits in the
   * shown header of the shown chat at the same address, nothing is read or written.
   */
  const mount = quietly(() => {
    scanTimer = 0;
    if (!alive()) {
      stopAll();
      return;
    }
    checkChannel();
    // cheap checks first: no layout is read while the icon still sits where it was put
    const still =
      on &&
      mounted &&
      mounted.href === location.href &&
      mounted.list === list &&
      list?.isConnected &&
      mounted.row.isConnected &&
      ui?.host.isConnected &&
      mounted.row.contains(ui.host);
    if (still) {
      return;
    }
    watchList();
    if (!on || !list || location.pathname === "/") {
      if (ui?.host.isConnected || mounted) {
        unmount();
      }
      return;
    }
    const row = findHeader(list);
    if (row && globalThis.KickModHydrated && !globalThis.KickModHydrated(row)) return;
    if (!row) {
      if (ui?.host.isConnected) {
        close();
        ui.host.remove();
      }
      mounted = null;
      return;
    }
    if (!ui) {
      build();
    }
    if (mounted?.row !== row) {
      close(); // a panel opened over the old chat has nothing to stand on
    }
    place(row);
    mounted = { row, list, href: location.href };
  });

  function mountSoon() {
    scanTimer ||= setTimeout(() => {
      if (typeof requestIdleCallback === "function") {
        requestIdleCallback(mount, { timeout: 500 });
      } else {
        mount();
      }
    }, SCAN_MS);
  }

  // ---------- Kick's in-app navigation ----------
  // Switching channels changes the address without a page load; Kick mounts a new chat and keeps
  // the old one hidden. A content script cannot see the page's own history.pushState calls, so a
  // change of address is noticed here: popstate, the Navigation API, and a light poll as backstop.
  function onRoute() {
    if (location.href === lastHref) {
      return;
    }
    lastHref = location.href;
    mounted = null; // the old header may still be in the page, hidden: look again
    close();
    routeTimers.forEach(clearTimeout);
    routeTimers = ROUTE_RESCANS_MS.map((ms) => setTimeout(mount, ms));
    mount();
  }

  let polls = 0;
  function poll() {
    onRoute();
    polls += 1;
    // Kick can also hide the chat the icon sits in without changing the address
    if (polls % 3 === 0 && on && list && (!mounted || !shown(mounted.row) || !shown(mounted.list))) {
      mounted = null;
      mountSoon();
    }
  }

  // the bar may change width (the chat resized): the icon stays next to the collapse button
  const onResize = () => {
    if (mounted && ui?.host.isConnected && ui.host.style.position === "absolute") {
      place(mounted.row);
    }
    placePanel();
  };

  function setPageStyle() {
    if (pageStyle?.isConnected) {
      return;
    }
    pageStyle = document.createElement("style");
    pageStyle.setAttribute(STYLE_ATTR, "");
    pageStyle.textContent = PAGE_STYLE;
    (document.head || document.documentElement).appendChild(pageStyle);
  }

  let pageObserver = null;
  function stopAll() {
    clearInterval(pollTimer);
    routeTimers.forEach(clearTimeout);
    pageObserver?.disconnect();
    listObserver?.disconnect();
    removeEventListener("popstate", onRoute);
    removeEventListener("resize", onResize);
    globalThis.navigation?.removeEventListener?.("currententrychange", onRoute);
    unmount();
  }

  function start() {
    setPageStyle();
    pageObserver = new MutationObserver(mountSoon);
    pageObserver.observe(document.documentElement, { childList: true, subtree: true });
    addEventListener("popstate", onRoute);
    addEventListener("resize", onResize, { passive: true });
    globalThis.navigation?.addEventListener?.("currententrychange", onRoute);
    pollTimer = setInterval(poll, POLL_MS);
    mount();
  }

  // a click outside the panel and the icon closes it; the search itself stays until cleared
  document.addEventListener(
    "pointerdown",
    (event) => {
      if (ui?.panelOpen && !event.composedPath().some((node) => node === ui.layer || node === ui.host)) {
        close();
      }
    },
    true
  );

  chrome.storage.local
    .get([ON_KEY, LANG_KEY])
    .then((stored) => {
      on = stored[ON_KEY] !== false;
      lang = resolveLang(stored[LANG_KEY] || navigator.language);
      start();
    })
    .catch(() => {});
  chrome.storage.onChanged.addListener(
    quietly((changes, area) => {
      if (area !== "local") {
        return;
      }
      if (changes[ON_KEY]) {
        on = changes[ON_KEY].newValue !== false;
        mounted = null;
        mount();
      }
      if (changes[LANG_KEY]) {
        lang = resolveLang(changes[LANG_KEY].newValue || navigator.language);
        renderText();
      }
    })
  );
})();
