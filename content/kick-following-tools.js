/*
 * Following tools, in Kick's left sidebar:
 *
 * - Sort: a ↑↓ button in the "Following" header opens a small menu: Kick's own order, viewers high
 *   to low, or low to high. Offline channels stay at the bottom in Kick's order.
 * - Pins: hovering a channel shows a pin on its avatar; pinned channels always come first, sorted
 *   among themselves the same way, and keep a small green pin. As many as you like.
 *
 * How: the sidebar section is a flex column, and the box around its channel links is
 * "display: contents", so the links are laid out by the section itself. Each link gets a CSS
 * `order`; nothing of Kick's is moved, removed or re-created, so its links and click handlers stay
 * as they are, and taking the orders off puts everything back. The viewer count is read from the
 * row (Kick puts the exact number in a title, "7731" for "7,7 тыс."; the text is read otherwise).
 *
 * Only the sidebar as Kick drew it and chrome.storage.local are used: no requests, no cookies.
 */
(() => {
  try {
    if (localStorage.getItem("kickmod:off") === "1") {
      return; // KickMod is switched off in the popup (see kick-runtime-gate.js)
    }
  } catch {
    /* no page storage (sandboxed frame): run as usual */
  }
  if (globalThis.__kickmodFollowingTools) {
    return;
  }
  globalThis.__kickmodFollowingTools = true;

  const SORT_ON_KEY = "kickmod:followSort";
  const PINS_ON_KEY = "kickmod:followPins";
  const MODE_KEY = "kickmod:followSortMode"; // "default" | "desc" | "asc"
  const PINNED_KEY = "kickmod:followPinned"; // [slug]
  const LANG_KEY = "kickmod:lang";
  const MODES = ["default", "desc", "asc"];
  const SECTION = 'section[class*="group/section"]';
  const ROW = 'a[class*="group/channel-link"], a[data-testid*="-channel-"]';
  const FOLLOWED = '[data-testid^="sidebar-follow"]';
  const OTHER_ROWS = /^sidebar-(recommended|similar)/;
  const SORT_ATTR = "data-kickmod-follow-sort";
  const MENU_ATTR = "data-kickmod-follow-menu";
  const PIN_ATTR = "data-kickmod-follow-pin";
  const ORDERED = "data-km-follow-order"; // rows this script gave an order
  const FIND_MS = 1000;
  const SETTLE_MS = 120;

  const TEXT = {
    en: { sort: "Sort channels", default: "Default", desc: "Viewers: High to Low", asc: "Viewers: Low to High", pin: "Pin to top", unpin: "Unpin" },
    ru: { sort: "Сортировка каналов", default: "По умолчанию", desc: "По убыванию зрителей", asc: "По возрастанию зрителей", pin: "Закрепить сверху", unpin: "Открепить" },
    tr: { sort: "Kanalları sırala", default: "Varsayılan", desc: "İzleyici: Çoktan aza", asc: "İzleyici: Azdan çoğa", pin: "En üste sabitle", unpin: "Sabitlemeyi kaldır" },
    zh: { sort: "频道排序", default: "默认", desc: "观看人数：从高到低", asc: "观看人数：从低到高", pin: "置顶", unpin: "取消置顶" },
    ja: { sort: "チャンネルの並べ替え", default: "デフォルト", desc: "視聴者数：多い順", asc: "視聴者数：少ない順", pin: "上に固定", unpin: "固定を解除" },
    es: { sort: "Ordenar canales", default: "Predeterminado", desc: "Espectadores: de más a menos", asc: "Espectadores: de menos a más", pin: "Fijar arriba", unpin: "Desfijar" },
    ar: { sort: "ترتيب القنوات", default: "الافتراضي", desc: "المشاهدون: من الأعلى إلى الأقل", asc: "المشاهدون: من الأقل إلى الأعلى", pin: "تثبيت في الأعلى", unpin: "إلغاء التثبيت" },
    pl: { sort: "Sortuj kanały", default: "Domyślnie", desc: "Widzowie: od najwięcej", asc: "Widzowie: od najmniej", pin: "Przypnij na górze", unpin: "Odepnij" }
  };

  const SORT_ICON =
    '<svg viewBox="0 0 16 16" width="16" height="16" fill="none" aria-hidden="true" focusable="false">' +
    '<path d="M5 13V3M5 3 2.5 5.5M5 3l2.5 2.5M11 3v10m0 0-2.5-2.5M11 13l2.5-2.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const PIN_ICON =
    '<svg viewBox="0 0 16 16" width="11" height="11" aria-hidden="true" focusable="false">' +
    '<path d="M10.2 1.6a.8.8 0 0 0-1.2.1L6.6 5.1l-2.9.6a.8.8 0 0 0-.4 1.3l2.2 2.2-3 3.9.4.4 3.9-3 2.2 2.2a.8.8 0 0 0 1.3-.4l.6-2.9 3.4-2.4a.8.8 0 0 0 .1-1.2z" fill="currentColor"/></svg>';
  const CHECK_ICON =
    '<svg viewBox="0 0 16 16" width="14" height="14" fill="none" aria-hidden="true" focusable="false">' +
    '<path d="m3.5 8.5 3 3 6-7" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  const SORT_STYLE = `
    :host { display: inline-flex; margin-inline-start: auto; }
    button {
      display: grid; place-items: center; width: 28px; height: 28px; padding: 0; margin: 0;
      border: 0; border-radius: 6px; background: transparent; color: #a9adb5; cursor: pointer;
      transition: background-color .15s ease, color .15s ease;
    }
    button:hover, button[aria-expanded="true"] { background: rgba(255,255,255,.08); color: #fff; }
    button.active { color: #53fc18; }
    button:focus-visible { outline: 2px solid #53fc18; outline-offset: 1px; }
  `;
  const MENU_STYLE = `
    :host { all: initial; }
    .menu {
      position: fixed; z-index: 2147483000; min-width: 220px; box-sizing: border-box; padding: 4px;
      border: 1px solid #2f3339; border-radius: 10px; background: #191b1f; color: #e8eaed;
      box-shadow: 0 12px 32px rgba(0,0,0,.5);
      font: 600 13px/18px Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    }
    .head { padding: 6px 10px 4px; color: #8b9199; font-size: 11px; font-weight: 700; letter-spacing: .04em; text-transform: uppercase; }
    .item {
      display: flex; align-items: center; gap: 8px; width: 100%; box-sizing: border-box; margin: 0;
      padding: 8px 10px; border: 0; border-radius: 6px; background: transparent; color: inherit;
      font: inherit; text-align: start; cursor: pointer;
    }
    .item:hover, .item:focus-visible { background: #24272c; outline: none; }
    .item span { flex: 1; }
    .item svg { flex: none; color: #53fc18; visibility: hidden; }
    .item[aria-checked="true"] { color: #fff; }
    .item[aria-checked="true"] svg { visibility: visible; }
  `;
  // the pin over a channel's avatar: hidden until the row is hovered, kept green when pinned
  const PAGE_STYLE = `
    [${PIN_ATTR}] {
      position: absolute; top: -4px; inset-inline-start: -4px; z-index: 2;
      display: grid; place-items: center; width: 18px; height: 18px; padding: 0; margin: 0;
      border: 1px solid #2f3339; border-radius: 9999px; background: #191b1f; color: #a9adb5;
      cursor: pointer; opacity: 0; transform: scale(.85);
      transition: opacity .12s ease, transform .12s ease, color .12s ease;
    }
    a:hover > div > [${PIN_ATTR}], [${PIN_ATTR}]:focus-visible { opacity: 1; transform: none; }
    [${PIN_ATTR}]:hover { color: #fff; border-color: #53fc18; }
    [${PIN_ATTR}][aria-pressed="true"] { opacity: 1; transform: none; color: #0b0e11; background: #53fc18; border-color: #53fc18; }
    [${PIN_ATTR}][aria-pressed="true"]:hover { background: #7dff4e; }
    [${PIN_ATTR}] svg { display: block; pointer-events: none; }
  `;

  let sortOn = true;
  let pinsOn = true;
  let mode = "default";
  let pinned = new Set();
  let lang = "en";
  let section = null;
  let observer = null;
  let sortUi = null; // { host, button }
  let menu = null; // { host, box }
  let settleTimer = 0;
  let pageStyle = null;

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

  // ---------- reading the sidebar ----------

  /** The "Following" section: Kick marks its rows "sidebar-follow…"; failing that, the first channel section that is not Recommended or Similar. */
  function findSection() {
    const marked = document.querySelector(FOLLOWED)?.closest(SECTION);
    if (marked) {
      return marked;
    }
    return (
      [...document.querySelectorAll(SECTION)].find((candidate) => {
        const rows = [...candidate.querySelectorAll(ROW)];
        return rows.length && rows.every((row) => !OTHER_ROWS.test(row.dataset.testid || ""));
      }) || null
    );
  }

  const rowsOf = (box) => [...box.querySelectorAll(ROW)].filter((row) => row.closest(SECTION) === box);
  const headerOf = (box) => [...box.children].find((child) => !child.querySelector(ROW) && child.textContent.trim()) || null;
  const slugOf = (row) => (row.getAttribute("href") || "").split(/[?#]/)[0].split("/").filter(Boolean)[0]?.toLowerCase() || "";

  /** "7731" in a title, or the text: "1,234", "1 234", "26.8K", "26,8 тыс.", "1.2M", "1,2 млн". Null: offline. */
  function viewersOf(row) {
    const titled = [...row.querySelectorAll("span[title]")].find((span) => /^\d+$/.test(span.title.trim()));
    if (titled) {
      return Number(titled.title.trim());
    }
    const holder = row.querySelector(".rounded-full + span, [class*='rounded-full'] + span");
    const text = (holder?.textContent || "").replace(/ | /g, " ").trim().toLowerCase();
    const found = /(\d+(?:[.,\s]\d+)*)\s*(k|к|тыс\.?|m|м|млн\.?|b|млрд\.?)?/.exec(text);
    if (!found) {
      return null;
    }
    const scale = { k: 1e3, "к": 1e3, "тыс": 1e3, m: 1e6, "м": 1e6, "млн": 1e6, b: 1e9, "млрд": 1e9 }[(found[2] || "").replace(/\.$/, "")] || 1;
    let number = found[1].replace(/\s/g, "");
    if (scale > 1) {
      number = number.replace(",", "."); // "26,8 тыс."
    } else {
      number = number.replace(/[.,]/g, ""); // "1,234" / "1.234"
    }
    const value = Number(number) * scale;
    return Number.isFinite(value) ? Math.round(value) : null;
  }

  // ---------- the order ----------

  /** Pinned first, then the rest; in each, live channels by viewers (or Kick's order), offline last. */
  const apply = quietly(() => {
    clearTimeout(settleTimer);
    settleTimer = 0;
    if (!section?.isConnected) {
      return;
    }
    const rows = rowsOf(section);
    observer?.disconnect(); // our own changes are not news
    rows.forEach((row) => drawPin(row));
    const sorting = sortOn && mode !== "default";
    const pinning = pinsOn && pinned.size > 0;
    if (!sorting && !pinning) {
      rows.forEach(clearOrder);
    } else {
      const entries = rows.map((row, index) => ({ row, index, pin: pinning && pinned.has(slugOf(row)), viewers: viewersOf(row) }));
      entries.sort((a, b) => {
        if (a.pin !== b.pin) {
          return a.pin ? -1 : 1;
        }
        if (sorting) {
          const aLive = a.viewers !== null;
          const bLive = b.viewers !== null;
          if (aLive !== bLive) {
            return aLive ? -1 : 1;
          }
          if (aLive && a.viewers !== b.viewers) {
            return mode === "desc" ? b.viewers - a.viewers : a.viewers - b.viewers;
          }
        }
        return a.index - b.index;
      });
      // the header keeps order 0, so the channels start at 1
      entries.forEach((entry, rank) => {
        const value = String(rank + 1);
        if (entry.row.style.order !== value) {
          entry.row.style.order = value;
        }
        entry.row.setAttribute(ORDERED, "");
      });
    }
    drawSort();
    watch();
  });

  function clearOrder(row) {
    if (row.hasAttribute(ORDERED)) {
      row.style.removeProperty("order");
      row.removeAttribute(ORDERED);
    }
  }

  const applySoon = () => {
    settleTimer ||= setTimeout(apply, SETTLE_MS);
  };

  /** Viewer counts change, "Show more" adds rows, Kick redraws: order again a moment later. */
  function watch() {
    if (!section?.isConnected) {
      return;
    }
    observer ||= new MutationObserver(applySoon);
    observer.observe(section, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["title", "href"] });
  }

  // ---------- pins ----------

  function drawPin(row) {
    const avatar = row.querySelector(":scope > div.relative, :scope > div");
    let pin = row.querySelector(`[${PIN_ATTR}]`);
    if (!pinsOn || !avatar) {
      pin?.remove();
      return;
    }
    const slug = slugOf(row);
    if (!slug) {
      return;
    }
    if (!pin) {
      pin = document.createElement("button");
      pin.type = "button";
      pin.setAttribute(PIN_ATTR, "");
      pin.innerHTML = PIN_ICON; // constant markup
      // a button inside Kick's link: it must not follow the link, nor reach Kick's handlers
      pin.addEventListener("click", onPinClick);
      ["pointerdown", "mousedown", "pointerup", "mouseup"].forEach((type) => pin.addEventListener(type, (event) => event.stopPropagation()));
    }
    if (pin.parentElement !== avatar) {
      avatar.appendChild(pin);
    }
    const on = pinned.has(slug);
    if (pin.getAttribute("aria-pressed") !== String(on) || pin.dataset.slug !== slug || pin.dataset.lang !== lang) {
      pin.dataset.slug = slug;
      pin.dataset.lang = lang;
      pin.setAttribute("aria-pressed", String(on));
      pin.title = tr(on ? "unpin" : "pin");
      pin.setAttribute("aria-label", `${pin.title}: ${slug}`);
    }
  }

  function onPinClick(event) {
    event.preventDefault();
    event.stopPropagation();
    const slug = event.currentTarget.dataset.slug;
    if (!slug) {
      return;
    }
    const next = new Set(pinned);
    if (next.has(slug)) {
      next.delete(slug);
    } else {
      next.add(slug);
    }
    pinned = next;
    chrome.storage.local.set({ [PINNED_KEY]: [...next] }).catch(() => {});
    apply();
  }

  // ---------- the sort button and its menu ----------

  function drawSort() {
    const header = section && headerOf(section);
    // the collapsed sidebar only shows avatars: no room for the button
    const show = sortOn && header && header.getBoundingClientRect().width >= 120;
    if (!show) {
      sortUi?.host.remove();
      closeMenu();
      return;
    }
    if (!sortUi) {
      const host = document.createElement("span");
      host.setAttribute(SORT_ATTR, "");
      const root = host.attachShadow({ mode: "closed" });
      const style = document.createElement("style");
      style.textContent = SORT_STYLE;
      const button = document.createElement("button");
      button.type = "button";
      button.setAttribute("aria-haspopup", "menu");
      button.setAttribute("aria-expanded", "false");
      button.innerHTML = SORT_ICON; // constant markup
      button.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        menu?.host.isConnected ? closeMenu() : openMenu();
      });
      root.append(style, button);
      sortUi = { host, button };
    }
    if (sortUi.host.parentElement !== header) {
      header.appendChild(sortUi.host);
    }
    sortUi.button.title = `${tr("sort")}: ${tr(mode)}`;
    sortUi.button.setAttribute("aria-label", sortUi.button.title);
    sortUi.button.classList.toggle("active", mode !== "default");
  }

  function openMenu() {
    if (!menu) {
      const host = document.createElement("span");
      host.setAttribute(MENU_ATTR, "");
      const root = host.attachShadow({ mode: "closed" });
      const style = document.createElement("style");
      style.textContent = MENU_STYLE;
      const box = document.createElement("div");
      box.className = "menu";
      box.setAttribute("role", "menu");
      box.addEventListener("keydown", (event) => {
        event.stopPropagation();
        const items = [...box.querySelectorAll(".item")];
        const index = items.indexOf(root.activeElement);
        if (event.key === "Escape") {
          closeMenu();
          sortUi?.button.focus();
        } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
          event.preventDefault();
          items[(index + (event.key === "ArrowDown" ? 1 : -1) + items.length) % items.length]?.focus();
        }
      });
      root.append(style, box);
      menu = { host, box, root };
    }
    const head = document.createElement("div");
    head.className = "head";
    head.textContent = tr("sort");
    menu.box.replaceChildren(
      head,
      ...MODES.map((value) => {
        const item = document.createElement("button");
        item.type = "button";
        item.className = "item";
        item.setAttribute("role", "menuitemradio");
        item.setAttribute("aria-checked", String(value === mode));
        const label = document.createElement("span");
        label.textContent = tr(value);
        item.innerHTML = CHECK_ICON; // constant markup
        item.prepend(label);
        item.addEventListener("click", () => {
          mode = value;
          chrome.storage.local.set({ [MODE_KEY]: value }).catch(() => {});
          closeMenu();
          apply();
        });
        return item;
      })
    );
    menu.box.dir = lang === "ar" ? "rtl" : "ltr";
    document.body.appendChild(menu.host);
    const anchor = sortUi.button.getBoundingClientRect();
    const width = Math.max(220, menu.box.offsetWidth);
    menu.box.style.left = `${Math.round(Math.max(8, Math.min(anchor.left, innerWidth - width - 8)))}px`;
    menu.box.style.top = `${Math.round(anchor.bottom + 6)}px`;
    sortUi.button.setAttribute("aria-expanded", "true");
    menu.box.querySelector('[aria-checked="true"]')?.focus({ preventScroll: true });
  }

  function closeMenu() {
    menu?.host.remove();
    sortUi?.button.setAttribute("aria-expanded", "false");
  }

  document.addEventListener(
    "pointerdown",
    (event) => {
      if (menu?.host.isConnected && !event.composedPath().some((node) => node === menu.host || node === sortUi?.host)) {
        closeMenu();
      }
    },
    true
  );
  addEventListener("resize", closeMenu, { passive: true });

  // ---------- keeping it applied ----------

  function setPageStyle() {
    if (pageStyle?.isConnected) {
      return;
    }
    pageStyle = document.createElement("style");
    pageStyle.setAttribute(PIN_ATTR + "-style", "");
    pageStyle.textContent = PAGE_STYLE;
    (document.head || document.documentElement).appendChild(pageStyle);
  }

  /** Everything of ours off the sidebar: Kick's own order back. */
  function clearAll() {
    observer?.disconnect();
    document.querySelectorAll(`[${ORDERED}]`).forEach(clearOrder);
    document.querySelectorAll(`[${PIN_ATTR}]`).forEach((pin) => pin.remove());
    sortUi?.host.remove();
    closeMenu();
  }

  const find = quietly(() => {
    if (!alive()) {
      clearInterval(findTimer);
      clearAll();
      return;
    }
    if (!sortOn && !pinsOn) {
      if (section) {
        clearAll();
        section = null;
      }
      return;
    }
    const next = findSection();
    if (next !== section) {
      observer?.disconnect();
      section = next;
    }
    if (section) {
      setPageStyle();
      apply();
    }
  });

  let findTimer = 0;
  const validMode = (value) => (MODES.includes(value) ? value : "default");
  const validPins = (value) => new Set(Array.isArray(value) ? value.filter((slug) => typeof slug === "string" && /^[a-z0-9._-]{1,40}$/.test(slug)) : []);

  chrome.storage.local
    .get([SORT_ON_KEY, PINS_ON_KEY, MODE_KEY, PINNED_KEY, LANG_KEY])
    .then((data) => {
      sortOn = data[SORT_ON_KEY] !== false;
      pinsOn = data[PINS_ON_KEY] !== false;
      mode = validMode(data[MODE_KEY]);
      pinned = validPins(data[PINNED_KEY]);
      lang = resolveLang(data[LANG_KEY] || navigator.language);
      findTimer = setInterval(find, FIND_MS);
      globalThis.navigation?.addEventListener?.("navigatesuccess", find);
      addEventListener("popstate", find);
      find();
    })
    .catch(() => {});
  chrome.storage.onChanged.addListener(
    quietly((changes, area) => {
      if (area !== "local") {
        return;
      }
      const keys = [SORT_ON_KEY, PINS_ON_KEY, MODE_KEY, PINNED_KEY, LANG_KEY];
      if (!keys.some((key) => changes[key])) {
        return;
      }
      if (changes[SORT_ON_KEY]) {
        sortOn = changes[SORT_ON_KEY].newValue !== false;
      }
      if (changes[PINS_ON_KEY]) {
        pinsOn = changes[PINS_ON_KEY].newValue !== false;
      }
      if (changes[MODE_KEY]) {
        mode = validMode(changes[MODE_KEY].newValue);
      }
      if (changes[PINNED_KEY]) {
        pinned = validPins(changes[PINNED_KEY].newValue); // pinned in another tab, or in the popup
      }
      if (changes[LANG_KEY]) {
        lang = resolveLang(changes[LANG_KEY].newValue || navigator.language);
      }
      clearAll();
      find();
    })
  );
})();
