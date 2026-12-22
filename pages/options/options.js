const LANG_KEY = "kickmod:lang";

const I18N = {
  ru: {
    activeTitle: "Активные стримеры",
    activeEmpty: "Нет открытых вкладок статистики",
    recentTitle: "Недавние каналы",
    headerToggle: "Кнопка KickMod в шапке Kick",
    updatesTitle: "Список изменений",
    newFeatures: "Новые функции",
    rate: "Оставить отзыв",
    counts: "Баны: {b}, Тайм-ауты: {m}",
    online: "Онлайн: {k}",
    offline: "Оффлайн",
    language: "Язык",
    connected: "Сбор данных активен",
    disconnected: "Нет связи",
    counterToggle: "Счётчик банов на странице канала",
    hideLabel: "Скрытие элементов Kick",
    hideButton: "Настроить",
    altPause: "Пауза чата при зажатии Alt",
    hide_sidebar: "Боковая панель",
    hide_chatWidgets: "Виджеты над чатом",
    hide_chatInput: "Поле ввода чата",
    hide_similarChannels: "Похожие каналы",
    hide_recommended: "Рекомендуемые каналы",
    hide_prediction: "Прогнозы / Predict",
    hide_kicksBanner: "Плашка отправленных KICKs",
    hide_gifterBoard: "Топ дарителей подписок",
    hide_quickEmotes: "Панель быстрых эмодзи",
    timeoutLabel: "Время быстрого тайм-аута",
    timeoutHint: "1 – 10080 мин (до 7 дней)",
    timeoutUnit: "мин",
    banReasonLabel: "Причина бана по умолчанию",
    banReasonPlaceholder: "Не указана",
    hide_actions: "Кнопки канала",
    hide_chatIcons: "Иконки поля ввода чата",
    hide_notices: "Уведомления режима чата",
    hide_pinned: "Закреплённое сообщение",
    hide_modIcons: "Иконки модерации в чате",
    hide_followersOnly: "Только фолловеры",
    hide_slowMode: "Медленный режим активирован",
    hide_connecting: "Строка «Connecting to chatroom...» (Подключение к чату)",
    hide_pinnedBanner: "Панель закреплённого сообщения",
    hide_pinIcon: "Значок «Закрепить»",
    hide_deleteIcon: "Значок «Удалить»",
    hide_follow: "Follow",
    hide_giftSubs: "Gift Subs",
    hide_subscribe: "Subscribe",
    hide_channelPoints: "Channel Points",
    hide_kicks: "KICKs",
    hide_drops: "Drops & Rewards",
    subtitle: "Аналитика чата и модерации",
    fullName: "KickMod — Аналитика чата и модерации",
    channelLabel: "Никнейм стримера",
    open: "Открыть статистику",
    invalid: "Введите корректный никнейм",
    notFound: "Канал не найден",
    opening: "Открываем…",
    offlineConfirm:
      "Вы уверены, что хотите открыть этого стримера? Он сейчас не находится в эфире"
  },
  en: {
    activeTitle: "Active Streamers",
    activeEmpty: "No statistics tabs are open",
    recentTitle: "Recent Channels",
    headerToggle: "KickMod button in Kick header",
    updatesTitle: "Changelog",
    newFeatures: "New features",
    rate: "Leave a review",
    counts: "Bans: {b}, Timeouts: {m}",
    online: "Online: {k}",
    offline: "Offline",
    language: "Language",
    connected: "Collecting data",
    disconnected: "Disconnected",
    counterToggle: "Ban counter on channel page",
    hideLabel: "Hide Kick UI elements",
    hideButton: "Configure",
    altPause: "Hold Alt to pause chat",
    hide_sidebar: "Sidebar",
    hide_chatWidgets: "Chat widgets",
    hide_chatInput: "Chat input",
    hide_similarChannels: "Similar Channels",
    hide_recommended: "Recommended",
    hide_prediction: "Prediction / Predict",
    hide_kicksBanner: "Sent KICKs banner",
    hide_gifterBoard: "Gifted subs leaderboard",
    hide_quickEmotes: "Quick emotes bar",
    timeoutLabel: "Quick timeout duration",
    timeoutHint: "1 – 10080 min (7 days max)",
    timeoutUnit: "min",
    banReasonLabel: "Default ban reason",
    banReasonPlaceholder: "Optional reason...",
    hide_actions: "Channel buttons",
    hide_chatIcons: "Chat input icons",
    hide_notices: "Chat mode notices",
    hide_pinned: "Pinned message",
    hide_modIcons: "Moderator message icons",
    hide_followersOnly: "Followers only",
    hide_slowMode: "Slow Mode Activated",
    hide_connecting: "\"Connecting to chatroom...\" status message",
    hide_pinnedBanner: "Pinned message banner",
    hide_pinIcon: "Pin message icon",
    hide_deleteIcon: "Delete message icon",
    hide_follow: "Follow",
    hide_giftSubs: "Gift Subs",
    hide_subscribe: "Subscribe",
    hide_channelPoints: "Channel Points",
    hide_kicks: "KICKs",
    hide_drops: "Drops & Rewards",
    subtitle: "Chat & Mod Analytics",
    fullName: "KickMod — Chat & Mod Analytics",
    channelLabel: "Streamer username",
    open: "Open statistics",
    invalid: "Enter a valid username",
    notFound: "Channel not found",
    opening: "Opening…",
    offlineConfirm:
      "Are you sure you want to open this streamer? They are not live right now"
  },
  tr: {
    activeTitle: "Aktif Yayıncılar",
    activeEmpty: "Açık istatistik sekmesi yok",
    recentTitle: "Son Kanallar",
    headerToggle: "Kick üst çubuğunda KickMod düğmesi",
    updatesTitle: "Değişiklik Günlüğü",
    newFeatures: "Yeni özellikler",
    rate: "Yorum bırak",
    counts: "Yasaklamalar: {b}, Zaman Aşımları: {m}",
    online: "Çevrimiçi: {k}",
    offline: "Çevrimdışı",
    language: "Dil",
    connected: "Veri toplanıyor",
    disconnected: "Bağlantı yok",
    counterToggle: "Kanal sayfasında yasaklama sayacı",
    hideLabel: "Kick öğelerini gizle",
    hideButton: "Seç",
    altPause: "Sohbeti duraklatmak için Alt tuşuna basılı tutun",
    hide_sidebar: "Kenar Çubuğu",
    hide_chatWidgets: "Sohbet Araçları",
    hide_chatInput: "Sohbet giriş alanı",
    hide_similarChannels: "Benzer Kanallar",
    hide_recommended: "Önerilenler",
    hide_prediction: "Tahmin / Predict",
    hide_kicksBanner: "Gönderilen KICKs şeridi",
    hide_gifterBoard: "Abonelik hediye edenler listesi",
    hide_quickEmotes: "Hızlı emoji çubuğu",
    timeoutLabel: "Hızlı zaman aşımı süresi",
    timeoutHint: "1 – 10080 dk (en fazla 7 gün)",
    timeoutUnit: "dk",
    banReasonLabel: "Varsayılan yasaklama nedeni",
    banReasonPlaceholder: "İsteğe bağlı neden...",
    hide_actions: "Kanal düğmeleri",
    hide_chatIcons: "Sohbet giriş simgeleri",
    hide_notices: "Sohbet modu bildirimleri",
    hide_pinned: "Sabitlenmiş mesaj",
    hide_modIcons: "Sohbetteki moderasyon simgeleri",
    hide_followersOnly: "Yalnızca takipçiler",
    hide_slowMode: "Yavaş mod etkin",
    hide_connecting: "\"Connecting to chatroom...\" durum mesajı",
    hide_pinnedBanner: "Sabitlenmiş mesaj çubuğu",
    hide_pinIcon: "Mesaj sabitleme simgesi",
    hide_deleteIcon: "Mesaj silme simgesi",
    hide_follow: "Follow",
    hide_giftSubs: "Gift Subs",
    hide_subscribe: "Subscribe",
    hide_channelPoints: "Channel Points",
    hide_kicks: "KICKs",
    hide_drops: "Drops & Rewards",
    subtitle: "Sohbet ve Moderasyon Analitiği",
    fullName: "KickMod — Sohbet ve Moderasyon Analitiği",
    channelLabel: "Yayıncı kullanıcı adı",
    open: "İstatistikleri aç",
    invalid: "Geçerli bir kullanıcı adı girin",
    notFound: "Kanal bulunamadı",
    opening: "Açılıyor…",
    offlineConfirm:
      "Bu yayıncıyı açmak istediğinize emin misiniz? Şu anda yayında değil"
  }
};

