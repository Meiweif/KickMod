/*
 * Quick Buttons: a small icon next to the chat's "Chat" title. Hovering it lists the presets saved
 * in the settings; clicking one sends its message into the chat, `count` times in a row. With none
 * saved yet, the list offers "Configure templates", which opens the settings at that list.
 *
 * Self-contained on purpose: its own strings, its own Shadow DOM (so neither Kick's CSS nor ours
 * leak across), and nothing shared with the other page scripts but the storage keys. No requests,
 * no cookies: the message is typed into Kick's own chat box and sent with Kick's own button.
 *
 * Kick's input is a Lexical editor, which undoes edits made to its nodes directly. So text goes in
 * the way a keyboard would put it there (focus, select, insertText), with a paste as the fallback.
 */
(() => {
  try {
    if (localStorage.getItem("kickmod:off") === "1") {
      return; // KickMod is switched off in the popup (see kick-runtime-gate.js)
    }
  } catch {
    /* no page storage (sandboxed frame): run as usual */
  }
  if (globalThis.__kickmodQuickMacros) {
    return;
  }
  globalThis.__kickmodQuickMacros = true;

  const SETTING_KEY = "kickmod:quickButtons";
  const PRESETS_KEY = "kickmod:quickPresets";
  const LANG_KEY = "kickmod:lang";
  const HOST_ATTR = "data-kickmod-quick";
  const LAYER_ATTR = "data-kickmod-quick-menu";
  const CHATROOM = "#channel-chatroom";
  const CHAT_PARTS = "#chatroom-messages, #chat-input-wrapper";
  const WRAPPER = "#chat-input-wrapper";
  const EDITOR = '[data-lexical-editor="true"][contenteditable="true"]';
  const SEND_BUTTON = "#send-message-button";
  const LIMITS = { presets: 30, title: 40, message: 500, count: 3 }; // at most 3 messages per click
  const CLOSE_DELAY_MS = 220; // the pointer may cross the gap between the icon and the list
  const REPEAT_GAP_MS = 486; // between two sends of one preset, counted from Kick emptying the box
  const COOLDOWN_MS = 486; // after a preset is done, before another click is taken
  const STREAK_RESET_MS = 30000; // a preset not sent for this long starts over without a marker
  const MAX_MARKS = 20; // after this many invisible marks the count starts over at one
  const MARK = "\u200B"; // zero-width space: invisible, and not trimmed away as whitespace is
  const CLEAR_TIMEOUT_MS = 2500; // how long a send may take before the box should be empty again
  const SCAN_MS = 300;
  const MENU_WIDTH = 232;

  const TEXT = {
    en: { title: "Quick Buttons", empty: "No presets configured", hint: "Add them in the KickMod popup.", noChat: "Chat input is not available", sending: "Sending…", configure: "Configure templates" },
    ru: { title: "Быстрые кнопки", empty: "Заготовки не настроены", hint: "Добавьте их в окне KickMod.", noChat: "Поле чата недоступно", sending: "Отправка…", configure: "Настроить заготовки" },
    tr: { title: "Hızlı Düğmeler", empty: "Hazır mesaj ayarlanmadı", hint: "KickMod penceresinden ekleyin.", noChat: "Sohbet alanı kullanılamıyor", sending: "Gönderiliyor…", configure: "Hazır mesajları ayarla" },
    zh: { title: "快捷按钮", empty: "尚未配置预设", hint: "请在 KickMod 弹窗中添加。", noChat: "聊天输入框不可用", sending: "正在发送…", configure: "设置模板" },
    ja: { title: "クイックボタン", empty: "プリセットが設定されていません", hint: "KickMod のポップアップで追加できます。", noChat: "チャット入力欄を利用できません", sending: "送信中…", configure: "テンプレートを設定" },
    es: { title: "Botones rápidos", empty: "No hay plantillas configuradas", hint: "Añádelas en la ventana de KickMod.", noChat: "El campo de chat no está disponible", sending: "Enviando…", configure: "Configurar plantillas" },
    ar: { title: "الأزرار السريعة", empty: "لم يتم إعداد أي قوالب", hint: "أضفها من نافذة KickMod.", noChat: "حقل الدردشة غير متاح", sending: "جارٍ الإرسال…", configure: "ضبط القوالب" },
    pl: { title: "Szybkie przyciski", empty: "Brak skonfigurowanych szablonów", hint: "Dodaj je w oknie KickMod.", noChat: "Pole czatu jest niedostępne", sending: "Wysyłanie…", configure: "Skonfiguruj szablony" }
  };

  const ICON =
    '<svg viewBox="0 0 20 20" width="18" height="18" fill="none" aria-hidden="true" focusable="false">' +
    '<path d="M11.2 2.2 4.6 11h4.6l-1 6.8 6.6-8.8h-4.6l1-6.8z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>';

  const STYLE = `
    :host { display: block; }
    * { box-sizing: border-box; }
    .wrap { position: relative; font: 500 13px/18px Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #e8eaed; }
    .trigger {
      display: grid; place-items: center; width: 28px; height: 28px; padding: 0; margin: 0;
      border: 0; border-radius: 6px; background: transparent; color: #a8aeb6; cursor: pointer;
      transition: background-color .15s ease, color .15s ease;
    }
    .trigger:hover, .wrap.open .trigger { background: rgba(255,255,255,.08); color: #fff; }
    .trigger:focus-visible { outline: 2px solid #53fc18; outline-offset: 1px; }
    .wrap.busy .trigger { color: #53fc18; animation: km-pulse 1s ease-in-out infinite; }
    @keyframes km-pulse { 50% { opacity: .45; } }
    .menu {
      position: relative;
      width: ${MENU_WIDTH}px; max-height: min(320px, 60vh); overflow-y: auto; padding: 6px;
      border: 1px solid #2f3339; border-radius: 10px; background: #191b1f;
      box-shadow: 0 12px 32px rgba(0,0,0,.5); scrollbar-width: thin; scrollbar-color: #3a3f46 transparent;
      opacity: 0; visibility: hidden; transform: translateY(-4px);
      transition: opacity .14s ease, transform .14s ease, visibility .14s;
      pointer-events: none;
    }
    /* keeps the hover alive across the gap above the list */
    .menu::before { content: ""; position: absolute; left: 0; right: 0; top: -10px; height: 10px; }
    .menu.open { opacity: 1; visibility: visible; transform: none; pointer-events: auto; }
    .menu { font: 500 13px/18px Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #e8eaed; }
    .head {
      padding: 4px 8px 6px; color: #8b9199; font-size: 11px; font-weight: 700;
      letter-spacing: .04em; text-transform: uppercase;
    }
    .item {
      display: flex; align-items: center; gap: 8px; width: 100%; padding: 7px 8px; margin: 0;
      border: 0; border-radius: 6px; background: transparent; color: #e8eaed;
      font: inherit; font-weight: 600; text-align: start; cursor: pointer;
    }
    .item:hover, .item:focus-visible { background: #24272c; color: #fff; outline: none; }
    .item[aria-disabled="true"] { opacity: .5; cursor: default; }
    .label { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .times {
      flex: none; padding: 1px 6px; border-radius: 9999px; background: rgba(83,252,24,.12);
      color: #53fc18; font-size: 11px; font-weight: 700; font-variant-numeric: tabular-nums;
    }
    .note { padding: 8px; color: #a8aeb6; }
    .note small { display: block; margin-top: 2px; color: #6f757d; font-size: 12px; }
    /* "Configure templates": opens KickMod's settings at the templates list */
    .item.cta {
      justify-content: center; margin-top: 4px; padding: 7px 10px;
      border: 1px solid rgba(255,255,255,.08); background: rgba(255,255,255,.03);
      color: #e8eaed; font-weight: 600;
      transition: background-color .14s ease, border-color .14s ease, color .14s ease;
    }
    .item.cta:hover, .item.cta:focus-visible { background: #24272c; border-color: rgba(255,255,255,.14); color: #fff; }
    .status { padding: 6px 8px 2px; color: #f87171; font-size: 12px; }
    .status:empty { display: none; }
  `;

  let enabled = true;
  let presets = [];
  let lang = "en";
  let ui = null; // { host, wrap, trigger, menu, list, status }
  let closeTimer = 0;
  let detachTimer = 0; // takes the closed list's layer off the page once it has faded out
  const FADE_MS = 160; // a little over the list's .14 s fade
  let scanTimer = 0;
  let observer = null;
  let mounted = null; // { row, title, anchor, href }: the header the icon sits in, and for which chat
  let busy = false;

  const alive = () => Boolean(globalThis.chrome?.runtime?.id);
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const t = (key) => (TEXT[lang] || TEXT.en)[key] || TEXT.en[key];
  const resolveLang = (code) => {
    if (globalThis.KickModLang?.resolve) {
      return globalThis.KickModLang.resolve(code);
    }
    const short = String(code || "").toLowerCase().slice(0, 2);
    return TEXT[short] ? short : "en";
  };

  /** Presets safe to show and send: shared rules from lib/features.js, or the same ones here. */
  function cleanPresets(value) {
    if (globalThis.KickModFeatures?.cleanPresets) {
      return globalThis.KickModFeatures.cleanPresets(value, false).map((preset) => ({
        ...preset,
        count: Math.min(LIMITS.count, preset.count)
      }));
    }
    if (!Array.isArray(value)) {
      return [];
    }
    return value
      .filter((item) => item && typeof item.title === "string" && typeof item.message === "string" && item.message.trim())
      .slice(0, LIMITS.presets)
      .map((item, index) => ({
        id: String(item.id || index),
        title: item.title.slice(0, LIMITS.title),
        message: item.message.slice(0, LIMITS.message),
        count: Number.isInteger(item.count) ? Math.min(LIMITS.count, Math.max(1, item.count)) : 1
      }));
  }

  // ---------- who may use it: the channel's owner and its moderators ----------
  // Quick Buttons is a tool for running a channel, not for posting into other people's chats. So
  // it only shows where the page itself says you run it, read from what Kick has already drawn:
  // the route (dashboard, Mod View), your name on the account avatar against the channel in the
  // address, a Mod View link to this channel, or the moderation controls Kick puts on chat rows
  // only for people who can moderate. No cookies, no tokens, no requests.
  const MOD_ACTIONS = '#chatroom-messages [style*="--chatroom-mod-actions-display"]';
  const NOT_CHANNELS = new Set([
    "browse", "following", "categories", "category", "search", "settings", "dashboard", "subscriptions",
    "transactions", "clips", "videos", "auth", "login", "signup", "wallet", "drops", "rewards-hub", "events", "about", "help",
    "terms-of-service", "privacy-policy", "community-guidelines"
  ]);
  const runs = new Set(); // channels where a role was seen this visit; Kick's markers come and go as chat scrolls
  // After an in-app switch Kick keeps the last channel's chat in the page, hidden, moderation
  // controls and all. Whatever was there at the switch belonged to the channel left behind, so it
  // never counts as a sign of a role on the new one.
  let stale = new WeakSet();
  let roleChannel = null; // the channel the last role check was for

  // channel addresses use "-" where usernames have "_"
  const slugOf = (name) => String(name || "").trim().toLowerCase().replace(/_/g, "-");
  const validSlug = (name) => /^[a-z0-9.-]{2,40}$/.test(name);

  const routeParts = () => location.pathname.split("/").filter(Boolean);

  /** Kick's dashboard (your stream, Mod View) and any Mod View address: only owners and moderators get there. */
  const onModRoute = () => location.hostname === "dashboard.kick.com" || routeParts().some((part) => part.toLowerCase() === "moderator");

  /** The channel in the address: kick.com/<channel>, its pop-out chat, or a Mod View address. */
  function currentChannel() {
    const [first = "", second] = routeParts();
    const name = first === "popout" || first === "moderator" ? second : NOT_CHANNELS.has(first.toLowerCase()) ? "" : first;
    const channel = slugOf(name);
    return validSlug(channel) ? channel : null;
  }

  /** Everything on the page now that could pass for a sign of a role: from here on it is the old channel's. */
  function markStale() {
    stale = new WeakSet();
    document.querySelectorAll(`${MOD_ACTIONS}, a[href*="/moderator/" i]`).forEach((element) => stale.add(element));
  }

  /** Moderation controls (or a Mod View link to this channel) drawn for this channel, on screen, since the switch. */
  function freshSign(selector) {
    return [...document.querySelectorAll(selector)].some((element) => !stale.has(element) && shown(element));
  }

  /** Whether the signed-in user owns or moderates the channel on screen. */
  function hasRole() {
    if (onModRoute()) {
      return true;
    }
    const channel = currentChannel();
    if (channel !== roleChannel) {
      // a new channel, however the address changed (in-app link, back button, sidebar): what the
      // page shows from before is not evidence for it
      if (roleChannel !== null) {
        markStale();
      }
      roleChannel = channel;
    }
    if (!channel) {
      return false;
    }
    if (runs.has(channel)) {
      return true;
    }
    const own = slugOf(globalThis.KickModChat?.name?.() || "");
    const owner = Boolean(own) && own === channel;
    const modView = freshSign(`a[href$="/moderator/${channel}" i], a[href*="/moderator/${channel}/" i], a[href*="/moderator/${channel}?" i]`);
    const modControls = freshSign(MOD_ACTIONS);
    if (owner || modView || modControls) {
      runs.add(channel);
      return true;
    }
    return false;
  }

  // ---------- where the icon goes ----------

  // Kick's "Thread" drawer re-uses the chat list, id and all: its list sits right under a titled panel
  const isThreadList = (list) =>
    Boolean(list.parentElement?.classList.contains("flex-1") && list.parentElement.parentElement?.querySelector(":scope > div > h2"));

  /** Short text with no controls in it: a title. */
  const isLabel = (element) =>
    !element.hasAttribute(HOST_ATTR) &&
    element.tagName !== "BUTTON" &&
    !element.querySelector("button, svg, img") &&
    element.textContent.trim().length > 0 &&
    element.textContent.trim().length <= 24;

  /**
   * The title of a header bar: one of its own children (the channel page's centred "Chat"), or,
   * on the dashboard, where a panel's bar holds a group of an icon and the "Chat" label, that label.
   */
  function titleOf(row) {
    const plain = [...row.children].find(isLabel);
    if (plain) {
      return plain;
    }
    for (const group of row.children) {
      if (group.hasAttribute(HOST_ATTR) || group.tagName === "BUTTON" || group.querySelector("button")) {
        continue;
      }
      const label = [...group.children].find(isLabel);
      if (label) {
        return label;
      }
    }
    return null;
  }

  /** Shown on the page: Kick keeps the last channel's chat mounted but hidden after an in-app switch. */
  const shown = (element) =>
    typeof element.checkVisibility === "function" ? element.checkVisibility() : element.getClientRects().length > 0;

  const KNOWN_HEADER = 'div[class*="min-h-[38px]"], div.shrink-0.items-center.justify-between';

  /** A slim bar of buttons and a title: what Kick's chat header looks like, whatever icons it holds. */
  function looksLikeHeader(element) {
    if (!(element instanceof HTMLElement) || element.hasAttribute(HOST_ATTR) || element.querySelector(CHAT_PARTS)) {
      return false;
    }
    if (!element.querySelector("button") || !titleOf(element) || getComputedStyle(element).display !== "flex") {
      return false;
    }
    const height = element.getBoundingClientRect().height;
    return height >= 20 && height <= 90;
  }

  /** The header bar above one chat: Kick's own classes first, then the nearest bar above it. */
  function headerAbove(anchor) {
    let scope = anchor.closest(CHATROOM);
    // Kick's live chat toolbar contains the heading between its two controls.
    const toolbar = scope?.querySelector("div:has(> h2):has(> button[data-icon-only])");
    if (toolbar && shown(toolbar) && looksLikeHeader(toolbar) &&
        (toolbar.compareDocumentPosition(anchor) & Node.DOCUMENT_POSITION_FOLLOWING)) {
      return toolbar;
    }
    if (!scope) {
      scope = anchor;
      for (let depth = 0; depth < 5 && scope.parentElement && scope.parentElement !== document.body; depth += 1) {
        scope = scope.parentElement;
      }
    }
    const known = [...scope.querySelectorAll(KNOWN_HEADER)].find(
      (row) => row.compareDocumentPosition(anchor) & Node.DOCUMENT_POSITION_FOLLOWING && looksLikeHeader(row)
    );
    if (known) {
      return known;
    }
    // no header inside the chat: the dashboard puts the panel's own bar above it. Start at the
    // chat's edge, so a pinned message or banner inside the chat is never taken for a header.
    const start = anchor.closest(CHATROOM) || anchor;
    for (let node = start, depth = 0; node && node !== document.body && depth < 10; node = node.parentElement, depth += 1) {
      for (let sibling = node.previousElementSibling; sibling; sibling = sibling.previousElementSibling) {
        const row = looksLikeHeader(sibling) ? sibling : [...sibling.children].find(looksLikeHeader);
        if (row) {
          return row;
        }
      }
    }
    return null;
  }

  /**
   * The chat's header bar and its title. Found from the chat upwards, not from any one icon: logged
   * in or out, channel page, Mod View or dashboard, Kick puts different buttons in it. The chat is
   * its message list, or its input box where there is no list of that name. Only one on screen
   * counts. Reads layout, so it only runs when the icon has no place yet.
   */
  function findHeader() {
    const lists = [...document.querySelectorAll("#chatroom-messages")].filter((list) => !isThreadList(list));
    const inputs = [...document.querySelectorAll(WRAPPER), ...document.querySelectorAll(EDITOR)];
    for (const anchor of [...lists, ...inputs]) {
      if (!shown(anchor)) {
        continue;
      }
      const row = headerAbove(anchor);
      if (row) {
        return { row, title: titleOf(row), anchor };
      }
    }
    return null;
  }

  // the icon's box never changes size, so Kick's panels opening in the chat never move around it
  const ICON_BOX = "width:28px;height:28px;flex:0 0 28px;box-sizing:border-box;z-index:1;";
  let hostCss = "";
  let titleWatch = null; // ResizeObserver on a centred title: its width sets the icon's offset

  function setHostCss(css) {
    if (css !== hostCss) {
      hostCss = css;
      ui.host.style.cssText = css;
    }
  }

  function setOffset(width) {
    ui.host.style.setProperty("--km-quick-offset", `${Math.ceil(width / 2) + 6}px`);
  }

  /** Right after the "Chat" title: beside it when the title is centred over the bar, else after it in the row. */
  function place(header) {
    const { host } = ui;
    const { row, title } = header;
    titleWatch?.disconnect();
    titleWatch = null;
    hostCss = host.style.cssText; // whatever is there now (a fresh host has none)
    if (title && getComputedStyle(title).position === "absolute") {
      if (host.parentElement !== row) {
        row.appendChild(host);
      }
      // inside the header's own stacking: Kick's dialogs, backdrops and menus cover and dim it
      setHostCss(`position:absolute;top:50%;margin-top:-14px;left:calc(50% + var(--km-quick-offset, 24px));${ICON_BOX}`);
      setOffset(title.offsetWidth);
      if (typeof ResizeObserver === "function") {
        // the title's width changes with Kick's language; read without forcing a layout
        titleWatch = new ResizeObserver((entries) => {
          const box = entries[0]?.borderBoxSize?.[0];
          setOffset(box ? box.inlineSize : entries[0].contentRect.width);
        });
        titleWatch.observe(title);
      }
      return;
    }
    // a title in the flow: right after it, in whatever holds it (the bar, or the dashboard's
    // icon-and-label group); no title: just before the bar's right-hand button
    const container = title ? title.parentElement : row;
    const buttons = [...row.children].filter((child) => child !== host && (child.tagName === "BUTTON" || child.querySelector?.("button, svg")));
    const before = title ? title.nextSibling : buttons.length > 1 ? buttons[buttons.length - 1] : null;
    if (host.parentElement !== container || (before && host.nextSibling !== before && host !== before)) {
      container.insertBefore(host, before);
    }
    setHostCss(`position:relative;margin-inline:6px;align-self:center;${ICON_BOX}`);
  }

  /** What the icon sits in: the bar, or the group around a nested title. */
  const containerOf = (header) =>
    header.title && header.title.parentElement !== header.row && header.title.parentElement ? header.title.parentElement : header.row;

  // ---------- the icon and its list ----------

  function build() {
    const host = document.createElement("span");
    host.setAttribute(HOST_ATTR, "");
    const root = host.attachShadow({ mode: "closed" });
    const style = document.createElement("style");
    style.textContent = STYLE;
    const wrap = document.createElement("div");
    wrap.className = "wrap";
    const trigger = document.createElement("button");
    trigger.type = "button";
    trigger.className = "trigger";
    trigger.setAttribute("aria-haspopup", "menu");
    trigger.setAttribute("aria-expanded", "false");
    trigger.innerHTML = ICON; // constant markup
    const menu = document.createElement("div");
    menu.className = "menu";
    menu.setAttribute("role", "menu");
    const head = document.createElement("div");
    head.className = "head";
    const list = document.createElement("div");
    const status = document.createElement("div");
    status.className = "status";
    status.setAttribute("role", "status");
    menu.append(head, list, status);
    wrap.append(trigger);
    root.append(style, wrap);

    // the list lives in a layer of its own on <body>: Kick stacks pinned messages and widgets
    // over the chat header, and they would cover a list placed inside it
    const layer = document.createElement("span");
    layer.setAttribute(LAYER_ATTR, "");
    const layerRoot = layer.attachShadow({ mode: "closed" });
    const layerStyle = document.createElement("style");
    layerStyle.textContent = STYLE;
    layerRoot.append(layerStyle, menu);

    wrap.addEventListener("mouseenter", () => open());
    wrap.addEventListener("mouseleave", () => closeSoon());
    menu.addEventListener("mouseenter", () => clearTimeout(closeTimer));
    menu.addEventListener("mouseleave", () => closeSoon());
    // hover opens it; a click (touch, keyboard) opens it too, and never closes what hover opened
    trigger.addEventListener("click", (event) => {
      event.stopPropagation();
      open();
    });
    trigger.addEventListener("keydown", (event) => {
      if (event.key === "ArrowDown") {
        event.preventDefault();
        open();
        items()[0]?.focus();
      }
    });
    menu.addEventListener("keydown", onMenuKey);
    // Kick's own shortcuts should not see keys pressed inside the list
    root.addEventListener("keydown", (event) => event.stopPropagation());
    layerRoot.addEventListener("keydown", (event) => event.stopPropagation());

    ui = { host, root, layer, layerRoot, wrap, trigger, menu, head, list, status };
    renderText();
  }

  const items = () => [...(ui?.list.querySelectorAll(".item") || [])];

  function onMenuKey(event) {
    const all = items();
    const index = all.indexOf(ui.layerRoot.activeElement);
    if (event.key === "Escape") {
      event.preventDefault();
      close();
      ui.trigger.focus();
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      all[(index + step + all.length) % all.length]?.focus();
    }
  }

  function renderText() {
    ui.trigger.title = t("title");
    ui.trigger.setAttribute("aria-label", t("title"));
    ui.menu.setAttribute("aria-label", t("title"));
    ui.head.textContent = t("title");
    renderList();
  }

  function renderList() {
    if (!ui) {
      return;
    }
    if (!presets.length) {
      const note = document.createElement("div");
      note.className = "note";
      note.textContent = t("empty");
      const hint = document.createElement("small");
      hint.textContent = t("hint");
      note.append(hint);
      const configure = document.createElement("button");
      configure.type = "button";
      configure.className = "item cta"; // an item, so ArrowDown from the icon reaches it
      configure.setAttribute("role", "menuitem");
      configure.textContent = t("configure");
      configure.addEventListener("click", openTemplates);
      ui.list.replaceChildren(note, configure);
      return;
    }
    ui.list.replaceChildren(
      ...presets.map((preset) => {
        const item = document.createElement("button");
        item.type = "button";
        item.className = "item";
        item.setAttribute("role", "menuitem");
        item.setAttribute("aria-disabled", String(busy));
        item.title = preset.message;
        const label = document.createElement("span");
        label.className = "label";
        label.dir = "auto";
        label.textContent = preset.title.trim() || preset.message;
        item.append(label);
        if (preset.count > 1) {
          const times = document.createElement("span");
          times.className = "times";
          times.textContent = `×${preset.count}`;
          item.append(times);
        }
        item.addEventListener("click", (event) => {
          event.stopPropagation();
          pick(preset);
        });
        return item;
      })
    );
  }

  /**
   * KickMod's settings at the templates list (Moderation → Quick Replies, list open). On kick.com
   * the settings window opens over the page (kick-settings-modal.js, same isolated world); where it
   * does not run (dashboard.kick.com) the background opens the settings in a tab.
   */
  function openTemplates(event) {
    event.preventDefault();
    event.stopPropagation();
    close();
    try {
      if (globalThis.KickModSettings) {
        globalThis.KickModSettings.open("quick-templates");
      } else {
        chrome.runtime.sendMessage({ type: "KICKMOD_OPEN_OPTIONS", target: "quick-templates" }).catch(() => {});
      }
    } catch {
      /* the extension was reloaded: this old page can no longer reach it */
    }
  }

  /** Under the icon, kept inside the chat column. */
  function alignMenu() {
    const own = ui.host.getBoundingClientRect();
    const panel = ui.host.closest(CHATROOM) || mounted?.row.parentElement || ui.host.parentElement;
    const box = panel?.getBoundingClientRect() || own;
    const room = box.width ? box : { left: 0, right: innerWidth, width: innerWidth };
    const width = Math.min(MENU_WIDTH, Math.max(160, room.width - 16));
    const centred = own.left + own.width / 2 - width / 2;
    const left = Math.max(room.left + 8, Math.min(centred, room.right - 8 - width));
    ui.menu.style.width = `${width}px`;
    ui.layer.style.cssText = `position:fixed;top:${Math.round(own.bottom + 8)}px;left:${Math.round(left)}px;z-index:2147483000;pointer-events:none;`;
  }

  function open() {
    clearTimeout(closeTimer);
    if (!ui || ui.wrap.classList.contains("open")) {
      return;
    }
    if (!hasRole()) {
      unmount(); // the channel changed under the icon before a scan caught it
      return;
    }
    ui.status.textContent = "";
    clearTimeout(detachTimer);
    watchOverlays();
    if (!ui.layer.isConnected) {
      document.body.appendChild(ui.layer);
    }
    alignMenu();
    ui.wrap.classList.add("open");
    ui.menu.classList.add("open");
    ui.trigger.setAttribute("aria-expanded", "true");
  }

  function close() {
    clearTimeout(closeTimer);
    if (!ui) {
      return;
    }
    ui.wrap.classList.remove("open");
    ui.menu.classList.remove("open");
    ui.trigger.setAttribute("aria-expanded", "false");
    unwatchOverlays();
    // nothing of ours stays over the chat while the list is closed
    clearTimeout(detachTimer);
    detachTimer = setTimeout(() => {
      if (ui && !ui.menu.classList.contains("open")) {
        ui.layer.remove();
      }
    }, FADE_MS);
  }

  function closeSoon() {
    clearTimeout(closeTimer);
    closeTimer = setTimeout(close, CLOSE_DELAY_MS);
  }

  function setBusy(next) {
    busy = next;
    if (ui) {
      ui.wrap.classList.toggle("busy", next);
      ui.trigger.title = next ? t("sending") : t("title");
      items().forEach((item) => item.setAttribute("aria-disabled", String(next)));
    }
  }

  // ---------- Kick's chat box ----------

  /** The input box of the chat the icon sits on: the nearest one up from the header that is on screen
   *  (Mod View can hold several chats, and Kick keeps the last channel's chat around, hidden). */
  function findEditor() {
    const usable = (editor) => editor.isConnected && shown(editor);
    for (let node = ui?.host.parentElement, depth = 0; node && depth < 12; node = node.parentElement, depth += 1) {
      const editor = [...node.querySelectorAll(EDITOR)].find(usable);
      if (editor) {
        return editor;
      }
    }
    return [...document.querySelectorAll(`${WRAPPER} ${EDITOR}`), ...document.querySelectorAll(EDITOR)].find(usable) || null;
  }

  const editorText = (editor) => editor.textContent.replace(/[\u200B\uFEFF]/g, "").trim();

  function selectAll(editor) {
    const range = document.createRange();
    range.selectNodeContents(editor);
    const selection = getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
  }

  // ---------- keeping the preset out of sight ----------
  // While a preset is on its way, the box's own text (and emotes) are painted transparent, so the
  // message is never seen there: only Kick's sent message shows up in the chat. Done with an
  // attribute and one rule of ours, so Lexical and React, which own the box, are not touched.
  //
  // Focusing the box lights Kick's input frame up (Tailwind focus-within: ring, border, darker
  // background). So the frame is frozen in the look it had before the send ("calm"), and Kick's
  // "Send a message" placeholder, which React drops while the box holds text, is drawn by us in
  // its place, from a copy taken while it was still there.
  const MASK_ATTR = "data-kickmod-quick-mask";
  const CALM_ATTR = "data-kickmod-quick-calm";
  const PLACEHOLDER_ATTR = "data-kickmod-quick-ph";
  const MASK_STYLE_ID = "kickmod-quick-mask-style";
  const MASK_SAFETY_MS = 15000; // the mask never outlives a stuck send
  const masked = new Map(); // element -> { attr, props: [custom properties we set] }
  let maskTimer = 0;

  const MASK_CSS =
    `[${MASK_ATTR}], [${MASK_ATTR}] * { color: transparent !important; -webkit-text-fill-color: transparent !important; ` +
    `caret-color: transparent !important; text-shadow: none !important; text-decoration-color: transparent !important; }` +
    `[${MASK_ATTR}] img, [${MASK_ATTR}] svg, [${MASK_ATTR}] picture, [${MASK_ATTR}] video { opacity: 0 !important; }` +
    `[${MASK_ATTR}] ::selection, [${MASK_ATTR}]::selection { background: transparent !important; }` +
    `[${MASK_ATTR}], [${MASK_ATTR}]:focus, [${MASK_ATTR}]:focus-visible { outline: none !important; box-shadow: none !important; }` +
    // the input frame keeps the look it had before the send: no ring, no white border, no darker fill
    `[${CALM_ATTR}], [${CALM_ATTR}]:focus-within, [${CALM_ATTR}]:hover, [${CALM_ATTR}]:focus-within:hover { ` +
    `border-color: var(--km-quick-border) !important; background-color: var(--km-quick-bg) !important; ` +
    `box-shadow: var(--km-quick-shadow) !important; outline: none !important; transition: none !important; ` +
    `--tw-ring-color: transparent !important; --tw-ring-offset-width: 0px !important; --tw-ring-shadow: 0 0 #0000 !important; ` +
    `--tw-ring-offset-shadow: 0 0 #0000 !important; }` +
    // Kick's own placeholder (and anything else beside the box) is hidden; ours stands where it stood
    `[${PLACEHOLDER_ATTR}] > :not([data-lexical-editor]) { visibility: hidden !important; }` +
    `[${PLACEHOLDER_ATTR}]::after { content: attr(${PLACEHOLDER_ATTR}); position: absolute; pointer-events: none; ` +
    `user-select: none; left: var(--km-quick-ph-left); top: var(--km-quick-ph-top); padding-left: var(--km-quick-ph-pad); ` +
    `max-width: calc(100% - var(--km-quick-ph-left)); overflow: hidden; white-space: nowrap; text-overflow: ellipsis; ` +
    `font: var(--km-quick-ph-font); letter-spacing: var(--km-quick-ph-spacing); color: var(--km-quick-ph-color); }`;

  function ensureMaskStyle() {
    if (!document.getElementById(MASK_STYLE_ID)) {
      const style = document.createElement("style");
      style.id = MASK_STYLE_ID;
      style.textContent = MASK_CSS;
      (document.head || document.documentElement).appendChild(style);
    }
  }

  /** Mark an element, with custom properties for our rules. Only the first mark counts: later ones
   *  would copy the focused look this very send gave it. */
  function mark(element, attr, value, props) {
    if (!element || masked.has(element)) {
      return;
    }
    Object.entries(props).forEach(([name, prop]) => element.style.setProperty(name, prop));
    element.setAttribute(attr, value);
    masked.set(element, { attr, props: Object.keys(props) });
  }

  /** Kick's "Send a message" next to the box, if it is showing right now. */
  function placeholderOf(editor) {
    const box = editor.parentElement;
    return [...(box?.children || [])].find(
      (child) => child !== editor && !child.hasAttribute("data-km-typing") && child.textContent.trim() && getComputedStyle(child).position === "absolute"
    ) || null;
  }

  function mask(editor) {
    ensureMaskStyle();
    // the frame first, while it still looks the way the user left it
    const frame = editor.closest(WRAPPER);
    if (frame) {
      const look = getComputedStyle(frame);
      mark(frame, CALM_ATTR, "", {
        "--km-quick-border": look.borderTopColor,
        "--km-quick-bg": look.backgroundColor,
        "--km-quick-shadow": look.boxShadow
      });
    }
    const box = editor.parentElement;
    const placeholder = placeholderOf(editor);
    if (box && placeholder && getComputedStyle(box).position !== "static") {
      const look = getComputedStyle(placeholder);
      const at = placeholder.getBoundingClientRect();
      const origin = box.getBoundingClientRect();
      mark(box, PLACEHOLDER_ATTR, placeholder.textContent.trim(), {
        "--km-quick-ph-left": `${Math.round(at.left - origin.left)}px`,
        "--km-quick-ph-top": `${Math.round(at.top - origin.top)}px`,
        "--km-quick-ph-pad": look.paddingLeft,
        "--km-quick-ph-font": look.font,
        "--km-quick-ph-spacing": look.letterSpacing,
        "--km-quick-ph-color": look.color
      });
    } else if (box) {
      // the user had a draft, so the box looked filled: keep Kick's placeholder from blinking in
      // between two sends (the draft itself is masked, and comes back at the end)
      mark(box, PLACEHOLDER_ATTR, "", {});
    }
    mark(editor, MASK_ATTR, "", {});
    clearTimeout(maskTimer);
    maskTimer = setTimeout(unmask, MASK_SAFETY_MS);
  }

  function unmask() {
    clearTimeout(maskTimer);
    masked.forEach(({ attr, props }, element) => {
      element.removeAttribute(attr);
      props.forEach((name) => element.style.removeProperty(name));
    });
    masked.clear();
    // our rules only exist during a send: between sends the page has none of ours at all
    document.getElementById(MASK_STYLE_ID)?.remove();
  }

  // ---------- focus: where it was before the click is where it goes back ----------

  const isOurs = (element) => Boolean(ui) && (element === ui.host || element === ui.layer);
  let lastFocus = null; // the last element focused on the page outside our icon and list

  function trackFocus() {
    const now = document.activeElement;
    lastFocus = now && now !== document.body && !isOurs(now) ? now : null;
    document.addEventListener(
      "focusin",
      (event) => {
        if (!isOurs(event.target)) {
          lastFocus = event.target;
        }
      },
      true
    );
    document.addEventListener(
      "focusout",
      (event) => {
        // focus went nowhere (a click on empty page): nothing to give it back to
        if (!event.relatedTarget && event.target === lastFocus) {
          lastFocus = null;
        }
      },
      true
    );
  }

  /** After the send: back in the chat box only if the user was typing there, else where they were. */
  function restoreFocus(before) {
    const box = findEditor();
    const wasInChat = Boolean(before?.isConnected && before.closest?.(WRAPPER));
    if (wasInChat) {
      (box || before).focus({ preventScroll: true });
      return;
    }
    if (box && (document.activeElement === box || box.contains(document.activeElement))) {
      box.blur();
    }
    getSelection()?.removeAllRanges();
    if (before?.isConnected && before !== document.body && typeof before.focus === "function") {
      before.focus({ preventScroll: true });
    }
  }

  // ---------- typing into Kick's chat and sending ----------

  const nextTask = () => new Promise((resolve) => setTimeout(resolve, 0));
  const microtasks = async () => {
    await Promise.resolve();
    await Promise.resolve();
  };

  /** The send button of this box's own chat (Mod View can hold several, each with its own). */
  function sendButton(editor) {
    for (let node = editor.parentElement, depth = 0; node && depth < 8; node = node.parentElement, depth += 1) {
      const button = node.querySelector(SEND_BUTTON);
      if (button) {
        return button;
      }
    }
    return null; // no button near the box: Enter does it
  }

  const usable = (button) => Boolean(button) && !button.disabled && button.getAttribute("aria-disabled") !== "true";

  /** Replace whatever is in the box with `text`, the way typing or pasting would. Masked first. */
  async function fill(editor, text) {
    mask(editor);
    editor.focus({ preventScroll: true });
    selectAll(editor);
    await nextTask(); // Lexical takes the selection over from "selectionchange", which comes as a task
    document.execCommand("insertText", false, text);
    await microtasks(); // Lexical commits its update in a microtask
    if (editorText(editor)) {
      return true;
    }
    // fallback: a paste, which Lexical also reads
    selectAll(editor);
    const data = new DataTransfer();
    data.setData("text/plain", text);
    editor.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }));
    await microtasks();
    if (!editorText(editor)) {
      await nextTask();
    }
    return Boolean(editorText(editor));
  }

  /** Enter on the box, as the keyboard gives it: Lexical reads `key` on keydown and turns it into
   *  its own KEY_ENTER_COMMAND, carrying the event (which Kick's slash-command plugin needs). */
  function pressEnter(editor) {
    const init = { key: "Enter", code: "Enter", keyCode: 13, which: 13, charCode: 0, bubbles: true, cancelable: true, composed: true, view: window };
    editor.dispatchEvent(new KeyboardEvent("keydown", init));
    editor.dispatchEvent(new KeyboardEvent("keyup", init));
  }

  /** Kick's send button, or Enter on the box when there is no button to press. */
  function submit(editor) {
    const button = sendButton(editor);
    if (usable(button)) {
      button.click();
      return;
    }
    pressEnter(editor);
  }

  // ---------- slash commands (/ban, /unban, /slow on, …) ----------
  // Kick's send button only dispatches KEY_ENTER_COMMAND without an event, and for a line that
  // starts with "/" nothing happens then: Kick runs a command only from its command plugin, which
  // acts on a real Enter while its command list is open and the command is valid. That list opens
  // from a React effect a moment after the text is in. And while the cursor is still inside a
  // username argument, Kick shows its @-mention list instead, where Enter would complete the name
  // to whoever matches first in chat ("bob" could become "bobby"). So a command goes in with one
  // trailing space, the form Kick's own completion leaves: the name is then finished, the command
  // list is the one open, and Kick parses the arguments trimmed. Then Enter, once the list is up.
  const isCommand = (text) => /^\/\S/.test(text);
  const COMMAND_TRIES = 4;

  async function submitCommand(editor) {
    for (let tries = 0; tries < COMMAND_TRIES; tries += 1) {
      await wait(tries ? 120 : 60); // React mounts Kick's command list and runs its effects
      if (!editor.isConnected || !editorText(editor)) {
        return true;
      }
      pressEnter(editor);
      if (await cleared(editor, 350)) {
        return true; // Kick empties the box as soon as it has run the command
      }
    }
    return cleared(editor, 200);
  }

  /** Kick empties the box once a message is on its way. */
  async function cleared(editor, timeout) {
    const until = Date.now() + timeout;
    while (Date.now() < until) {
      if (!editor.isConnected || !editorText(editor)) {
        return true;
      }
      await wait(16);
    }
    return !editor.isConnected || !editorText(editor);
  }

  async function sendOnce(text) {
    const editor = findEditor();
    const command = isCommand(text);
    if (!editor || !(await fill(editor, command ? `${text.trim()} ` : text))) {
      return false;
    }
    if (command) {
      return submitCommand(editor);
    }
    // Kick's button wakes up once React has seen the text: usually at once, at worst a few tasks later
    for (let tries = 0; tries < 5 && sendButton(editor) && !usable(sendButton(editor)); tries += 1) {
      await nextTask();
    }
    submit(editor);
    if (await cleared(editor, 400)) {
      return true;
    }
    // React had not caught up with the text when the button was pressed: once more
    if (editorText(editor)) {
      submit(editor);
    }
    return cleared(editor, CLEAR_TIMEOUT_MS);
  }

  // ---------- the same preset again ----------
  // Kick turns away a message that repeats the one before it. So from the second time in a row a
  // preset goes out (its own repeats, or clicked again), it ends in two spaces and then one or more
  // zero-width spaces: one more each time. The plain spaces come first, so a link at the end of
  // the preset is never touched by the invisible character, stays whole and clickable, and is
  // clearly set apart from it when the message is selected or copied.
  const GAP = "  "; // two regular spaces between the preset's last word (or link) and the marks
  let streak = { id: null, at: 0, sent: 0 }; // the preset last sent, when, and how often in a row

  function textFor(preset, base) {
    const same = streak.id === preset.id && Date.now() - streak.at < STREAK_RESET_MS;
    const before = same ? streak.sent : 0;
    const marks = before ? ((before - 1) % MAX_MARKS) + 1 : 0;
    const tail = marks ? `${GAP}${MARK.repeat(marks)}` : "";
    return base.slice(0, LIMITS.message - tail.length) + tail;
  }

  function sentOnce(preset) {
    const same = streak.id === preset.id && Date.now() - streak.at < STREAK_RESET_MS;
    streak = { id: preset.id, at: Date.now(), sent: same ? streak.sent + 1 : 1 };
  }

  async function pick(preset) {
    if (busy) {
      return;
    }
    if (!hasRole()) {
      unmount();
      return;
    }
    const editor = findEditor();
    if (!editor) {
      ui.status.textContent = t("noChat");
      return;
    }
    const text = preset.message.replace(/[\r\n]+/g, " ").trim().slice(0, LIMITS.message);
    if (!text) {
      return;
    }
    const before = lastFocus; // given back once the send is over
    const channel = currentChannel(); // a switch mid-way stops the rest of the preset
    const allowed = () => onModRoute() || (currentChannel() === channel && hasRole());
    close();
    setBusy(true);
    const draft = editorText(editor); // what the user had typed is put back afterwards
    mask(editor); // from here on the box shows nothing until the draft (or nothing) is back
    let sentAll = true;
    try {
      const times = Math.min(LIMITS.count, Math.max(1, preset.count));
      for (let index = 0; index < times; index += 1) {
        if (!alive() || !enabled || !allowed() || !(await sendOnce(textFor(preset, text)))) {
          sentAll = false;
          break;
        }
        sentOnce(preset);
        if (index < times - 1) {
          await wait(REPEAT_GAP_MS);
        }
      }
      // only into an empty box: a message Kick did not take stays where the user can see it
      const box = findEditor();
      if (draft && sentAll && box && !editorText(box)) {
        await fill(box, draft);
      }
    } catch {
      // the page changed under us; nothing to undo
    } finally {
      restoreFocus(before); // first, so the frame does not light up as the mask comes off
      unmask(); // the draft, or a message Kick refused, is visible again
      // a short rest before the next click is taken: rapid clicks stay under Kick's rate limit
      await wait(COOLDOWN_MS);
      setBusy(false);
    }
  }

  // ---------- keeping the icon there ----------

  function unmount() {
    close();
    titleWatch?.disconnect();
    titleWatch = null;
    ui?.host.remove();
    ui?.layer.remove();
    mounted = null;
  }

  /**
   * The icon's place, checked after DOM changes. While it still sits in the header it was put in
   * (same page address, same row, same title, its chat still there) nothing is read or written:
   * no layout, no style. Only when that no longer holds is the header looked for again.
   */
  function scan() {
    scanTimer = 0;
    if (!alive()) {
      observer?.disconnect();
      clearInterval(pollTimer);
      unmount();
      return;
    }
    if (!enabled) {
      unmount();
      return;
    }
    // not this user's channel to run (or not signed in): no icon at all, and none left behind
    if (!hasRole()) {
      if (ui?.host.isConnected || ui?.layer.isConnected) {
        unmount();
      }
      mounted = null;
      return;
    }
    const still =
      mounted &&
      mounted.href === location.href &&
      mounted.row.isConnected &&
      mounted.anchor.isConnected &&
      ui?.host.parentElement === containerOf(mounted) &&
      (!mounted.title || mounted.title.isConnected);
    if (still) {
      return;
    }
    const header = findHeader();
    if (!header) {
      // no chat on screen (yet): nothing of ours is left in a hidden or old one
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
    if (mounted?.row !== header.row) {
      close(); // a list opened for another header has nothing to stand under
    }
    place(header);
    mounted = { ...header, href: location.href };
  }

  /** After DOM changes, at most every SCAN_MS, and when the page has a moment to spare. */
  function scanSoon() {
    if (!scanTimer) {
      scanTimer = setTimeout(() => {
        if (typeof requestIdleCallback === "function") {
          requestIdleCallback(scan, { timeout: 500 });
        } else {
          scan();
        }
      }, SCAN_MS);
    }
  }

  // ---------- Kick's in-app navigation ----------
  // Switching channels changes the address without a page load. Kick then mounts a new chat and
  // keeps the old one, hidden. A content script cannot see the page's own history.pushState calls
  // (they run in the page's world), so a change of address is noticed here instead: popstate,
  // the Navigation API where the browser has it, and a light check of the address as a backstop.
  const ROUTE_RESCANS_MS = [150, 600, 1500, 3000]; // the new chat comes in over a moment
  const POLL_MS = 1000;
  const VISIBILITY_EVERY = 3; // polls between checks that the icon's header is still on screen
  let lastHref = location.href;
  let pollTimer = 0;
  let polls = 0;
  let routeTimers = [];

  function onRoute() {
    if (location.href === lastHref) {
      return;
    }
    lastHref = location.href;
    mounted = null; // the old header may still be in the page, hidden: look again
    close();
    // the icon goes at once; scan() puts it back only if the new channel shows a role of its own
    if (!hasRole()) {
      unmount();
    }
    routeTimers.forEach(clearTimeout);
    routeTimers = ROUTE_RESCANS_MS.map((ms) => setTimeout(scan, ms));
    scan();
  }

  function poll() {
    onRoute();
    polls += 1;
    // Kick can also hide the chat the icon sits in without changing the address
    if (polls % VISIBILITY_EVERY === 0 && mounted && !shown(mounted.row)) {
      mounted = null;
      scanSoon();
    }
  }

  // ---------- Kick's dialogs and menus ----------
  // While our list is open, a Kick dialog or menu that opens (banner, profile, KICKs, rewards…)
  // closes it. Watched only while it is open; ones already open then do not count.
  const OVERLAYS =
    '[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"], [role="menu"][data-state="open"], dialog[open]';
  let overlayWatch = null;
  let overlaysBefore = new Set();

  function watchOverlays() {
    overlaysBefore = new Set(document.querySelectorAll(OVERLAYS));
    overlayWatch?.disconnect();
    overlayWatch = new MutationObserver(() => {
      const fresh = [...document.querySelectorAll(OVERLAYS)].some((element) => !overlaysBefore.has(element) && !isOurs(element));
      if (fresh) {
        close();
      }
    });
    overlayWatch.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["data-state", "open"] });
  }

  function unwatchOverlays() {
    overlayWatch?.disconnect();
    overlayWatch = null;
    overlaysBefore = new Set();
  }

  function start() {
    trackFocus();
    observer = new MutationObserver(scanSoon);
    observer.observe(document.documentElement, { childList: true, subtree: true });
    document.addEventListener(
      "pointerdown",
      (event) => {
        const path = event.composedPath();
        if (ui && !path.includes(ui.host) && !path.includes(ui.layer)) {
          close();
        }
      },
      true
    );
    // the list is fixed to the screen: follow the icon while the page or the chat moves
    const follow = () => ui?.menu.classList.contains("open") && (ui.host.isConnected ? alignMenu() : close());
    addEventListener("scroll", follow, { capture: true, passive: true });
    addEventListener("resize", follow, { passive: true });
    addEventListener("popstate", onRoute);
    globalThis.navigation?.addEventListener?.("currententrychange", onRoute);
    pollTimer = setInterval(poll, POLL_MS);
    scan();
  }

  // ---------- shared with the bulk ban / unban tool (kick-bulk-mod.js, same isolated world) ----------
  // The same role check, the same chat header and the same way into Kick's chat box, so the two
  // tools never disagree about who may use them or where the chat is.
  globalThis.KickModChatTools = {
    hasRole,
    onModRoute,
    currentChannel,
    findHeader,
    headerAbove,
    shown,
    /** Text in the chat box (a draft of the user's), "" when empty, null when there is no box. */
    draft() {
      const editor = findEditor();
      return editor ? editorText(editor) : null;
    },
    /** Kick's chat box (the Lexical editor) the tools type into, or null. */
    editor() {
      return findEditor();
    },
    /**
     * Send one line through Kick's own chat box, as typing it would. "sent", "nochat", "draft" or "failed".
     * `focus`: where focus is given back afterwards, when the caller moved it before calling (Kick's
     * reply focuses the box); left out, where it was when the call came.
     */
    async send(line, { focus } = {}) {
      const editor = findEditor();
      if (!editor) {
        return "nochat";
      }
      if (editorText(editor)) {
        return "draft"; // never overwrite what the user is typing
      }
      const before = focus === undefined ? lastFocus : focus;
      let result = "failed";
      try {
        result = (await sendOnce(line)) ? "sent" : "failed";
      } catch {
        /* the page changed under us */
      }
      // a line Kick did not take is ours, not a draft of the user's: take it out again
      const box = findEditor();
      if (result !== "sent" && box && editorText(box) === line.trim()) {
        box.focus({ preventScroll: true });
        selectAll(box);
        await nextTask();
        document.execCommand("delete");
      }
      restoreFocus(before);
      unmask();
      return result;
    }
  };

  chrome.storage.local
    .get([SETTING_KEY, PRESETS_KEY, LANG_KEY])
    .then((data) => {
      enabled = data[SETTING_KEY] !== false;
      presets = cleanPresets(data[PRESETS_KEY]);
      lang = resolveLang(data[LANG_KEY] || navigator.language);
      start();
    })
    .catch(() => {});

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local" || !alive()) {
      return;
    }
    if (changes[SETTING_KEY]) {
      enabled = changes[SETTING_KEY].newValue !== false;
      scan(); // off: the icon goes at once
    }
    if (changes[PRESETS_KEY]) {
      presets = cleanPresets(changes[PRESETS_KEY].newValue);
      renderList();
    }
    if (changes[LANG_KEY]) {
      lang = resolveLang(changes[LANG_KEY].newValue || navigator.language);
      if (ui) {
        renderText();
      }
    }
  });
})();
