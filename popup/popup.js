/*
 * KickMod popup: welcome, the master switch, language, and the way into the settings window.
 * "Open settings" shows the settings over the active Kick tab (content/kick-settings-modal.js);
 * on any other tab, or while KickMod is off, it opens pages/options.html in a tab of its own.
 */
const LANG_KEY = "kickmod:lang";
const ENABLED_KEY = "kickmod:enabled";
const OPTIONS_URL = chrome.runtime.getURL("pages/options.html");
const KICK_PAGE = /^https:\/\/kick\.com\//;

const TEXT = {
  en: {
    welcomeTitle: "Welcome to KickMod",
    welcomeText: "Moderation tools, live analytics and a better chat for Kick.",
    master: "KickMod",
    on: "On — running on Kick",
    off: "Off — nothing runs on Kick",
    reload: "Open Kick tabs reload to apply",
    language: "Language",
    open: "Open Settings",
    openHint: "Opens right on your Kick tab",
    openTab: "Opens in a new tab",
    review: "Leave a review"
  },
  ru: {
    welcomeTitle: "Добро пожаловать в KickMod",
    welcomeText: "Инструменты модерации, живая статистика и удобный чат для Kick.",
    master: "KickMod",
    on: "Включён — работает на Kick",
    off: "Выключен — на Kick ничего не работает",
    reload: "Открытые вкладки Kick перезагрузятся",
    language: "Язык",
    open: "Настройки",
    openHint: "Откроются прямо на вкладке Kick",
    openTab: "Откроются в новой вкладке",
    review: "Оставить отзыв"
  },
  tr: {
    welcomeTitle: "KickMod'a hoş geldiniz",
    welcomeText: "Kick için moderasyon araçları, canlı analiz ve daha iyi bir sohbet.",
    master: "KickMod",
    on: "Açık — Kick'te çalışıyor",
    off: "Kapalı — Kick'te hiçbir şey çalışmıyor",
    reload: "Açık Kick sekmeleri yeniden yüklenir",
    language: "Dil",
    open: "Ayarlar",
    openHint: "Doğrudan Kick sekmenizde açılır",
    openTab: "Yeni sekmede açılır",
    review: "Yorum bırak"
  },
  zh: {
    welcomeTitle: "欢迎使用 KickMod",
    welcomeText: "为 Kick 提供管理工具、实时统计和更好的聊天体验。",
    master: "KickMod",
    on: "已开启 — 正在 Kick 上运行",
    off: "已关闭 — 不在 Kick 上运行",
    reload: "已打开的 Kick 标签页将重新加载",
    language: "语言",
    open: "打开设置",
    openHint: "直接在 Kick 标签页中打开",
    openTab: "在新标签页中打开",
    review: "留下评价"
  },
  ja: {
    welcomeTitle: "KickMod へようこそ",
    welcomeText: "Kick のためのモデレーションツール、ライブ統計、快適なチャット。",
    master: "KickMod",
    on: "オン — Kick で動作中",
    off: "オフ — Kick では何も動作しません",
    reload: "開いている Kick タブが再読み込みされます",
    language: "言語",
    open: "設定を開く",
    openHint: "Kick のタブ上で開きます",
    openTab: "新しいタブで開きます",
    review: "レビューを書く"
  },
  es: {
    welcomeTitle: "Bienvenido a KickMod",
    welcomeText: "Herramientas de moderación, estadísticas en vivo y un chat mejor para Kick.",
    master: "KickMod",
    on: "Activado — funcionando en Kick",
    off: "Desactivado — nada se ejecuta en Kick",
    reload: "Las pestañas de Kick abiertas se recargan",
    language: "Idioma",
    open: "Abrir ajustes",
    openHint: "Se abre en tu pestaña de Kick",
    openTab: "Se abre en una pestaña nueva",
    review: "Dejar una reseña"
  },
  ar: {
    welcomeTitle: "مرحبًا بك في KickMod",
    welcomeText: "أدوات إشراف وإحصاءات مباشرة ودردشة أفضل على Kick.",
    master: "KickMod",
    on: "مُفعّل — يعمل على Kick",
    off: "متوقف — لا شيء يعمل على Kick",
    reload: "ستُعاد تحميل علامات تبويب Kick المفتوحة",
    language: "اللغة",
    open: "فتح الإعدادات",
    openHint: "تُفتح مباشرة في علامة تبويب Kick",
    openTab: "تُفتح في علامة تبويب جديدة",
    review: "اترك تقييمًا"
  },
  pl: {
    welcomeTitle: "Witaj w KickMod",
    welcomeText: "Narzędzia moderacji, statystyki na żywo i lepszy czat dla Kick.",
    master: "KickMod",
    on: "Włączony — działa na Kick",
    off: "Wyłączony — nic nie działa na Kick",
    reload: "Otwarte karty Kick zostaną przeładowane",
    language: "Język",
    open: "Otwórz ustawienia",
    openHint: "Otworzy się na karcie Kick",
    openTab: "Otworzy się w nowej karcie",
    review: "Zostaw opinię"
  }
};