Object.entries(KICKMOD_POPUP_TEXT).forEach(([code, strings]) => {
  I18N[code] = { ...I18N[code], ...strings };
});

document.getElementById("langMenu").replaceChildren(
  ...KickModLang.LANGUAGES.map(({ code, name }) => {
    const option = document.createElement("button");
    option.type = "button";
    option.className = "lang-btn";
    option.setAttribute("role", "option");
    option.dataset.lang = code;
    option.lang = code;
    option.textContent = name;
    return option;
  })
);

const ui = {
  title: document.getElementById("popupTitle"),
  channelLabel: document.getElementById("channelLabel"),
  channelInput: document.getElementById("channelInput"),
  openBtn: document.getElementById("openBtn"),
  openLabel: document.getElementById("openLabel"),
  errorText: document.getElementById("errorText"),
  langBtns: document.querySelectorAll(".lang-btn")
};

let lang = "en";

function t(key, vars = {}) {
  let text = I18N[lang]?.[key] || I18N.en[key] || key;
  Object.entries(vars).forEach(([name, value]) => {
    text = text.replace(`{${name}}`, String(value));
  });
  return text;
}

function isValidChannel(value) {
  const name = String(value || "").trim().replace(/^@+/, "");
  return name.length >= 2 && name.length <= 32 && /^[\w.-]+$/.test(name);
}

