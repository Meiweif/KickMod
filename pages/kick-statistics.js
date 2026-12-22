(function () {
  const LANG_KEY = "kickmod:lang";

  const I18N = {
    ru: {
      cardJoined: "Дата регистрации",
      cardJoinedHint: "по дате создания чата",
      cardUserId: "ID пользователя",
      cardChannelId: "ID канала",
      cardFollowers: "Фолловеры",
      cardLoading: "Загрузка профиля…",
      cardNotFound: "Пользователь не найден на Kick",
      cardFailed: "Не удалось загрузить профиль",
      cardRetry: "Повторить",
      copy: "Копировать",
      copied: "Скопировано",
      toggleAll: "Все",
      statTotalActions: "Всего действий",
      statModsHintAll: "выдавали баны и тайм-ауты",
      statAvgHintAll: "действий",
      modsLegendAll: "Количество действий",
      statBreakdown: "Баны: {b}, Тайм-ауты: {m}",
      thDateAll: "Дата",
      emailCopied: "Скопировано!",
      exportJson: "Файл JSON",
      actionsOne: "{n} действие",
      actionsFew: "{n} действия",
      actionsMany: "{n} действий",
      actionsOther: "{n} действия",
      pageTitle: "KickMod",
      brandSubtitle: "Аналитика чата и модерации",
      fullName: "KickMod — Аналитика чата и модерации",
      channel: "Канал",
      connected: "Сбор данных активен",
      connecting: "Подключение…",
      channelNotFound: "Канал не найден",
      statTotalTimeouts: "Всего тайм-аутов",
      statTotalBans: "Всего банов",
      statForSession: "за сессию",
      statMods: "Активных модераторов",
      statModsHint: "выдавали тайм-ауты",
      statModsHintBans: "выдавали баны",
      statAvg: "Среднее за сессию",
      statAvgHint: "тайм-аутов",
      statAvgHintBans: "банов",
      statBest: "Лучший модератор",
      toggleBans: "Баны",
      toggleTimeouts: "Тайм-ауты",
      chartTitle: "Активность",
      legendActions: "Действия/мин",
      legendMessages: "Сообщений/мин",
      legendWords: "Чаще упомянутые слова",
      chartWordsTitle: "Чаще упомянутые слова",
      modsChartTitle: "Самые активные модераторы",
      modsLegend: "Количество тайм-аутов",
      modsLegendBans: "Количество банов",
      logTitle: "Журнал действий",
      searchPlaceholder: "Поиск…",
      playerOnline: "Онлайн",
      sortNew: "Новые",
      sortOld: "Старые",
      thDate: "Дата отстранения",
      thNickname: "Никнейм",
      playerNotStarted: "Стрим еще не начался!",
      playerNoUrl: "Не удалось получить поток",
      playerLive: "Прямой эфир",
      thModerator: "Модератор",
      thMessage: "Последнее сообщение",
      thDuration: "Длительность",
      thStatus: "Статус",
      statusBanned: "Забанен",
      statusSuspended: "Отстранен",
      statusExpired: "Истек",
      statusUnbanned: "Разбанен",
      statusDeleted: "Удалено",
      noMessage: "—",
      durationBan: "перманентный бан",
      durationTimeout: "тайм-аут на {n} мин",
      empty: "Пока нет записей. Данные появятся при модерации в чате канала.",
      dash: "—",
      sessionMessages: "Сообщений в чате за сессию:",
      uniqueChatters: "Уникальных пользователей в чате:",
      sessionTime: "Время сессии:",
      openPlayer: "Открыть плеер трансляции",
      switchChannel: "Переключить канал",
      switchTitle: "Переключить канал",
      switchConfirm: "Перейти",
      switchCancel: "Отмена",
      switchPlaceholder: "никнейм канала",
      switchInvalid: "Только латиница, цифры, _ и -",
      switchNotFound: "Канал не найден на Kick.com",
      leaveConfirm: "Вы уверены, что хотите покинуть страницу? Данные сессии будут потеряны.",
      export: "Экспорт",
      exportClipboard: "В буфер обмена",
      exportTxt: "Файл TXT",
      exportEmpty: "Нечего экспортировать",
      exportCopied: "Скопировано: {n}",
      exportSaved: "Файл сохранён: {n}",
      copyFailed: "Не удалось скопировать",
      reconnecting: "Нет связи, переподключение…",
      liveBadge: "LIVE",
      openOnKick: "Открыть на Kick",
      close: "Закрыть",
      unitH: "ч",
      unitM: "м",
      unitS: "с",
      language: "Язык"
    },
    en: {
      cardJoined: "Joined",
      cardJoinedHint: "chat room creation date",
      cardUserId: "User ID",
      cardChannelId: "Channel ID",
      cardFollowers: "Followers",
      cardLoading: "Loading profile…",
      cardNotFound: "User not found on Kick",
      cardFailed: "Could not load the profile",
      cardRetry: "Try again",
      copy: "Copy",
      copied: "Copied",
      toggleAll: "All",
      statTotalActions: "Total actions",
      statModsHintAll: "issued bans or timeouts",
      statAvgHintAll: "actions",
      modsLegendAll: "Action count",
      statBreakdown: "Bans: {b}, Timeouts: {m}",
      thDateAll: "Date",
      emailCopied: "Copied!",
      exportJson: "Save as .JSON",
      actionsOne: "{n} action",
      actionsOther: "{n} actions",
      pageTitle: "KickMod",
      brandSubtitle: "Chat & Mod Analytics",
      fullName: "KickMod — Chat & Mod Analytics",
      channel: "Channel",
      connected: "Collecting data",
      connecting: "Connecting…",
      channelNotFound: "Channel not found",
      statTotalTimeouts: "Total timeouts",
      statTotalBans: "Total bans",
      statForSession: "per session",
      statMods: "Active moderators",
      statModsHint: "issued timeouts",
      statModsHintBans: "issued bans",
      statAvg: "Session average",
      statAvgHint: "timeouts",
      statAvgHintBans: "bans",
      statBest: "Top moderator",
      toggleBans: "Bans",
      toggleTimeouts: "Timeouts",
      chartTitle: "Activity",
      legendActions: "Actions/min",
      legendMessages: "Messages/min",
      legendWords: "Top mentioned words",
      chartWordsTitle: "Top mentioned words",
      modsChartTitle: "Most active moderators",
      modsLegend: "Number of timeouts",
      modsLegendBans: "Number of bans",
      logTitle: "Action log",
      searchPlaceholder: "Search…",
      playerOnline: "Online",
      sortNew: "Newest",
      sortOld: "Oldest",
      thDate: "Action date",
      thNickname: "Nickname",
      playerNotStarted: "Stream hasn't started yet!",
      playerNoUrl: "Could not load stream",
      playerLive: "Live",
      thModerator: "Moderator",
      thMessage: "Last message",
      thDuration: "Duration",
      thStatus: "Status",
      statusBanned: "Banned",
      statusSuspended: "Suspended",
      statusExpired: "Expired",
      statusUnbanned: "Unbanned",
      statusDeleted: "Deleted",
      noMessage: "—",
      durationBan: "permanent ban",
      durationTimeout: "timeout for {n} min",
      empty: "No entries yet. Data appears when moderators act in the channel chat.",
      dash: "—",
      sessionMessages: "Chat messages this session:",
      uniqueChatters: "Unique chatters this session:",
      sessionTime: "Session time:",
      openPlayer: "Open stream player",
      switchChannel: "Switch channel",
      switchTitle: "Switch channel",
      switchConfirm: "Go",
      switchCancel: "Cancel",
      switchPlaceholder: "channel username",
      switchInvalid: "Latin letters, digits, _ and - only",
      switchNotFound: "Channel not found on Kick.com",
      leaveConfirm: "Are you sure you want to leave? Session data will be lost.",
      export: "Export",
      exportClipboard: "Copy to clipboard",
      exportTxt: "Save as .TXT",
      exportEmpty: "Nothing to export",
      exportCopied: "Copied: {n}",
      exportSaved: "File saved: {n}",
      copyFailed: "Could not copy",
      reconnecting: "Connection lost, retrying…",
      liveBadge: "LIVE",
      openOnKick: "Open on Kick",
      close: "Close",
      unitH: "h",
      unitM: "m",
      unitS: "s",
      language: "Language"
    },
    tr: {
      cardJoined: "Kayıt Tarihi",
      cardJoinedHint: "sohbet odasının oluşturulma tarihi",
      cardUserId: "Kullanıcı ID",
      cardChannelId: "Kanal ID",
      cardFollowers: "Takipçiler",
      cardLoading: "Profil yükleniyor…",
      cardNotFound: "Kullanıcı Kick'te bulunamadı",
      cardFailed: "Profil yüklenemedi",
      cardRetry: "Tekrar dene",
      copy: "Kopyala",
      copied: "Kopyalandı",
      toggleAll: "Tümü",
      statTotalActions: "Toplam İşlem",
      statModsHintAll: "yasaklama veya zaman aşımı verdi",
      statAvgHintAll: "işlem",
      modsLegendAll: "İşlem Sayısı",
      statBreakdown: "Yasaklamalar: {b}, Zaman Aşımları: {m}",
      thDateAll: "Tarih",
      emailCopied: "Kopyalandı!",
      exportJson: ".JSON olarak indir",
      actionsOne: "{n} işlem",
      actionsOther: "{n} işlem",
      pageTitle: "KickMod",
      brandSubtitle: "Sohbet ve Moderasyon Analitiği",
      fullName: "KickMod — Sohbet ve Moderasyon Analitiği",
      channel: "Kanal",
      connected: "Veri toplanıyor",
      connecting: "Bağlanıyor…",
      channelNotFound: "Kanal bulunamadı",
      statTotalTimeouts: "Toplam zaman aşımı",
      statTotalBans: "Toplam yasaklama",
      statForSession: "bu oturumda",
      statMods: "Aktif moderatörler",
      statModsHint: "zaman aşımı verdi",
      statModsHintBans: "yasaklama yaptı",
      statAvg: "Oturum ortalaması",
      statAvgHint: "zaman aşımı",
      statAvgHintBans: "yasaklama",
      statBest: "En iyi moderatör",
      toggleBans: "Yasaklamalar",
      toggleTimeouts: "Zaman Aşımları",
      chartTitle: "Etkinlik",
      legendActions: "İşlem/dk",
      legendMessages: "Mesaj/dk",
      legendWords: "En çok geçen kelimeler",
      chartWordsTitle: "En çok geçen kelimeler",
      modsChartTitle: "En aktif moderatörler",
      modsLegend: "Zaman aşımı sayısı",
      modsLegendBans: "Yasaklama sayısı",
      logTitle: "İşlem günlüğü",
      searchPlaceholder: "Ara…",
      playerOnline: "Çevrimiçi",
      sortNew: "En yeni",
      sortOld: "En eski",
      thDate: "İşlem tarihi",
      thNickname: "Kullanıcı adı",
      playerNotStarted: "Yayın henüz başlamadı!",
      playerNoUrl: "Yayın bilgisi alınamadı",
      playerLive: "Canlı yayın",
      thModerator: "Moderatör",
      thMessage: "Son mesaj",
      thDuration: "Süre",
      thStatus: "Durum",
      statusBanned: "Yasaklı",
      statusSuspended: "Uzaklaştırıldı",
      statusExpired: "Süresi doldu",
      statusUnbanned: "Yasağı kaldırıldı",
      statusDeleted: "Silindi",
      noMessage: "—",
      durationBan: "kalıcı yasak",
      durationTimeout: "{n} dk zaman aşımı",
      empty: "Henüz kayıt yok. Kanal sohbetinde moderasyon yapıldığında veriler burada görünür.",
      dash: "—",
      sessionMessages: "Bu oturumdaki sohbet mesajları:",
      uniqueChatters: "Oturumdaki benzersiz sohbet kullanıcıları:",
      sessionTime: "Oturum süresi:",
      openPlayer: "Yayın oynatıcısını aç",
      switchChannel: "Kanal değiştir",
      switchTitle: "Kanal değiştir",
      switchConfirm: "Git",
      switchCancel: "İptal",
      switchPlaceholder: "kanal kullanıcı adı",
      switchInvalid: "Yalnızca Latin harfleri, rakamlar, _ ve -",
      switchNotFound: "Kanal Kick.com'da bulunamadı",
      leaveConfirm: "Sayfadan ayrılmak istediğinize emin misiniz? Oturum verileri kaybolacak.",
      export: "Dışa Aktar",
      exportClipboard: "Panoya kopyala",
      exportTxt: ".TXT olarak indir",
      exportEmpty: "Dışa aktarılacak veri yok",
      exportCopied: "Kopyalandı: {n}",
      exportSaved: "Dosya kaydedildi: {n}",
      copyFailed: "Kopyalanamadı",
      reconnecting: "Bağlantı koptu, yeniden deneniyor…",
      liveBadge: "CANLI",
      openOnKick: "Kick'te aç",
      close: "Kapat",
      unitH: "sa",
      unitM: "dk",
      unitS: "sn",
      language: "Dil"
    }
  };

  Object.assign(I18N, window.KICKMOD_STATS_TEXT);
  const LANG_OPTIONS = KickModLang.LANGUAGES.map(({ code, name }) => ({ value: code, label: name }));
  const LOCALES = KickModLang.LOCALES;

  const SORT_OPTIONS = [
    { value: "new", key: "sortNew" },
    { value: "old", key: "sortOld" }
  ];

  const state = {
    channel: "",
    channelVerified: false,
    lang: "en",
    actions: [],
    deletions: [],
    minuteBuckets: [],
    messageCount: 0,
    uniqueChatters: 0,
    sessionStartedAt: Date.now(),
    statMode: "all",
    search: "",
    sort: "new",
    connection: "connecting",
    chartPoints: [],
    topWords: [],
    chartShowActions: true,
    chartShowMessages: true,
    chartShowWords: false,
    revision: 0,
    logSignature: "",
    playerWatchTimer: null,
    playerToastTimer: null,
    viewerCount: null
  };

  // verification is learned only from cards the user opened (no automatic lookups)
  const verifiedUsers = new Set();
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;

  const ui = {
    pageTitle: document.getElementById("pageTitle"),
    channelLine: document.getElementById("channelLine"),
    connectionBadge: document.getElementById("connectionBadge"),
    statTotalLabel: document.getElementById("statTotalLabel"),
    statTotalValue: document.getElementById("statTotalValue"),
    statTotalHint: document.getElementById("statTotalHint"),
    statModsLabel: document.getElementById("statModsLabel"),
    statModsValue: document.getElementById("statModsValue"),
    statModsHint: document.getElementById("statModsHint"),
    statAvgLabel: document.getElementById("statAvgLabel"),
    statAvgValue: document.getElementById("statAvgValue"),
    statAvgHint: document.getElementById("statAvgHint"),
    statBestLabel: document.getElementById("statBestLabel"),
    statBestValue: document.getElementById("statBestValue"),
    statBestHint: document.getElementById("statBestHint"),
    toggleAll: document.getElementById("toggleAll"),
    brandSubtitle: document.getElementById("brandSubtitle"),
    copyEmailBtn: document.getElementById("copyEmailBtn"),
    emailCopied: document.getElementById("emailCopied"),
    toggleBans: document.getElementById("toggleBans"),
    toggleTimeouts: document.getElementById("toggleTimeouts"),
    chartTitle: document.getElementById("chartTitle"),
    chartLegend: document.getElementById("chartLegend"),
    activityChart: document.getElementById("activityChart"),
    modsChartTitle: document.getElementById("modsChartTitle"),
    modsChartLegend: document.getElementById("modsChartLegend"),
    modsBars: document.getElementById("modsBars"),
    logTitleText: document.getElementById("logTitleText"),
    searchInput: document.getElementById("searchInput"),
    sortDropdown: document.getElementById("sortDropdown"),
    logBody: document.getElementById("logBody"),
    emptyLog: document.getElementById("emptyLog"),
    exportMenu: document.getElementById("exportMenu"),
    exportBtn: document.getElementById("exportBtn"),
    exportBtnText: document.getElementById("exportBtnText"),
    exportClipboardBtn: document.getElementById("exportClipboardBtn"),
    exportTxtBtn: document.getElementById("exportTxtBtn"),
    langDropdown: document.getElementById("langDropdown"),
    thDate: document.getElementById("thDate"),
    thNickname: document.getElementById("thNickname"),
    chartTooltip: document.getElementById("chartTooltip"),
    chartWordsBox: document.getElementById("chartWordsBox"),
    chartCanvasWrap: document.querySelector(".chart-canvas-wrap"),
    playerDock: document.getElementById("playerDock"),
    playerDockDrag: document.getElementById("playerDockDrag"),
    playerFrame: document.getElementById("playerFrame"),
    playerOnline: document.getElementById("playerOnline"),
    playerLiveBadge: document.getElementById("playerLiveBadge"),
    playerKickLink: document.getElementById("playerKickLink"),
    playerDockTitle: document.getElementById("playerDockTitle"),
    playerToast: document.getElementById("playerToast"),
    closePlayerBtn: document.getElementById("closePlayerBtn"),
    thModerator: document.getElementById("thModerator"),
    thMessage: document.getElementById("thMessage"),
    thDuration: document.getElementById("thDuration"),
    thStatus: document.getElementById("thStatus"),
    sessionMessagesLine: document.getElementById("sessionMessagesLine"),
    uniqueChattersLine: document.getElementById("uniqueChattersLine"),
    sessionTimeLine: document.getElementById("sessionTimeLine"),
    openPlayerBtn: document.getElementById("openPlayerBtn"),
    switchChannelBtn: document.getElementById("switchChannelBtn"),
    switchModal: document.getElementById("switchModal"),
    switchModalTitle: document.getElementById("switchModalTitle"),
    switchChannelInput: document.getElementById("switchChannelInput"),
    switchChannelError: document.getElementById("switchChannelError"),
    switchCancelBtn: document.getElementById("switchCancelBtn"),
    switchConfirmBtn: document.getElementById("switchConfirmBtn")
  };

  function t(key, vars) {
    let text = I18N[state.lang]?.[key] || I18N.en[key] || key;
    if (vars) {
      Object.entries(vars).forEach(([k, v]) => {
        text = text.replace(`{${k}}`, String(v));
      });
    }
    return text;
  }

  function formatViewerCount(value) {
    const n = Number(value);
    if (!Number.isFinite(n) || n < 0) {
      return null;
    }
    return Math.floor(n).toLocaleString(LOCALES[state.lang] || "en-GB");
  }

  function highlightSearchText(text, query) {
    const source = String(text || "");
    const q = String(query || "").trim();
    if (!q) {
      return escapeHtml(source);
    }
    const lower = source.toLowerCase();
    const needle = q.toLowerCase();
    let result = "";
    let from = 0;
    let at = lower.indexOf(needle, from);
    while (at !== -1) {
      result += escapeHtml(source.slice(from, at));
      result += `<mark class="search-hit">${escapeHtml(source.slice(at, at + needle.length))}</mark>`;
      from = at + needle.length;
      at = lower.indexOf(needle, from);
    }
    result += escapeHtml(source.slice(from));
    return result;
  }

  function escapeHtml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function normalizeKey(value) {
    return String(value || "")
      .trim()
      .toLowerCase()
      .replace(/^@+/, "");
  }

  function isLatinSlug(value) {
    const slug = normalizeKey(value);
    return slug.length >= 2 && slug.length <= 32 && /^[a-z0-9][a-z0-9_.-]*$/.test(slug);
  }

  function verifyBadgeHtml(className = "verify-icon") {
    return `<span class="${className}" role="img" aria-label="Verified"></span>`;
  }

  function badgeFor(username) {
    const key = normalizeKey(username);
    const verified = verifiedUsers.has(key) || (state.channelVerified && key === state.channel);
    return verified ? verifyBadgeHtml("verify-badge verify-badge--sm") : "";
  }

  function formatDateTime(ts) {
    if (!ts) {
      return t("dash");
    }
    return new Intl.DateTimeFormat(LOCALES[state.lang] || "en-GB", {
      timeZone: tz,
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit"
    }).format(new Date(ts));
  }

  function formatRegistration(ts) {
    if (!ts) {
      return t("dash");
    }
    return new Intl.DateTimeFormat(LOCALES[state.lang] || "en-GB", {
      timeZone: tz,
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    }).format(new Date(ts));
  }

  function formatSessionTime(ms) {
    const total = Math.max(0, Math.floor(ms / 1000));
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    if (h > 0) {
      return `${h}${t("unitH")} ${m}${t("unitM")} ${s}${t("unitS")}`;
    }
    if (m > 0) {
      return `${m}${t("unitM")} ${s}${t("unitS")}`;
    }
    return `${s}${t("unitS")}`;
  }

  function getActionStatus(action) {
    if (action.actionType === "delete") {
      return "deleted";
    }
    if (action.unbannedAt) {
      return "unbanned";
    }
    if (action.supersededAt) {
      return "expired";
    }
    if (action.actionType === "ban") {
      return "banned";
    }
    const duration = Number(action.durationSeconds);
    if (Number.isFinite(duration) && duration > 0 && Date.now() >= action.createdAt + duration * 1000) {
      return "expired";
    }
    return "suspended";
  }

  function statusLabel(status) {
    const map = {
      banned: "statusBanned",
      suspended: "statusSuspended",
      expired: "statusExpired",
      unbanned: "statusUnbanned",
      deleted: "statusDeleted"
    };
    return t(map[status] || "statusExpired");
  }

  function statusClass(status) {
    const map = {
      banned: "status-banned",
      suspended: "status-suspended",
      expired: "status-expired",
      unbanned: "status-unbanned",
      deleted: "status-deleted"
    };
    return map[status] || "status-expired";
  }

  function formatDuration(action) {
    if (action.actionType === "ban") {
      return t("durationBan");
    }
    const sec = Number(action.durationSeconds); // a deleted message has none
    if (!Number.isFinite(sec) || sec <= 0) {
      return t("dash");
    }
    return t("durationTimeout", { n: Math.max(1, Math.round(sec / 60)) });
  }

  function filterByStatMode(actions) {
    return state.statMode === "all" ? actions : actions.filter((a) => a.actionType === state.statMode);
  }

  function computeStats() {
    const relevant = filterByStatMode(state.actions);
    const mods = new Map();
    const split = new Map();
    relevant.forEach((a) => {
      const mod = normalizeKey(a.moderator);
      if (!mod || mod === "unknown") {
        return;
      }
      mods.set(mod, (mods.get(mod) || 0) + 1);
      const parts = split.get(mod) || { b: 0, m: 0 };
      parts[a.actionType === "ban" ? "b" : "m"] += 1;
      split.set(mod, parts);
    });

    const modList = [...mods.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([name, count]) => [name, count, split.get(name)]);
    const best = modList[0];
    const sessionMin = Math.max(1, (Date.now() - state.sessionStartedAt) / 60000);
    const count = relevant.length;

    return {
      total: count,
      bans: relevant.filter((a) => a.actionType === "ban").length,
      timeouts: relevant.filter((a) => a.actionType === "timeout").length,
      modCount: mods.size,
      avg: (count / sessionMin).toFixed(2),
      bestName: best ? best[0] : "—",
      bestCount: best ? best[1] : 0,
      modList
    };
  }

  function getFilteredLogActions() {
    // deleted messages are listed under "All" only; the numbers above count bans and timeouts
    let list = state.statMode === "all" ? [...state.actions, ...state.deletions] : filterByStatMode(state.actions);
    const q = state.search.trim().toLowerCase();

    if (q) {
      list = list.filter((a) => {
        const target = normalizeKey(a.target);
        const message = String(getActionMessage(a) || "").toLowerCase();
        const moderator = a.moderator === "unknown" ? "" : normalizeKey(a.moderator);
        return target.includes(q) || message.includes(q) || moderator.includes(q);
      });
    }

    if (state.sort === "old") {
      list.sort((a, b) => a.createdAt - b.createdAt);
    } else {
      list.sort((a, b) => b.createdAt - a.createdAt);
    }

    return list;
  }

  function getActionMessage(action) {
    const msg = action.lastMessage;
    if (typeof msg === "string" && msg.trim()) {
      return msg.trim();
    }
    return null;
  }

  function drawActivityChart() {
    const canvas = ui.activityChart;
    const ctx = canvas.getContext("2d");
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = Math.max(1, Math.round(rect.width * dpr));
    canvas.height = Math.max(1, Math.round(rect.height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const w = canvas.width / dpr;
    const h = canvas.height / dpr;
    ctx.clearRect(0, 0, w, h);

    const elapsedMin = Math.max(1, Math.ceil((Date.now() - state.sessionStartedAt) / 60000));
    const labels = [];
    const actionsData = [];
    const messagesData = [];

    for (let i = 0; i < elapsedMin; i++) {
      labels.push(i);
      const bucket = state.minuteBuckets.find((b) => b.minute === i);
      const bans = state.statMode === "timeout" ? 0 : bucket?.bans || 0;
      const timeouts = state.statMode === "ban" ? 0 : bucket?.timeouts || 0;
      actionsData.push(bans + timeouts);
      messagesData.push(bucket?.messages || 0);
    }

    const maxActions = Math.max(1, ...actionsData);
    const maxMsgs = Math.max(1, ...messagesData);
    const edge = state.lang === "ar" ? 40 : 28;
    const pad = { l: edge, r: edge, t: 8, b: 32 };
    const chartW = w - pad.l - pad.r;
    const chartH = h - pad.t - pad.b;
    const step = chartW / Math.max(1, labels.length - 1);
    const barWidth = Math.max(1, Math.min(16, step * .7));
    const xAt = (i) => labels.length === 1 ? w / 2 : pad.l + i * step;

    ctx.strokeStyle = "rgba(255,255,255,0.08)";
    for (let i = 0; i <= 4; i++) {
      const y = pad.t + (chartH / 4) * i;
      ctx.beginPath();
      ctx.moveTo(pad.l, y);
      ctx.lineTo(w - pad.r, y);
      ctx.stroke();
    }

    if (state.chartShowActions) {
      labels.forEach((min, i) => {
        const x = xAt(i);
        const barH = ((actionsData[i] || 0) / maxActions) * chartH * 0.85;
        ctx.fillStyle = "rgba(83, 252, 24, 0.47)";
        ctx.fillRect(x - barWidth / 2, pad.t + chartH - barH, barWidth, barH);
      });
    }

    if (state.chartShowMessages) {
      ctx.beginPath();
      ctx.strokeStyle = "#f5a623";
      ctx.lineWidth = 2.5;
      ctx.lineJoin = "round";
      labels.forEach((min, i) => {
        const x = xAt(i);
        const y = pad.t + chartH - ((messagesData[i] || 0) / maxMsgs) * chartH * 0.85;
        if (i === 0) {
          ctx.moveTo(x, y);
        } else {
          ctx.lineTo(x, y);
        }
      });
      ctx.stroke();
    }

    ctx.fillStyle = "#a1acb5";
    ctx.font = '500 12px "JetBrains Mono", monospace';
    ctx.textAlign = "center";
    // Space ticks by the actual plot width, always including both endpoints.
    const intervals = Math.max(1, Math.min(labels.length - 1, Math.floor(chartW / (edge * 2 + 20))));
    const tickIndices = new Set(Array.from({ length: intervals + 1 },
      (_, i) => Math.round(i * (labels.length - 1) / intervals)));
    labels.forEach((min, i) => {
      if (!tickIndices.has(i)) return;
      const x = xAt(i);
      const start = new Date(state.sessionStartedAt + min * 60000);
      const label = start.toLocaleTimeString(LOCALES[state.lang] || "en-GB", {
        timeZone: tz,
        hour: "2-digit",
        minute: "2-digit"
      });
      ctx.fillText(label, x, h - 10);
    });

    renderChartWords();

    state.chartPoints = labels.map((min, i) => {
      const x = xAt(i);
      const timeLabel = new Date(state.sessionStartedAt + min * 60000).toLocaleTimeString(
        LOCALES[state.lang] || "en-GB",
        { timeZone: tz, hour: "2-digit", minute: "2-digit" }
      );
      return {
        x,
        y: pad.t,
        w: step,
        h: chartH,
        timeLabel,
        actions: actionsData[i] || 0,
        messages: messagesData[i] || 0
      };
    });
  }

  function showChartTooltip(point, clientX, clientY) {
    const tip = ui.chartTooltip;
    const wrap = ui.chartCanvasWrap;
    if (!tip || !wrap || !point) {
      return;
    }
    const rect = wrap.getBoundingClientRect();
    const lines = [`<div><strong>${escapeHtml(point.timeLabel)}</strong></div>`];
    if (state.chartShowActions) {
      lines.push(`<div>${escapeHtml(t("legendActions"))}: ${point.actions}</div>`);
    }
    if (state.chartShowMessages) {
      lines.push(`<div>${escapeHtml(t("legendMessages"))}: ${point.messages}</div>`);
    }
    tip.innerHTML = lines.join("");
    tip.classList.remove("hidden");
    const half = tip.offsetWidth / 2;
    tip.style.left = `${Math.max(half, Math.min(rect.width - half, clientX - rect.left))}px`;
    tip.style.top = `${clientY - rect.top - 8}px`;
  }

  function hideChartTooltip() {
    ui.chartTooltip?.classList.add("hidden");
  }

  function bindChartHover() {
    const canvas = ui.activityChart;
    if (!canvas || canvas._kickmodHoverBound) {
      return;
    }
    canvas._kickmodHoverBound = true;
    canvas.addEventListener("mousemove", (e) => {
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const point = state.chartPoints.find((p) => x >= p.x - p.w / 2 && x <= p.x + p.w / 2);
      if (point) {
        showChartTooltip(point, e.clientX, e.clientY);
      } else {
        hideChartTooltip();
      }
    });
    canvas.addEventListener("mouseleave", hideChartTooltip);
  }

  function actionsText(n) {
    const rule = new Intl.PluralRules(LOCALES[state.lang] || "en-GB").select(n);
    const key = { one: "actionsOne", few: "actionsFew", many: "actionsMany" }[rule] || "actionsOther";
    const known = I18N[state.lang]?.[key] ? key : "actionsOther";
    return t(known, { n });
  }

  /** In "All" mode the total is followed by its bans and timeouts. */
  function modCountHtml(count, parts) {
    if (state.statMode !== "all") {
      return `<span class="mod-count">${count}</span>`;
    }
    return `<span class="mod-count">${escapeHtml(actionsText(count))}<small>${escapeHtml(t("statBreakdown", parts))}</small></span>`;
  }

  function renderModeratorBars(modList) {
    const max = modList[0]?.[1] || 1;
    if (!modList.length) {
      ui.modsBars.innerHTML = `<p class="empty">${escapeHtml(t("empty"))}</p>`;
      return;
    }
    ui.modsBars.innerHTML = modList
      .slice(0, 10)
      .map(([name, count, parts], idx) => {
        const pct = Math.round((count / max) * 100);
        return `<div class="mod-row"><span class="mod-rank">${idx + 1}</span><span class="mod-name"><span class="mod-pill-inner">${badgeFor(name)}${escapeHtml(name)}</span></span><div class="mod-bar-track"><div class="mod-bar-fill" style="width:${pct}%"></div></div>${modCountHtml(count, parts)}</div>`;
      })
      .join("");
  }

  function renderChartWords() {
    const box = ui.chartWordsBox;
    if (!box) {
      return;
    }
    if (!state.chartShowWords || !state.topWords.length) {
      box.classList.add("hidden");
      box.setAttribute("aria-hidden", "true");
      box.innerHTML = "";
      return;
    }
    box.classList.remove("hidden");
    box.setAttribute("aria-hidden", "false");
    const items = state.topWords
      .slice(0, 5)
      .map(
        (w) =>
          `<div class="chart-words-item"><span>${escapeHtml(w.word)}</span><b>${w.count}</b></div>`
      )
      .join("");
    box.innerHTML = `<div class="chart-words-title">${escapeHtml(t("chartWordsTitle"))}</div><div class="chart-words-list">${items}</div>`;
  }

  function buildChartLegend() {
    const root = ui.chartLegend;
    if (!root) {
      return;
    }
    const items = [
      { key: "actions", label: t("legendActions"), dotClass: "legend-dot--bar", active: state.chartShowActions },
      { key: "messages", label: t("legendMessages"), dotClass: "legend-dot--orange", active: state.chartShowMessages },
      { key: "words", label: t("legendWords"), dotClass: "legend-dot--words", active: state.chartShowWords }
    ];
    root.innerHTML = items
      .map(
        (item) =>
          `<button type="button" class="legend-toggle${item.active ? " active" : " is-off"}" data-series="${item.key}" aria-pressed="${item.active}"><span class="legend-dot ${item.dotClass}"></span>${escapeHtml(item.label)}</button>`
      )
      .join("");

    if (!root._kickmodLegendBound) {
      root._kickmodLegendBound = true;
      root.addEventListener("click", (e) => {
        const btn = e.target.closest(".legend-toggle");
        if (!btn) {
          return;
        }
        const series = btn.dataset.series;
        if (series === "actions") {
          state.chartShowActions = !state.chartShowActions;
        } else if (series === "messages") {
          state.chartShowMessages = !state.chartShowMessages;
        } else if (series === "words") {
          state.chartShowWords = !state.chartShowWords;
        }
        buildChartLegend();
        drawActivityChart();
      });
    }
  }

  function buildDropdown(root, { options, getValue, getLabel, onSelect }) {
    root.innerHTML = "";
    const trigger = document.createElement("button");
    trigger.type = "button";
    trigger.className = "custom-select-trigger";
    trigger.setAttribute("aria-haspopup", "listbox");
    trigger.setAttribute("aria-expanded", "false");
    const label = document.createElement("span");
    const arrow = document.createElement("span");
    arrow.className = "custom-select-arrow";
    trigger.append(label, arrow);

    const menu = document.createElement("div");
    menu.className = "custom-select-menu";
    menu.setAttribute("role", "listbox");

    const setOpen = (open) => {
      root.classList.toggle("open", open);
      trigger.setAttribute("aria-expanded", String(open));
    };

    const buttons = options.map((opt) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "custom-select-option";
      btn.dataset.value = opt.value;
      btn.setAttribute("role", "option");
      btn.addEventListener("click", () => {
        setOpen(false);
        onSelect(opt.value);
        sync();
        trigger.focus();
      });
      menu.appendChild(btn);
      return btn;
    });

    // single place that writes the label and the highlighted option
    function sync() {
      const value = getValue();
      root.dataset.value = value;
      buttons.forEach((btn, i) => {
        const selected = options[i].value === value;
        btn.textContent = getLabel(options[i]);
        btn.classList.toggle("active", selected);
        btn.setAttribute("aria-selected", String(selected));
        if (selected) {
          label.textContent = btn.textContent;
        }
      });
    }

    trigger.addEventListener("click", () => setOpen(!root.classList.contains("open")));
    document.addEventListener("click", (e) => {
      if (!root.contains(e.target)) {
        setOpen(false);
      }
    });
    root.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        setOpen(false);
        trigger.focus();
      }
    });

    root.append(trigger, menu);
    root.sync = sync;
    sync();
  }

  function buildSelects() {
    buildDropdown(ui.sortDropdown, {
      options: SORT_OPTIONS,
      getValue: () => state.sort,
      getLabel: (opt) => t(opt.key),
      onSelect: (value) => {
        state.sort = value;
        renderLog();
      }
    });
    buildDropdown(ui.langDropdown, {
      options: LANG_OPTIONS,
      getValue: () => state.lang,
      getLabel: (opt) => opt.label,
      onSelect: (value) => {
        state.lang = value;
        chrome.storage.local.set({ [LANG_KEY]: value });
        localStorage.setItem(LANG_KEY, value);
        render();
      }
    });
  }

  function logSignature() {
    return `${state.revision}|${state.actions.map(getActionStatus).join(",")}`;
  }

  function renderLog() {
    state.logSignature = logSignature();
    const rows = getFilteredLogActions();
    const focused = document.activeElement?.closest?.(".user-link")?.dataset.user;

    ui.logBody.innerHTML = rows
      .map((action, i) => {
        const status = getActionStatus(action);
        const modName = action.moderator === "unknown" ? "" : action.moderator;
        const messageText = getActionMessage(action) || t("noMessage");
        return `<tr>
        <td class="col-index">${i + 1}</td>
        <td class="col-date">${escapeHtml(formatDateTime(action.createdAt))}</td>
        <td class="col-nick"><button type="button" class="user-link mod-pill" data-user="${escapeHtml(action.target)}" data-slug="${escapeHtml(action.targetSlug || "")}" aria-haspopup="dialog"><span class="mod-pill-inner">${badgeFor(action.target)}<span class="user-link-name">${highlightSearchText(action.target, state.search)}</span></span></button></td>
        <td><span class="mod-pill"><span class="mod-pill-inner">${modName ? badgeFor(modName) : ""}${escapeHtml(modName || t("dash"))}</span></span></td>
        <td class="col-message" title="${escapeHtml(messageText)}">${highlightSearchText(messageText, state.search)}</td>
        <td>${escapeHtml(formatDuration(action))}</td>
        <td><span class="status-pill ${statusClass(status)}">${escapeHtml(statusLabel(status))}</span></td>
      </tr>`;
      })
      .join("");
    ui.emptyLog.textContent = t("empty");
    ui.emptyLog.classList.toggle("hidden", rows.length > 0);
    if (focused) {
      findUserLink(focused)?.focus({ preventScroll: true });
    }
  }

  function findUserLink(username) {
    return ui.logBody.querySelector(`.user-link[data-user="${CSS.escape(username)}"]`);
  }

  function renderChannelLine() {
    const verify = state.channelVerified
      ? `<span class="channel-verify" role="img" aria-label="Verified"></span>`
      : "";
    ui.channelLine.innerHTML = `${escapeHtml(t("channel"))}: ${verify}<strong>${escapeHtml(state.channel)}</strong>`;
  }

  function applyI18n() {
    document.documentElement.lang = state.lang;
    document.documentElement.dir = KickModLang.LANGUAGES.find((item) => item.code === state.lang)?.rtl ? "rtl" : "ltr";
    ui.pageTitle.textContent = t("pageTitle");
    ui.brandSubtitle.textContent = t("brandSubtitle");
    document.title = t("fullName");
    renderChannelLine();
    const byMode = (all, ban, timeout) => t({ all, ban, timeout }[state.statMode]);
    ui.statTotalLabel.textContent = byMode("statTotalActions", "statTotalBans", "statTotalTimeouts");
    ui.statModsLabel.textContent = t("statMods");
    ui.statModsHint.textContent = byMode("statModsHintAll", "statModsHintBans", "statModsHint");
    ui.statAvgLabel.textContent = t("statAvg");
    ui.statAvgHint.textContent = byMode("statAvgHintAll", "statAvgHintBans", "statAvgHint");
    ui.statBestLabel.textContent = t("statBest");
    ui.toggleAll.textContent = t("toggleAll");
    ui.toggleBans.textContent = t("toggleBans");
    ui.toggleTimeouts.textContent = t("toggleTimeouts");
    ui.chartTitle.textContent = t("chartTitle");
    ui.activityChart.setAttribute("aria-label", t("chartTitle"));
    ui.toggleAll.parentElement.setAttribute("aria-label", t("statTotalActions"));
    buildChartLegend();
    ui.modsChartTitle.textContent = t("modsChartTitle");
    ui.modsChartLegend.textContent = byMode("modsLegendAll", "modsLegendBans", "modsLegend");
    ui.logTitleText.textContent = t("logTitle");
    ui.searchInput.placeholder = t("searchPlaceholder");
    ui.searchInput.setAttribute("aria-label", t("searchPlaceholder"));
    ui.exportBtnText.textContent = t("export");
    ui.exportClipboardBtn.textContent = t("exportClipboard");
    ui.exportTxtBtn.textContent = t("exportTxt");
    ui.closePlayerBtn.setAttribute("aria-label", t("close"));
    ui.playerLiveBadge.textContent = t("liveBadge");
    ui.playerKickLink.textContent = t("openOnKick");
    ui.thDate.textContent = t(state.statMode === "all" ? "thDateAll" : "thDate");
    ui.thNickname.textContent = t("thNickname");
    ui.thModerator.textContent = t("thModerator");
    ui.thMessage.textContent = t("thMessage");
    ui.thDuration.textContent = t("thDuration");
    KickModUserCard.render();
    ui.thStatus.textContent = t("thStatus");
    ui.sessionMessagesLine.innerHTML = `${escapeHtml(t("sessionMessages"))} <strong id="msgCount">${state.messageCount}</strong>`;
    ui.uniqueChattersLine.innerHTML = `${escapeHtml(t("uniqueChatters"))} <strong id="chatterCount">${state.uniqueChatters}</strong>`;
    ui.openPlayerBtn.textContent = t("openPlayer");
    ui.switchChannelBtn.textContent = t("switchChannel");
    ui.switchModalTitle.textContent = t("switchTitle");
    ui.switchCancelBtn.textContent = t("switchCancel");
    ui.switchConfirmBtn.textContent = t("switchConfirm");
    ui.switchChannelInput.placeholder = t("switchPlaceholder");
    ui.switchChannelInput.setAttribute("aria-label", t("switchTitle"));
    [[ui.toggleAll, "all"], [ui.toggleBans, "ban"], [ui.toggleTimeouts, "timeout"]].forEach(([btn, mode]) => {
      btn.classList.toggle("active", state.statMode === mode);
      btn.setAttribute("aria-pressed", String(state.statMode === mode));
    });
    ui.langDropdown.querySelector(".custom-select-trigger").setAttribute("aria-label", t("language"));
    ui.sortDropdown.sync();
    ui.langDropdown.sync();
  }

  function updateSessionFooter() {
    const elapsed = Date.now() - state.sessionStartedAt;
    ui.sessionTimeLine.innerHTML = `${escapeHtml(t("sessionTime"))} <strong>${escapeHtml(formatSessionTime(elapsed))}</strong>`;
    const msgEl = document.getElementById("msgCount");
    if (msgEl) {
      msgEl.textContent = String(state.messageCount);
    }
    const chatterEl = document.getElementById("chatterCount");
    if (chatterEl) {
      chatterEl.textContent = String(state.uniqueChatters);
    }
  }

  function updateConnectionBadge() {
    const map = {
      connected: ["badge-ok", t("connected")],
      connecting: ["badge-warn", t("connecting")],
      reconnecting: ["badge-warn", t("reconnecting")],
      channel_not_found: ["badge-warn", t("channelNotFound")]
    };
    const [cls, label] = map[state.connection] || map.connecting;
    ui.connectionBadge.className = `badge ${cls}`;
    ui.connectionBadge.dataset.connected = map.connected[1];
    ui.connectionBadge.firstElementChild.textContent = label;
  }

  function renderStatCards(stats) {
    ui.statTotalValue.textContent = String(stats.total);
    ui.statModsValue.textContent = String(stats.modCount);
    ui.statAvgValue.textContent = stats.avg;
    ui.statBestValue.textContent = String(stats.bestCount);
    ui.statBestHint.textContent = stats.bestName;
    ui.statTotalHint.textContent =
      state.statMode === "all" ? t("statBreakdown", { b: stats.bans, m: stats.timeouts }) : t("statForSession");
  }

  function render() {
    applyI18n();
    updateConnectionBadge();
    updateSessionFooter();

    const stats = computeStats();
    renderStatCards(stats);

    drawActivityChart();
    renderModeratorBars(stats.modList);
    renderLog();
  }

  function applyData(data) {
    if (!data) {
      return;
    }
    state.actions = data.actions || [];
    state.deletions = data.deletions || [];
    state.messageCount = data.messageCount || 0;
    state.uniqueChatters = data.uniqueChatters || 0;
    state.minuteBuckets = data.minuteBuckets || [];
    state.topWords = data.topWords || [];
    state.revision = data.revision || 0;
    // the badge reflects the real socket, not just a found channel
    if (state.connection !== "channel_not_found" && data.connection && data.connection !== "idle") {
      state.connection = data.connection;
    }
    if (data.startedAt) {
      state.sessionStartedAt = data.startedAt;
    }
  }

  function applyLiveData(data, options = {}) {
    applyData(data);
    updateConnectionBadge();
    updateSessionFooter();

    const stats = computeStats();
    renderStatCards(stats);

    drawActivityChart();
    renderModeratorBars(stats.modList);

    if (options.full || logSignature() !== state.logSignature) {
      renderLog();
    }
  }

  function refreshData(full = false) {
    const data = KickModTracker.getChannelData(state.channel);
    if (full) {
      applyData(data);
      render();
    } else {
      applyLiveData(data);
    }
  }

  // busy chats emit many events a second: redraw at most four times a second
  let refreshQueued = false;
  function queueRefresh() {
    if (refreshQueued) {
      return;
    }
    refreshQueued = true;
    setTimeout(() => {
      refreshQueued = false;
      refreshData(false);
    }, 250);
  }

  function resetPlayerToDefault() {
    const dock = ui.playerDock;
    if (!dock) {
      return;
    }
    dock.style.left = "";
    dock.style.top = "";
    dock.style.right = "20px";
    dock.style.bottom = "138px";
    dock.classList.remove("is-positioned");
  }

  function showPlayerToast(text) {
    const toast = ui.playerToast;
    if (!toast) {
      return;
    }
    toast.textContent = text;
    toast.classList.remove("hidden");
    if (state.playerToastTimer) {
      clearTimeout(state.playerToastTimer);
    }
    state.playerToastTimer = setTimeout(() => {
      toast.classList.add("hidden");
      state.playerToastTimer = null;
    }, 3500);
  }

  function isPlayerOpen() {
    return ui.playerDock && !ui.playerDock.classList.contains("hidden");
  }

  function stopStreamWatch() {
    if (state.playerWatchTimer) {
      clearInterval(state.playerWatchTimer);
      state.playerWatchTimer = null;
    }
  }

  function updatePlayerTitle() {
    const verify = state.channelVerified
      ? `<span class="channel-verify verify-badge--sm" role="img" aria-label="Verified"></span>`
      : "";
    ui.playerDockTitle.innerHTML = `${verify}<span>${escapeHtml(state.channel)}</span>`;
    const count = state.viewerCount == null ? null : formatViewerCount(state.viewerCount);
    ui.playerOnline.textContent = `${t("playerOnline")}: ${count ?? t("dash")}`;
  }

  function fetchLiveInfo() {
    return new Promise((resolve) => {
      chrome.runtime.sendMessage({ type: "KICKMOD_GET_LIVE_INFO", channel: state.channel }, resolve);
    });
  }

  function applyLiveInfo(res) {
    state.viewerCount = res?.ok ? res.viewerCount : null;
    if (res?.ok && typeof res.verified === "boolean") {
      state.channelVerified = res.verified;
    }
    updatePlayerTitle();
  }

  function startStreamWatch() {
    stopStreamWatch();
    state.playerWatchTimer = setInterval(async () => {
      const res = await fetchLiveInfo();
      if (!isPlayerOpen()) {
        stopStreamWatch();
        return;
      }
      // a failed request keeps the player; only a confirmed offline closes it
      if (res?.ok && !res.live) {
        closePlayer();
        showPlayerToast(t("playerNotStarted"));
        return;
      }
      applyLiveInfo(res);
    }, 10000);
  }

  function closePlayer() {
    const dock = ui.playerDock;
    if (!dock) {
      return;
    }
    stopStreamWatch();
    dock.classList.add("hidden");
    dock.setAttribute("aria-hidden", "true");
    dock.classList.remove("is-dragging");
    ui.playerFrame.src = "about:blank";
    resetPlayerToDefault();
  }

  async function openPlayer() {
    const dock = ui.playerDock;
    if (!dock) {
      return;
    }

    const res = await fetchLiveInfo();
    if (!res?.ok) {
      showPlayerToast(t("playerNoUrl"));
      return;
    }
    if (!res.live) {
      showPlayerToast(t("playerNotStarted"));
      return;
    }

    resetPlayerToDefault();
    dock.classList.remove("hidden");
    dock.setAttribute("aria-hidden", "false");
    const slug = encodeURIComponent(state.channel);
    ui.playerFrame.src = `https://player.kick.com/${slug}`;
    ui.playerKickLink.href = `https://kick.com/${slug}`;
    applyLiveInfo(res);
    startStreamWatch();
  }

  function initPlayerDrag() {
    const dock = ui.playerDock;
    const handle = ui.playerDockDrag;
    if (!dock || !handle || handle._kickmodDragBound) {
      return;
    }
    handle._kickmodDragBound = true;

    let dragging = false;
    let offsetX = 0;
    let offsetY = 0;

    const onMove = (clientX, clientY) => {
      const w = dock.offsetWidth;
      const h = dock.offsetHeight;
      const left = Math.max(8, Math.min(window.innerWidth - w - 8, clientX - offsetX));
      const top = Math.max(8, Math.min(window.innerHeight - h - 8, clientY - offsetY));
      dock.style.left = `${left}px`;
      dock.style.top = `${top}px`;
      dock.style.right = "auto";
      dock.style.bottom = "auto";
      dock.classList.add("is-positioned");
    };

    const endDrag = () => {
      if (!dragging) {
        return;
      }
      dragging = false;
      dock.classList.remove("is-dragging");
    };

    handle.addEventListener("mousedown", (e) => {
      if (e.button !== 0 || e.target.closest("button, a")) {
        return;
      }
      dragging = true;
      dock.classList.add("is-dragging");
      const rect = dock.getBoundingClientRect();
      offsetX = e.clientX - rect.left;
      offsetY = e.clientY - rect.top;
      e.preventDefault();
    });

    document.addEventListener("mousemove", (e) => {
      if (!dragging) {
        return;
      }
      onMove(e.clientX, e.clientY);
    });

    document.addEventListener("mouseup", endDrag);

    handle.addEventListener(
      "touchstart",
      (e) => {
        if (e.target.closest("button, a")) {
          return;
        }
        const touch = e.touches[0];
        dragging = true;
        dock.classList.add("is-dragging");
        const rect = dock.getBoundingClientRect();
        offsetX = touch.clientX - rect.left;
        offsetY = touch.clientY - rect.top;
      },
      { passive: true }
    );

    document.addEventListener(
      "touchmove",
      (e) => {
        if (!dragging) {
          return;
        }
        const touch = e.touches[0];
        onMove(touch.clientX, touch.clientY);
      },
      { passive: true }
    );

    document.addEventListener("touchend", endDrag);
  }

  async function togglePlayer() {
    if (isPlayerOpen()) {
      closePlayer();
      return;
    }
    await openPlayer();
  }

  /** Nicknames from the filtered log, one entry each, without lifted bans. */
  function getExportNames() {
    return [
      ...new Set(
        getFilteredLogActions()
          .filter((a) => !a.unbannedAt && a.actionType !== "delete")
          .map((a) => a.target)
          .filter(Boolean)
      )
    ];
  }

  function setExportOpen(open) {
    ui.exportMenu.classList.toggle("open", open);
    ui.exportBtn.setAttribute("aria-expanded", String(open));
  }

  async function exportToClipboard() {
    setExportOpen(false);
    const names = getExportNames();
    if (!names.length) {
      showPlayerToast(t("exportEmpty"));
      return;
    }
    try {
      await navigator.clipboard.writeText(names.join(", "));
      showPlayerToast(t("exportCopied", { n: names.length }));
    } catch {
      showPlayerToast(t("copyFailed"));
    }
  }

  function exportToTxt() {
    setExportOpen(false);
    const names = getExportNames();
    if (!names.length) {
      showPlayerToast(t("exportEmpty"));
      return;
    }
    const now = new Date();
    const date = [now.getFullYear(), now.getMonth() + 1, now.getDate()]
      .map((part) => String(part).padStart(2, "0"))
      .join("-");
    const url = URL.createObjectURL(new Blob([names.join("\r\n") + "\r\n"], { type: "text/plain;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `kickmod_${state.channel}_${date}.txt`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showPlayerToast(t("exportSaved", { n: names.length }));
  }

  async function switchToChannel(raw) {
    const slug = normalizeKey(raw);
    if (!isLatinSlug(slug)) {
      ui.switchChannelError.textContent = t("switchInvalid");
      ui.switchChannelError.classList.remove("hidden");
      return;
    }
    const valid = await new Promise((resolve) => {
      chrome.runtime.sendMessage({ type: "KICKMOD_VALIDATE_CHANNEL", channel: slug }, resolve);
    });
    if (!valid?.ok) {
      ui.switchChannelError.textContent = t("switchNotFound");
      ui.switchChannelError.classList.remove("hidden");
      return;
    }
    location.href = `${chrome.runtime.getURL("pages/kick-statistics.html")}?channel=${encodeURIComponent(slug)}`;
  }

  /** A session is being collected for a real channel, so closing the tab would lose data. */
  function isSessionActive() {
    return Boolean(state.channel) && state.connection !== "channel_not_found";
  }

  // Chrome shows its "Leave site?" dialog once the user has clicked or typed in this tab.
  function armCloseGuard() {
    window.addEventListener("pagehide", () => {
      if (state.channel) {
        chrome.storage.local.remove(`kickmod:liveCounts:${state.channel}`);
      }
    });
    // registered before any await, so it is in place from the first moment
    window.addEventListener("beforeunload", (e) => {
      if (!isSessionActive()) {
        return;
      }
      e.preventDefault();
      e.returnValue = t("leaveConfirm");
    });
  }

  const RECENT_KEY = "kickmod:recent";
  let emailTimer = null;

  async function copyEmail() {
    let text = t("emailCopied");
    try {
      await navigator.clipboard.writeText("meiweif@proton.me");
    } catch {
      text = t("copyFailed");
    }
    ui.emailCopied.textContent = text;
    ui.emailCopied.classList.add("visible");
    clearTimeout(emailTimer);
    emailTimer = setTimeout(() => ui.emailCopied.classList.remove("visible"), 1800);
  }

  async function rememberChannel(channel) {
    const data = await chrome.storage.local.get(RECENT_KEY);
    const others = (data[RECENT_KEY] || []).filter((name) => name !== channel);
    await chrome.storage.local.set({ [RECENT_KEY]: [channel, ...others].slice(0, 12) });
  }

  /** The popup asks each open statistics tab for its numbers; only the addressed tab answers. */
  function answerPopup() {
    let tabId = null;
    chrome.tabs.getCurrent().then((tab) => {
      tabId = tab?.id ?? null;
    });
    chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
      if (message?.type !== "KICKMOD_STATS_STATUS" || message.tabId !== tabId) {
        return false;
      }
      const data = KickModTracker.getChannelData(state.channel);
      sendResponse({
        channel: state.channel,
        connected: data.connection === "connected",
        bans: data.actions.filter((a) => a.actionType === "ban").length,
        timeouts: data.actions.filter((a) => a.actionType === "timeout").length
      });
      return false;
    });
  }

  async function init() {
    state.channel = normalizeKey(new URLSearchParams(location.search).get("channel"));
    armCloseGuard();
    answerPopup();

    // Draw the whole page before the first await, so no frame ever shows placeholders.
    // localStorage is a synchronous copy of the language; chrome.storage stays the source of truth.
    const uiLang = chrome.i18n.getUILanguage().toLowerCase().slice(0, 2);
    const cached = localStorage.getItem(LANG_KEY);
    state.lang = I18N[cached] ? cached : I18N[uiLang] ? uiLang : "en";
    buildSelects();
    KickModUserCard.init({
      t,
      formatDate: (ts) =>
        new Intl.DateTimeFormat(LOCALES[state.lang] || "en-GB", { timeZone: tz, day: "numeric", month: "long", year: "numeric" }).format(new Date(ts)),
      formatNumber: (n) => formatViewerCount(n) ?? t("dash"),
      findTrigger: findUserLink,
      onProfile: (username, profile) => {
        if (profile.verified && !verifiedUsers.has(normalizeKey(username))) {
          verifiedUsers.add(normalizeKey(username));
          renderLog();
        }
      }
    });

    if (!state.channel) {
      state.connection = "channel_not_found";
    }
    render();
    // transitions are switched on only after the first complete frame
    requestAnimationFrame(() => requestAnimationFrame(() => document.documentElement.classList.remove("preload")));

    document.fonts.ready.then(drawActivityChart);
    const langData = await chrome.storage.local.get(LANG_KEY);
    if (I18N[langData[LANG_KEY]] && langData[LANG_KEY] !== state.lang) {
      state.lang = langData[LANG_KEY];
      render();
    }
    localStorage.setItem(LANG_KEY, state.lang);
    await KickModNetRules.ensure();

    if (!state.channel) {
      return;
    }

    const begun = KickModTracker.beginPageSession(state.channel);
    state.sessionStartedAt = begun.startedAt;
    KickModTracker.setUpdateListener(queueRefresh);
    const track = await KickModTracker.startTracking(state.channel);

    if (track?.ok) {
      state.connection = "connecting";
      rememberChannel(state.channel);
      state.channelVerified = Boolean(track.verified);
    } else if (track?.error === "channel_not_found") {
      state.connection = "channel_not_found";
    }

    refreshData(true);
    bindChartHover();
    initPlayerDrag();

    setInterval(() => refreshData(false), 2500);
    setInterval(() => {
      updateSessionFooter();
      if (!state.chartPoints.length) {
        drawActivityChart();
      }
    }, 1000);
  }

  ui.copyEmailBtn.addEventListener("click", copyEmail);
  ui.toggleAll.addEventListener("click", () => {
    state.statMode = "all";
    render();
  });
  ui.toggleBans.addEventListener("click", () => {
    state.statMode = "ban";
    render();
  });
  ui.toggleTimeouts.addEventListener("click", () => {
    state.statMode = "timeout";
    render();
  });
  ui.logBody.addEventListener("click", (e) => {
    const link = e.target.closest(".user-link");
    if (link) {
      KickModUserCard.open(link.dataset.user, link.dataset.slug, link);
    }
  });
  ui.searchInput.addEventListener("input", () => {
    state.search = ui.searchInput.value;
    renderLog();
  });
  ui.exportBtn.addEventListener("click", () => setExportOpen(!ui.exportMenu.classList.contains("open")));
  ui.exportClipboardBtn.addEventListener("click", exportToClipboard);
  ui.exportTxtBtn.addEventListener("click", exportToTxt);
  document.addEventListener("click", (e) => {
    if (!ui.exportMenu.contains(e.target)) {
      setExportOpen(false);
    }
  });
  ui.exportMenu.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      setExportOpen(false);
      ui.exportBtn.focus();
    }
  });
  ui.openPlayerBtn.addEventListener("click", togglePlayer);
  ui.closePlayerBtn?.addEventListener("click", () => closePlayer());
  function openSwitch() {
    document.querySelectorAll(".app, .bottom-bar").forEach((el) => { el.inert = true; });
    ui.switchModal.classList.remove("hidden");
    ui.switchModal.setAttribute("aria-hidden", "false");
    ui.switchChannelError.classList.add("hidden");
    ui.switchChannelInput.value = "";
    ui.switchChannelInput.focus();
  }
  ui.switchChannelBtn.addEventListener("click", openSwitch);
  function closeSwitch() {
    ui.switchModal.classList.add("hidden");
    ui.switchModal.setAttribute("aria-hidden", "true");
    document.querySelectorAll(".app, .bottom-bar").forEach((el) => { el.inert = false; });
    ui.switchChannelBtn.focus({ preventScroll: true });
  }
  ui.switchCancelBtn.addEventListener("click", closeSwitch);
  ui.switchModal.querySelector("[data-close]").addEventListener("click", closeSwitch);
  ui.switchModal.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeSwitch();
  });
  ui.switchChannelInput.addEventListener("input", () => {
    ui.switchChannelInput.value = ui.switchChannelInput.value.replace(/[^a-zA-Z0-9_.-]/g, "");
    ui.switchChannelError.classList.add("hidden");
  });
  ui.switchConfirmBtn.addEventListener("click", () => switchToChannel(ui.switchChannelInput.value));
  ui.switchChannelInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      switchToChannel(ui.switchChannelInput.value);
    }
  });
  window.addEventListener("resize", () => {
    drawActivityChart();
    hideChartTooltip();
  });
  init();
})();