const byId = (id) => document.getElementById(id);
let lang = "en";
let enabled = true;
let kickTab = null; // the active tab, when it is a Kick page
let changedHere = false; // the switch was flipped in this popup: say that tabs reload

const t = (key) => TEXT[lang]?.[key] || TEXT.en[key] || key;

/** The review page in the store this browser installs from: no extension id is written into the code. */
function storePageUrl() {
  const agent = navigator.userAgent;
  if (/OPR\//.test(agent)) {
    return "https://addons.opera.com/extensions/search/?query=KickMod";
  }
  if (/Firefox\//.test(agent)) {
    return "https://addons.mozilla.org/firefox/search/?q=KickMod";
  }
  if (/Edg\//.test(agent)) {
    return `https://microsoftedge.microsoft.com/addons/detail/${chrome.runtime.id}`;
  }
  return `https://chromewebstore.google.com/detail/${chrome.runtime.id}`;
}

function render() {
  const info = KickModLang.LANGUAGES.find((item) => item.code === lang);
  document.documentElement.lang = lang;
  document.documentElement.dir = info?.rtl ? "rtl" : "ltr";
  byId("welcomeTitle").textContent = t("welcomeTitle");
  byId("welcomeText").textContent = t("welcomeText");
  byId("versionChip").textContent = `v${chrome.runtime.getManifest().version}`;
  byId("masterLabel").textContent = t("master");
  byId("langLabel").textContent = t("language");
  byId("openSettingsLabel").textContent = t("open");
  byId("reviewLabel").textContent = t("review");
  byId("reviewLink").href = storePageUrl();
  renderLangPicker();
  renderState();
}

function renderState() {
  byId("masterToggle").checked = enabled;
  document.body.classList.toggle("is-off", !enabled);
  byId("masterState").textContent = changedHere ? `${t(enabled ? "on" : "off")} · ${t("reload")}` : t(enabled ? "on" : "off");
  byId("openNote").textContent = kickTab && enabled ? t("openHint") : t("openTab");
}

// ---------- language: a dropdown drawn in KickMod's style ----------
const picker = byId("langSelect");
const trigger = byId("langTrigger");
const menu = byId("langMenu");

menu.replaceChildren(
  ...KickModLang.LANGUAGES.map(({ code, name }) => {
    const option = document.createElement("li");
    option.className = "qa-lang-option";
    option.setAttribute("role", "option");
    option.dataset.lang = code;
    option.lang = code;
    option.tabIndex = -1;
    const short = document.createElement("span");
    short.className = "qa-lang-code";
    short.textContent = code.slice(0, 2).toUpperCase();
    const label = document.createElement("span");
    label.className = "qa-lang-name";
    label.textContent = name;
    const check = document.createElement("span");
    check.className = "qa-lang-check";
    check.setAttribute("aria-hidden", "true");
    option.append(short, label, check);
    return option;
  })
);
const options = [...menu.children];

function renderLangPicker() {
  const info = KickModLang.LANGUAGES.find((item) => item.code === lang) || KickModLang.LANGUAGES[0];
  byId("langCode").textContent = info.code.slice(0, 2).toUpperCase();
  byId("langCurrent").textContent = info.name;
  options.forEach((option) => {
    const selected = option.dataset.lang === info.code;
    option.classList.toggle("is-selected", selected);
    option.setAttribute("aria-selected", String(selected));
  });
}

function closeMenu({ focus = false } = {}) {
  if (!picker.classList.contains("is-open")) {
    return;
  }
  picker.classList.remove("is-open");
  trigger.setAttribute("aria-expanded", "false");
  document.removeEventListener("pointerdown", outside, true);
  if (focus) {
    trigger.focus();
  }
}

function outside(event) {
  if (!picker.contains(event.target)) {
    closeMenu();
  }
}

/** Open toward the side with more room inside the window; past that, the list scrolls. */
function placeMenu() {
  const GAP = 6 + 8; // from the button, and from the window edge
  const box = trigger.getBoundingClientRect();
  const below = document.documentElement.clientHeight - box.bottom - GAP;
  const above = box.top - GAP;
  picker.style.setProperty("--menu-max", "none");
  const wanted = menu.scrollHeight;
  const up = wanted > below && above > below;
  picker.classList.toggle("opens-up", up);
  const room = up ? above : below;
  picker.style.setProperty("--menu-max", wanted > room ? `${Math.max(80, Math.floor(room))}px` : "none");
}