function applyLang() {
  document.documentElement.lang = lang;
  document.documentElement.dir = KickModLang.LANGUAGES.find((item) => item.code === lang)?.rtl ? "rtl" : "ltr";
  document.title = t("fullName");
  document.getElementById("langTrigger").setAttribute("aria-label", t("language"));
  document.getElementById("langTrigger").title = t("language");
  ui.channelLabel.textContent = t("channelLabel");
  ui.openLabel.dataset.idle = t("open");
  ui.openLabel.dataset.busy = t("opening");
  ui.openLabel.textContent = t(ui.openBtn.disabled ? "opening" : "open");
  const status = ui.errorText.parentElement;
  status.dataset.invalid = t("invalid");
  status.dataset.notFound = t("notFound");
  renderStaticText();
  renderExtraText();
  renderQuickText(); // popup-quick.js
  renderAlertText(); // popup-alerts.js
  renderChatToolsText(); // popup-chat-tools.js
  renderActive();
  renderRecent();
  renderUpdates();
  renderShellText(); // options-shell.js: sidebar, panel titles, home and about
  KickModSearch.refresh(); // options-search.js: the labels just changed
  ui.langBtns.forEach((btn) => {
    const selected = btn.dataset.lang === lang;
    btn.classList.toggle("active", selected);
    btn.setAttribute("aria-selected", String(selected));
  });
  byId("langCurrent").textContent = KickModLang.LANGUAGES.find((item) => item.code === lang)?.name || "";
}

function showError(text) {
  ui.channelInput.setAttribute("aria-invalid", "true");
  ui.errorText.textContent = text;
  ui.errorText.classList.remove("hidden");
}

function hideError() {
  ui.channelInput.removeAttribute("aria-invalid");
  ui.errorText.classList.add("hidden");
  ui.errorText.textContent = "";
}

function loadLang(data) {
  const stored = data[LANG_KEY];
  lang = KickModLang.resolve(stored || chrome.i18n.getUILanguage());
  // synchronous copy the statistics page reads for its first frame
  if (stored) {
    localStorage.setItem(LANG_KEY, lang);
  }
  applyLang();
}

async function saveLang(next) {
  lang = next;
  await chrome.storage.local.set({ [LANG_KEY]: lang });
  // synchronous copy the statistics page reads for its first frame
  localStorage.setItem(LANG_KEY, lang);
  applyLang();
}

const langSelect = document.getElementById("langSelect");
const langTrigger = document.getElementById("langTrigger");

function setLangMenu(open) {
  langSelect.classList.toggle("open", open);
  langTrigger.setAttribute("aria-expanded", String(open));
}

langTrigger.addEventListener("click", () => setLangMenu(!langSelect.classList.contains("open")));
document.addEventListener("click", (e) => {
  if (!langSelect.contains(e.target)) {
    setLangMenu(false);
  }
});
langSelect.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && langSelect.classList.contains("open")) {
    e.preventDefault();
    setLangMenu(false);
    langTrigger.focus();
  }
});
ui.langBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    setLangMenu(false);
    saveLang(btn.dataset.lang);
    langTrigger.focus();
  });
});

ui.openBtn.addEventListener("click", async () => {
  hideError();
  const channel = ui.channelInput.value.trim().replace(/^@+/, "").toLowerCase();
  if (!isValidChannel(channel)) {
    showError(t("invalid"));
    return;
  }

  ui.openBtn.disabled = true;
  ui.openLabel.textContent = t("opening");

  const valid = await new Promise((resolve) => {
    chrome.runtime.sendMessage({ type: "KICKMOD_VALIDATE_CHANNEL", channel }, resolve);
  });

  if (!valid?.ok) {
    showError(t("notFound"));
    ui.openBtn.disabled = false;
    ui.openLabel.textContent = t("open");
    return;
  }

  const liveRes = await new Promise((resolve) => {
    chrome.runtime.sendMessage({ type: "KICKMOD_IS_LIVE", channel }, resolve);
  });

  if (!liveRes?.live && !window.confirm(t("offlineConfirm"))) {
    ui.openBtn.disabled = false;
    ui.openLabel.textContent = t("open");
    return;
  }

  chrome.runtime.sendMessage({ type: "KICKMOD_OPEN_STATISTICS", channel }, () => {
    ui.openBtn.disabled = false;
    ui.openLabel.textContent = t("open");
  });
});

ui.channelInput.addEventListener("input", () => {
  ui.channelInput.value = ui.channelInput.value.replace(/[^a-zA-Z0-9_.-]/g, "");
  hideError();
});

ui.channelInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    ui.openBtn.click();
  }
});

// ---------------------------------------------------------------- settings sections
const RECENT_KEY = "kickmod:recent";
const HEADER_KEY = "kickmod:headerButton";
const COUNTER_KEY = "kickmod:followCounter";
const HIDE_KEY = "kickmod:hide";
const HIDE_GROUPS = KickModFeatures.HIDE_GROUPS;
const ALT_KEY = "kickmod:altPause";
const TIMEOUT_KEY = "kickmod:quickTimeout";
const BAN_REASON_KEY = "kickmod:banReason";
const TIMEOUT_REASON_KEY = "kickmod:timeoutReason";
const KICK_TIMEOUT_MIN = 5;
const MAX_TIMEOUT_MIN = 10080; // 7 days
/** The review page in the store this browser installs from: no extension id is written into the code. */
function storePageUrl() {
  const agent = navigator.userAgent;
  if (/OPR\//.test(agent)) {
    return "https://addons.opera.com/extensions/search/?query=KickMod";
  }
  if (/Firefox\//.test(agent)) {
    return "https://addons.mozilla.org/firefox/search/?q=KickMod";
  }
  if (/Edg\//.test(agent)) {
    return `https://microsoftedge.microsoft.com/addons/detail/${chrome.runtime.id}`;
  }
  return `https://chromewebstore.google.com/detail/${chrome.runtime.id}`;
}

const LOCALES = KickModLang.LOCALES;
const COUNT_REFRESH_MS = 2000;
const VIEWER_REFRESH_MS = 15000;