function openMenu() {
  placeMenu();
  picker.classList.add("is-open");
  trigger.setAttribute("aria-expanded", "true");
  document.addEventListener("pointerdown", outside, true);
  (options.find((option) => option.classList.contains("is-selected")) || options[0]).focus();
}

async function chooseLang(code) {
  closeMenu({ focus: true });
  const next = KickModLang.resolve(code);
  if (next === lang) {
    return;
  }
  lang = next;
  render();
  await chrome.storage.local.set({ [LANG_KEY]: lang });
  // synchronous copy the statistics and settings pages read for their first frame
  localStorage.setItem(LANG_KEY, lang);
}

trigger.addEventListener("click", () => (picker.classList.contains("is-open") ? closeMenu() : openMenu()));
trigger.addEventListener("keydown", (event) => {
  if (event.key === "ArrowDown" || event.key === "ArrowUp") {
    event.preventDefault();
    openMenu();
  }
});
menu.addEventListener("click", (event) => {
  const option = event.target.closest(".qa-lang-option");
  if (option) {
    chooseLang(option.dataset.lang);
  }
});
// two columns: Left/Right move across, Up/Down move by a row
menu.addEventListener("keydown", (event) => {
  const index = options.indexOf(document.activeElement);
  const step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 2, ArrowUp: -2 }[event.key];
  if (step) {
    event.preventDefault();
    const rtl = document.documentElement.dir === "rtl" && Math.abs(step) === 1 ? -1 : 1;
    options[Math.min(options.length - 1, Math.max(0, index + step * rtl))].focus();
  } else if (event.key === "Home" || event.key === "End") {
    event.preventDefault();
    options[event.key === "Home" ? 0 : options.length - 1].focus();
  } else if ((event.key === "Enter" || event.key === " ") && index >= 0) {
    event.preventDefault();
    chooseLang(options[index].dataset.lang);
  } else if (event.key === "Escape") {
    event.preventDefault(); // closes the menu, not the popup
    closeMenu({ focus: true });
  } else if (event.key === "Tab") {
    closeMenu();
  }
});

// ---------- master switch ----------
byId("masterToggle").addEventListener("change", async (event) => {
  enabled = event.target.checked;
  changedHere = true;
  renderState();
  // content/kick-runtime-gate.js in every Kick tab sees this and reloads the tab
  await chrome.storage.local.set({ [ENABLED_KEY]: enabled });
});

// ---------- open settings ----------
async function openSettingsTab() {
  const tabs = await chrome.tabs.query({});
  const open = tabs.find((tab) => tab.url?.startsWith(OPTIONS_URL));
  if (open) {
    await chrome.tabs.update(open.id, { active: true });
    await chrome.windows.update(open.windowId, { focused: true });
  } else {
    await chrome.tabs.create({ url: OPTIONS_URL });
  }
}

byId("openSettings").addEventListener("click", async () => {
  const button = byId("openSettings");
  button.disabled = true;
  try {
    if (kickTab && enabled) {
      // shown over the Kick page; if that tab's scripts can't answer (still loading, or opened
      // before KickMod was installed), the settings open in a tab instead
      const answer = await chrome.tabs.sendMessage(kickTab.id, { type: "KICKMOD_OPEN_SETTINGS", panel: "home" }).catch(() => null);
      if (answer?.ok) {
        window.close();
        return;
      }
    }
    await openSettingsTab();
    window.close();
  } finally {
    button.disabled = false;
  }
});

// ---------- start ----------
async function init() {
  const [data, [active]] = await Promise.all([
    chrome.storage.local.get([LANG_KEY, ENABLED_KEY]),
    chrome.tabs.query({ active: true, currentWindow: true })
  ]);
  lang = KickModLang.resolve(data[LANG_KEY] || chrome.i18n.getUILanguage());
  enabled = data[ENABLED_KEY] !== false;
  kickTab = active?.url && KICK_PAGE.test(active.url) ? active : null;
  render();
}

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "local") {
    return;
  }
  if (changes[ENABLED_KEY]) {
    enabled = changes[ENABLED_KEY].newValue !== false;
    renderState();
  }
  if (changes[LANG_KEY]) {
    lang = KickModLang.resolve(changes[LANG_KEY].newValue || chrome.i18n.getUILanguage());
    render();
  }
});

init();