const byId = (id) => document.getElementById(id);
const viewers = new Map(); // channel -> { count, at, pending }
let activeTabs = [];
let recentChannels = [];

function node(tag, className, text) {
  const element = document.createElement(tag);
  if (className) {
    element.className = className;
  }
  if (text !== undefined) {
    element.textContent = text;
  }
  return element;
}

function ask(message) {
  return chrome.runtime.sendMessage(message).catch(() => null);
}

function renderStaticText() {
  byId("activeTitle").textContent = t("activeTitle");
  byId("activeEmpty").textContent = t("activeEmpty");
  byId("recentTitle").textContent = t("recentTitle");
  byId("headerToggleLabel").textContent = t("headerToggle");
  byId("counterToggleLabel").textContent = t("counterToggle");
  byId("hideLabel").textContent = t("hideLabel");
  byId("hideTriggerText").textContent = t("hideButton");
  [...Object.keys(HIDE_GROUPS), ...Object.values(HIDE_GROUPS).flat()].forEach((name) => {
    byId(`hide-${name}`).textContent = t(`hide_${name}`);
  });
  byId("altPauseLabel").textContent = t("altPause");
  byId("timeoutLabel").textContent = t("timeoutLabel");
  byId("timeoutHint").textContent = t("timeoutHint");
  byId("timeoutReasonInfoText").textContent = t("timeoutReasonInfo");
  byId("timeoutUnit").textContent = t("timeoutUnit");
  byId("banReasonLabel").textContent = t("banReasonLabel");
  byId("banReasonInput").placeholder = t("banReasonPlaceholder");
  byId("timeoutReasonLabel").textContent = t("timeoutReasonLabel");
  byId("timeoutReasonInput").placeholder = t("timeoutReasonPlaceholder");
  byId("searchInput").placeholder = t("searchPlaceholder");
  byId("searchInput").setAttribute("aria-label", t("searchPlaceholder"));
  byId("searchClear").setAttribute("aria-label", t("searchClear"));
  byId("searchEmpty").textContent = t("searchEmpty");
  byId("categoryRowsInfo").setAttribute("aria-label", t("experimentalLabel"));
  byId("infoTip").textContent = t("experimentalNote");
}

function openChannel(channel) {
  chrome.runtime.sendMessage({ type: "KICKMOD_OPEN_STATISTICS", channel });
}

let activeTabsTimer;
async function loadActiveTabs() {
  let tabs;
  try {
    tabs = await chrome.runtime.sendMessage({ type: "KICKMOD_LIST_STATISTICS" });
  } catch (error) {
    // A settings tab can outlive its extension context after an update.
    if (chrome.runtime?.id) throw error;
    clearInterval(activeTabsTimer);
    return;
  }
  activeTabs = await Promise.all(
    tabs.map(async (tab) => {
      const status = await ask({ type: "KICKMOD_STATS_STATUS", tabId: tab.id });
      return {
        tabId: tab.id,
        channel: status?.channel || tab.channel || "",
        connected: Boolean(status?.connected),
        bans: status?.bans ?? null,
        timeouts: status?.timeouts ?? null
      };
    })
  );
  activeTabs = activeTabs.filter((tab) => tab.channel);
  renderActive();
  renderRecent();
  activeTabs.forEach((tab) => loadViewers(tab.channel));
}

/** Public live info, requested only while the popup is open. */
async function loadViewers(channel) {
  const known = viewers.get(channel);
  if (known && (known.pending || Date.now() - known.at < VIEWER_REFRESH_MS)) {
    return;
  }
  viewers.set(channel, { count: known?.count ?? null, answered: known?.answered, at: Date.now(), pending: true });
  const res = await ask({ type: "KICKMOD_GET_LIVE_INFO", channel });
  viewers.set(channel, { count: res?.ok ? res.viewerCount : null, answered: true, at: Date.now(), pending: false });
  renderActive();
}

/** Live with viewers, "Offline" otherwise; an ellipsis until the first answer arrives. */
function viewerBadge(channel) {
  const info = viewers.get(channel);
  if (!info || (info.pending && info.count == null && !info.answered)) {
    return node("span", "viewers viewers--off", "…");
  }
  if (!info.count) {
    return node("span", "viewers viewers--off", t("offline"));
  }
  return node("span", "viewers", t("online", { k: Number(info.count).toLocaleString(LOCALES[lang]) }));
}

function renderActive() {
  const list = byId("activeList");
  const focused = document.activeElement?.dataset?.tabId;
  list.replaceChildren(
    ...activeTabs.map((tab) => {
      const card = node("button", "streamer");
      card.type = "button";
      card.dataset.tabId = String(tab.tabId);
      const head = node("span", "streamer-head");
      const dot = node("span", `dot ${tab.connected ? "dot--on" : "dot--off"}`);
      dot.setAttribute("role", "img");
      dot.setAttribute("aria-label", t(tab.connected ? "connected" : "disconnected"));
      dot.title = t(tab.connected ? "connected" : "disconnected");
      head.append(dot, node("strong", null, tab.channel), viewerBadge(tab.channel));
      card.append(head, node("span", "streamer-counts", t("counts", { b: tab.bans ?? "—", m: tab.timeouts ?? "—" })));
      card.addEventListener("click", () => openChannel(tab.channel));
      return card;
    })
  );
  byId("activeEmpty").classList.toggle("hidden", activeTabs.length > 0);
  if (focused) {
    list.querySelector(`[data-tab-id="${focused}"]`)?.focus();
  }
}

function renderRecent() {
  const open = new Set(activeTabs.map((tab) => tab.channel));
  const shown = recentChannels.filter((name) => !open.has(name)).slice(0, 6);
  const list = byId("recentList");
  if (list.dataset.names !== shown.join(",")) {
    list.dataset.names = shown.join(",");
    list.replaceChildren(
      ...shown.map((name) => {
        const chip = node("button", "chip", name);
        chip.type = "button";
        chip.addEventListener("click", () => openChannel(name));
        return chip;
      })
    );
  }
  byId("recentSection").classList.toggle("hidden", shown.length === 0);
}

// ------------------------------------------------------------ changelog timeline
// One <li> per release on a vertical rail. The newest is open; older ones fold to a summary row.
// Folding is a max-height + opacity transition; a folded body is then skipped by rendering
// (content-visibility, see options.css). Built again only when the language changes.

const KINDS = ["added", "improved", "changed", "fixed", "removed"]; // the order the groups are shown in
const openReleases = new Set([KICKMOD_UPDATES[0].version]); // kept across language changes
const motionOff = matchMedia("(prefers-reduced-motion: reduce)");

function releaseDate(release) {
  if (!release.date) {
    return null; // no recorded date: show none rather than a guess
  }
  const day = new Date(`${release.date}T12:00:00Z`);
  // full month name in the reader's language: "December 5, 2026", "5 декабря 2026 г.", "2026年12月5日"
  const locale = lang === "en" ? "en-US" : LOCALES[lang] || "en-US";
  const text = new Intl.DateTimeFormat(locale, { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" }).format(day);
  const time = node("time", "cl-date", text);
  time.dateTime = release.date;
  return time;
}

function releaseBody(release, id) {
  const items = release.items[lang] || release.items.en;
  const body = node("div", "cl-body");
  body.id = id;
  body.setAttribute("role", "region");
  KINDS.forEach((kind) => {
    const entries = items.filter((_, index) => (release.kinds?.[index] || "added") === kind);
    if (!entries.length) {
      return;
    }
    const group = node("section", "cl-group");
    const list = node("ul", "cl-list");
    entries.forEach(([title, text]) => {
      const row = node("li");
      row.append(node("strong", null, title), node("span", null, text));
      list.append(row);
    });
    // the count is the number of entries listed under it, never a stored number
    const pill = node("span", `cl-pill cl-pill--${kind}`);
    pill.append(node("span", "cl-pill-dot"), node("span", "cl-pill-label", KickModShell.say(`cl_${kind}`)), node("span", "cl-count", String(entries.length)));
    group.append(pill, list);
    body.append(group);
  });
  const note = release.note && (release.note[lang] || release.note.en);
  if (note) {
    body.append(node("p", "cl-note", note));
  }
  return body;
}

function renderUpdates() {
  byId("updatesTitle").textContent = t("updatesTitle");
  byId("updatesBody").replaceChildren(
    ...KICKMOD_UPDATES.map((release, index) => {
      const open = openReleases.has(release.version);
      const item = node("li", `cl-release${index === 0 ? " is-latest" : ""}${open ? " is-open" : " is-idle"}`);
      item.dataset.version = release.version;
      const bodyId = `cl-${release.version.replaceAll(".", "-")}`;
      const head = node("button", "cl-head");
      head.type = "button";
      head.setAttribute("aria-expanded", String(open));
      head.setAttribute("aria-controls", bodyId);
      head.append(node("span", "cl-node"), node("span", "cl-version", `v${release.version}`));
      if (index === 0) {
        head.append(node("span", "cl-latest", KickModShell.say("cl_latest")));
      }
      const date = releaseDate(release);
      if (date) {
        head.append(date);
      }
      head.append(node("span", "cl-chevron"));
      const body = releaseBody(release, bodyId);
      body.setAttribute("aria-labelledby", bodyId + "-head");
      head.id = bodyId + "-head";
      item.append(head, body);
      return item;
    })
  );
}

/** Open or fold one release. One height read per click; no animation loop. */
function toggleRelease(item) {
  const body = item.querySelector(".cl-body");
  const head = item.querySelector(".cl-head");
  const opening = !item.classList.contains("is-open");
  if (opening) {
    openReleases.add(item.dataset.version);
  } else {
    openReleases.delete(item.dataset.version);
  }
  head.setAttribute("aria-expanded", String(opening));
  if (motionOff.matches) {
    item.classList.toggle("is-open", opening);
    item.classList.toggle("is-idle", !opening);
    body.style.maxHeight = "";
    return;
  }
  if (opening) {
    item.classList.remove("is-idle"); // render it again before measuring
    body.style.maxHeight = "0px";
    item.classList.add("is-open");
    body.style.maxHeight = `${body.scrollHeight}px`;
  } else {
    body.style.maxHeight = `${body.scrollHeight}px`; // from its real height (it rests at "none")
    void body.offsetHeight; // commit that height so the change to 0 transitions
    item.classList.remove("is-open");
    body.style.maxHeight = "0px";
  }
}

byId("updatesBody").addEventListener("click", (event) => {
  const head = event.target.closest(".cl-head");
  if (head) {
    toggleRelease(head.parentElement);
  }
});

byId("updatesBody").addEventListener("transitionend", (event) => {
  if (event.propertyName !== "max-height" || !event.target.classList.contains("cl-body")) {
    return;
  }
  const item = event.target.parentElement;
  if (item.classList.contains("is-open")) {
    event.target.style.maxHeight = "none"; // rest unclamped: language changes and resizes reflow freely
  } else {
    item.classList.add("is-idle"); // folded: skipped by rendering until opened again
  }
});

byId("headerToggle").addEventListener("change", (e) => {
  chrome.storage.local.set({ [HEADER_KEY]: e.target.checked });
});
byId("counterToggle").addEventListener("change", (e) => {
  chrome.storage.local.set({ [COUNTER_KEY]: e.target.checked });
});

const hideBoxes = [...document.querySelectorAll("[data-hide]")];

function setHideMenu(open) {
  byId("hideSelect").classList.toggle("open", open);
  byId("hideTrigger").setAttribute("aria-expanded", String(open));
}

byId("hideTrigger").addEventListener("click", () => setHideMenu(!byId("hideSelect").classList.contains("open")));
document.addEventListener("click", (e) => {
  if (!byId("hideSelect").contains(e.target)) {
    setHideMenu(false);
  }
});
byId("hideSelect").addEventListener("keydown", (e) => {
  if (e.key === "Escape" && byId("hideSelect").classList.contains("open")) {
    e.preventDefault();
    setHideMenu(false);
    byId("hideTrigger").focus();
  }
});
/** A group's own checkbox shows whether all, some or none of its items are hidden. */
function syncGroups() {
  document.querySelectorAll(".hide-group").forEach((group) => {
    const items = [...group.querySelectorAll("[data-hide]")];
    const checked = items.filter((item) => item.checked).length;
    const all = group.querySelector(".hide-all");
    all.checked = checked === items.length;
    all.indeterminate = checked > 0 && checked < items.length;
  });
}

function saveHidden() {
  syncGroups();
  chrome.storage.local.set({
    [HIDE_KEY]: Object.fromEntries(hideBoxes.map((item) => [item.dataset.hide, item.checked]))
  });
}

hideBoxes.forEach((box) => box.addEventListener("change", saveHidden));
document.querySelectorAll(".hide-group").forEach((group) => {
  group.querySelector(".hide-all").addEventListener("change", (e) => {
    group.querySelectorAll("[data-hide]").forEach((item) => {
      item.checked = e.target.checked;
    });
    saveHidden();
  });
  const expand = group.querySelector(".hide-expand");
  expand.addEventListener("click", () => {
    expand.setAttribute("aria-expanded", String(group.classList.toggle("open")));
  });
});

// quick timeout in minutes; empty means Kick's own 5
function clampMinutes(text) {
  const value = Number(text);
  if (String(text).trim() === "" || !Number.isFinite(value)) {
    return null;
  }
  return Math.min(MAX_TIMEOUT_MIN, Math.max(1, Math.floor(value)));
}

byId("timeoutInput").addEventListener("input", (e) => {
  // saved while typing: closing the popup fires no change event
  chrome.storage.local.set({ [TIMEOUT_KEY]: clampMinutes(e.target.value) });
});
byId("timeoutInput").addEventListener("change", (e) => {
  e.target.value = String(clampMinutes(e.target.value) ?? KICK_TIMEOUT_MIN);
});
byId("banReasonInput").addEventListener("input", (e) => {
  chrome.storage.local.set({ [BAN_REASON_KEY]: e.target.value.trim() });
});
byId("timeoutReasonInput").addEventListener("input", (e) => {
  chrome.storage.local.set({ [TIMEOUT_REASON_KEY]: e.target.value.trim() });
});
byId("altPauseToggle").addEventListener("change", (e) => {
  chrome.storage.local.set({ [ALT_KEY]: e.target.checked });
});

/** Put every stored setting into its control. Also run after importing a settings file. */
async function reloadSettings() {
  const data = await chrome.storage.local.get(null);
  const hidden = data[HIDE_KEY] || {};
  hideBoxes.forEach((box) => {
    // 1.9.0 saved one flag per group
    const group = Object.keys(HIDE_GROUPS).find((name) => HIDE_GROUPS[name].includes(box.dataset.hide));
    box.checked = Boolean(hidden[box.dataset.hide] || hidden[group]);
  });
  syncGroups();
  byId("altPauseToggle").checked = data[ALT_KEY] !== false;
  byId("timeoutInput").value = String(data[TIMEOUT_KEY] ?? KICK_TIMEOUT_MIN);
  byId("banReasonInput").value = data[BAN_REASON_KEY] || "";
  byId("timeoutReasonInput").value = data[TIMEOUT_REASON_KEY] || "";
  byId("counterToggle").checked = data[COUNTER_KEY] === true;
  byId("headerToggle").checked = data[HEADER_KEY] !== false;
  recentChannels = data[RECENT_KEY] || [];
  applyExtras(data);
  applyQuick(data); // popup-quick.js
  applyAlerts(data); // popup-alerts.js
  applyChatTools(data); // popup-chat-tools.js
  loadLang(data);
}

async function init() {
  wireExtras();
  wireQuick(); // popup-quick.js
  wireAlerts(); // popup-alerts.js
  wireChatTools(); // popup-chat-tools.js
  await reloadSettings();
  await loadActiveTabs();
  if (chrome.runtime?.id) activeTabsTimer = setInterval(loadActiveTabs, COUNT_REFRESH_MS);
}

init();
