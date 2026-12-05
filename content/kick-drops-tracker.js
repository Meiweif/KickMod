/*
 * Drops widget: hovering Kick's Drops link (the Drops page or one of its tabs) shows the running
 * drop campaigns with what you can earn: reward pictures and names, minutes needed, a progress bar
 * and status for each reward, and the time left until the campaign ends. Kick's Events link has a
 * card of its own (kick-events-tracker.js); both cards are drawn by kick-hover-card.js.
 *
 * Kick's campaign list is public (fetched by the background page, no cookies). The viewer's own
 * progress is not: Kick's API serves it only with the login, which KickMod never uses. So progress
 * comes from two places:
 *  - counted: while a live stream plays in a tab, each minute counts for the campaigns of that
 *    stream's game (and, when a campaign names channels, only on those channels). Several tabs
 *    count a minute once.
 *  - synced: whenever Kick itself draws "249 hr 32 min to unlock" for a reward (its Drops panel),
 *    that text is read from the page, and the campaign's minutes become the reward's minutes
 *    less the time left. Counting goes on from there.
 * Stored under kickmod:dropsWatch.
 */
(() => {
  if (globalThis.__kickmodDropsTracker || !globalThis.KickModHoverCard) {
    return;
  }
  globalThis.__kickmodDropsTracker = true;

  const ON_KEY = "kickmod:dropsTracker";
  const WATCH_KEY = "kickmod:dropsWatch"; // { [campaignId]: { min, last, ends, synced? } }
  const SCAN_MS = 2000; // the page is read for "to unlock" at most this often
  // Kick's reward row, as it draws it in the Drops panel, and the same rows in its drops panels
  const UNLOCK_BOXES = "div.relative.space-y-2, #drops-panel div.space-y-2, [data-testid='drops-panel'] div.space-y-2";
  const UNLOCK_WORDS = /unlock|разблок|kilid|desbloq|odblok|解除|解锁|解鎖|فتح/i;
  const REWARD_ID = /reward-image\/([0-9a-z]{26})[-_.]/i;
  const LANG_KEY = "kickmod:lang";
  const TICK_MS = 60 * 1000;
  const MIN_GAP_MS = 50 * 1000; // a minute counted by another tab is not counted again
  const CHANNEL_TTL_MS = 3 * 60 * 1000;
  const CAMPAIGN_TTL_MS = 5 * 60 * 1000;
  const CDN = "https://ext.cdn.kick.com/";
  const DROPS_PAGE = "https://kick.com/drops";
  const LINK_CLASS = "a.group.inline-flex";

  const NOT_CHANNELS = new Set([
    "browse", "following", "categories", "category", "search", "settings", "dashboard",
    "subscriptions", "transactions", "clips", "videos", "auth", "login", "signup", "wallet",
    "drops", "events", "about", "help", "terms-of-service", "privacy-policy", "community-guidelines"
  ]);

  const TEXT = {
    en: {
      title: "Drops", watching: "Watching now", left: "{t} left", starts: "Starts in {t}", ended: "Ended",
      progress: "In progress", claimable: "Claimable", notStarted: "Not started", locked: "Locked",
      channels: "{n} channels only", anyChannel: "Any {game} stream", min: "{a} / {b} min",
      loading: "Loading campaigns…", empty: "No drop campaigns are running right now.", failed: "Could not load drops.",
      note: "Progress counts minutes watched in this browser and is corrected each time Kick shows your time to unlock (open the Drops panel in a chat). Kick's own count:",
      inventory: "Kick Drops", d: "d", h: "h", m: "m"
    },
    ru: {
      title: "Дропсы", watching: "Смотрите сейчас", left: "Осталось {t}", starts: "Начнётся через {t}", ended: "Завершена",
      progress: "В процессе", claimable: "Можно забрать", notStarted: "Не начато", locked: "Закрыто",
      channels: "Только {n} каналов", anyChannel: "Любой стрим {game}", min: "{a} / {b} мин",
      loading: "Загрузка кампаний…", empty: "Сейчас нет кампаний с дропсами.", failed: "Не удалось загрузить дропсы.",
      note: "Прогресс — минуты просмотра в этом браузере; он исправляется каждый раз, когда Kick показывает время до разблокировки (откройте панель дропсов в чате). Счёт Kick:",
      inventory: "Дропсы Kick", d: "д", h: "ч", m: "м"
    },
    tr: {
      title: "Drops", watching: "Şu an izleniyor", left: "{t} kaldı", starts: "{t} sonra başlar", ended: "Bitti",
      progress: "Devam ediyor", claimable: "Alınabilir", notStarted: "Başlamadı", locked: "Kilitli",
      channels: "Yalnızca {n} kanal", anyChannel: "Herhangi bir {game} yayını", min: "{a} / {b} dk",
      loading: "Kampanyalar yükleniyor…", empty: "Şu anda drop kampanyası yok.", failed: "Drops yüklenemedi.",
      note: "İlerleme bu tarayıcıda izlenen dakikalardır; Kick kilit açma süresini her gösterdiğinde düzeltilir (sohbette Drops panelini açın). Kick'in sayımı:",
      inventory: "Kick Drops", d: "g", h: "sa", m: "dk"
    },
    zh: {
      title: "掉宝", watching: "正在观看", left: "剩余 {t}", starts: "{t} 后开始", ended: "已结束",
      progress: "进行中", claimable: "可领取", notStarted: "未开始", locked: "未解锁",
      channels: "仅限 {n} 个频道", anyChannel: "任意 {game} 直播", min: "{a} / {b} 分钟",
      loading: "正在加载活动…", empty: "当前没有掉宝活动。", failed: "无法加载掉宝。",
      note: "进度为此浏览器中的观看分钟数，每当 Kick 显示解锁剩余时间时都会校正（在聊天中打开掉宝面板）。Kick 的数据：",
      inventory: "Kick 掉宝", d: "天", h: "时", m: "分"
    },
    ja: {
      title: "ドロップ", watching: "視聴中", left: "残り {t}", starts: "{t} 後に開始", ended: "終了",
      progress: "進行中", claimable: "受け取り可能", notStarted: "未開始", locked: "ロック中",
      channels: "{n} チャンネル限定", anyChannel: "{game} の配信ならどれでも", min: "{a} / {b} 分",
      loading: "キャンペーンを読み込み中…", empty: "現在ドロップキャンペーンはありません。", failed: "ドロップを読み込めませんでした。",
      note: "進捗はこのブラウザでの視聴分数で、Kick が解除までの時間を表示するたびに補正されます（チャットのドロップパネルを開く）。Kick の値：",
      inventory: "Kick ドロップ", d: "日", h: "時間", m: "分"
    },
    es: {
      title: "Drops", watching: "Viendo ahora", left: "Quedan {t}", starts: "Empieza en {t}", ended: "Terminada",
      progress: "En progreso", claimable: "Reclamable", notStarted: "Sin empezar", locked: "Bloqueado",
      channels: "Solo {n} canales", anyChannel: "Cualquier directo de {game}", min: "{a} / {b} min",
      loading: "Cargando campañas…", empty: "No hay campañas de drops ahora mismo.", failed: "No se pudieron cargar los drops.",
      note: "El progreso cuenta los minutos vistos en este navegador y se corrige cada vez que Kick muestra el tiempo para desbloquear (abre el panel de Drops del chat). El dato de Kick:",
      inventory: "Drops de Kick", d: "d", h: "h", m: "min"
    },
    ar: {
      title: "الدروبس", watching: "تشاهد الآن", left: "متبقٍ {t}", starts: "تبدأ بعد {t}", ended: "انتهت",
      progress: "قيد التقدم", claimable: "قابل للاستلام", notStarted: "لم يبدأ", locked: "مقفل",
      channels: "{n} قنوات فقط", anyChannel: "أي بث لـ {game}", min: "{a} / {b} د",
      loading: "جارٍ تحميل الحملات…", empty: "لا توجد حملات دروبس حاليًا.", failed: "تعذّر تحميل الدروبس.",
      note: "التقدم هو دقائق المشاهدة في هذا المتصفح، ويُصحَّح كلما عرض Kick الوقت المتبقي للفتح (افتح لوحة الدروبس في الدردشة). عدّ Kick:",
      inventory: "دروبس Kick", d: "ي", h: "س", m: "د"
    },
    pl: {
      title: "Dropy", watching: "Oglądasz teraz", left: "Zostało {t}", starts: "Start za {t}", ended: "Zakończona",
      progress: "W toku", claimable: "Do odebrania", notStarted: "Nie rozpoczęto", locked: "Zablokowane",
      channels: "Tylko {n} kanałów", anyChannel: "Dowolny stream {game}", min: "{a} / {b} min",
      loading: "Wczytywanie kampanii…", empty: "Brak trwających kampanii z dropami.", failed: "Nie udało się wczytać dropów.",
      note: "Postęp to minuty oglądania w tej przeglądarce, poprawiane za każdym razem, gdy Kick pokazuje czas do odblokowania (otwórz panel dropów w czacie). Licznik Kick:",
      inventory: "Dropy Kick", d: "d", h: "godz.", m: "min"
    }
  };

  const STYLE = `
    .camp { padding: 10px; border-radius: 10px; }
    .camp + .camp { border-top: 1px solid #24272c; border-radius: 0 0 10px 10px; }
    .camp.now { background: rgba(83,252,24,.06); }
    .ctop { display: flex; gap: 10px; align-items: center; }
    .logo { flex: none; width: 34px; height: 34px; border-radius: 8px; object-fit: cover; background: #24272c; }
    .cname { min-width: 0; flex: 1; }
    .cname b { display: block; overflow: hidden; color: #fff; font-weight: 700; white-space: nowrap; text-overflow: ellipsis; }
    .cname small { display: block; overflow: hidden; color: #8b9199; font-size: 12px; white-space: nowrap; text-overflow: ellipsis; }
    .chip.synced { background: rgba(83,252,24,.08); color: #9be77a; }
    .reward { display: flex; gap: 10px; align-items: center; margin-top: 8px; }
    .rimg { flex: none; width: 44px; height: 44px; border-radius: 8px; object-fit: contain; background: #0f1113; border: 1px solid #24272c; }
    .rbody { min-width: 0; flex: 1; }
    .rline { display: flex; gap: 6px; align-items: baseline; justify-content: space-between; }
    .rname {
      overflow: hidden; font-weight: 600; line-height: 16px;
      display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2;
    }
    .state { flex: none; font-size: 11px; font-weight: 700; color: #8b9199; }
    .state.progress { color: #e8eaed; }
    .state.claimable { color: #53fc18; }
    .state.locked { color: #6b7077; }
    .bar { height: 6px; margin: 4px 0 2px; border-radius: 9999px; background: #2a2e34; overflow: hidden; }
    .fill { height: 100%; border-radius: inherit; background: #53fc18; transition: width .3s ease; }
    .fill.locked { background: #4a4f57; }
    .mins { color: #8b9199; font-size: 11px; font-variant-numeric: tabular-nums; }
  `;

  let enabled = true;
  let lang = "en";
  let watch = {};
  let campaigns = null; // [] once loaded
  let campaignsAt = 0;
  let campaignsFailed = false;
  let loading = null;
  let channelInfo = null; // { slug, live, category, at }

  const alive = () => Boolean(globalThis.chrome?.runtime?.id);
  const tr = (key, vars) =>
    String((TEXT[lang] || TEXT.en)[key] ?? TEXT.en[key]).replace(/\{(\w+)\}/g, (_, name) => vars?.[name] ?? "");
  const resolveLang = (code) => {
    if (globalThis.KickModLang?.resolve) {
      const found = globalThis.KickModLang.resolve(code);
      return TEXT[found] ? found : "en";
    }
    const short = String(code || "").toLowerCase().slice(0, 2);
    return TEXT[short] ? short : "en";
  };
  const send = (message) =>
    alive() ? chrome.runtime.sendMessage(message).catch(() => null) : Promise.resolve(null);
  const imageUrl = (path) => (!path ? "" : /^https?:\/\//.test(path) ? path : CDN + path.replace(/^\/+/, ""));

  const { make } = KickModHoverCard;

  function duration(ms) {
    const minutes = Math.max(1, Math.round(ms / 60000));
    const days = Math.floor(minutes / 1440);
    const hours = Math.floor((minutes % 1440) / 60);
    const mins = minutes % 60;
    const unit = (value, key) => `${value}${tr(key)}`;
    if (days > 0) {
      return hours ? `${unit(days, "d")} ${unit(hours, "h")}` : unit(days, "d");
    }
    if (hours > 0) {
      return mins ? `${unit(hours, "h")} ${unit(mins, "m")}` : unit(hours, "h");
    }
    return unit(mins, "m");
  }

  // ---- data ----

  function loadCampaigns(force) {
    if (!force && campaigns && Date.now() - campaignsAt < CAMPAIGN_TTL_MS) {
      return Promise.resolve(campaigns);
    }
    loading ||= send({ type: "KICKMOD_DROPS_CAMPAIGNS" }).then((answer) => {
      loading = null;
      if (answer?.ok && Array.isArray(answer.campaigns)) {
        campaigns = answer.campaigns;
        campaignsAt = Date.now();
        campaignsFailed = false;
      } else if (!campaigns) {
        campaignsFailed = true;
      }
      return campaigns;
    });
    return loading;
  }

  function currentChannel() {
    if (location.hostname !== "kick.com") {
      return "";
    }
    const parts = location.pathname.split("/").filter(Boolean);
    // a live stream is the channel's own page: /slug (VODs and clips do not count for drops)
    if (parts.length !== 1 || NOT_CHANNELS.has(parts[0].toLowerCase())) {
      return "";
    }
    return parts[0].toLowerCase();
  }

  async function channelNow() {
    const slug = currentChannel();
    if (!slug) {
      return null;
    }
    if (channelInfo?.slug === slug && Date.now() - channelInfo.at < CHANNEL_TTL_MS) {
      return channelInfo;
    }
    const answer = await send({ type: "KICKMOD_DROPS_CHANNEL", channel: slug });
    if (!answer?.ok) {
      return null;
    }
    channelInfo = { slug, live: answer.live, category: answer.category, at: Date.now() };
    return channelInfo;
  }

  const running = (campaign, now = Date.now()) => campaign.startsAt <= now && campaign.endsAt > now;
  const counts = (campaign, info) =>
    Boolean(info?.live && info.category) &&
    campaign.category.slug === info.category &&
    (campaign.channels.length === 0 || campaign.channels.includes(info.slug));

  const isPlaying = () =>
    [...document.querySelectorAll("video")].some((video) => !video.paused && !video.ended && video.readyState > 2);

  /** Once a minute: if a live stream is playing here, count the minute for its campaigns. */
  async function tick() {
    if (!enabled || !alive() || !currentChannel() || !isPlaying()) {
      return;
    }
    const [info, list] = await Promise.all([channelNow(), loadCampaigns()]);
    const now = Date.now();
    const matching = (list || []).filter((campaign) => running(campaign, now) && counts(campaign, info));
    if (!matching.length) {
      return;
    }
    const stored = (await chrome.storage.local.get(WATCH_KEY).catch(() => ({})))[WATCH_KEY];
    const next = stored && typeof stored === "object" ? { ...stored } : {};
    let changed = false;
    for (const campaign of matching) {
      const entry = next[campaign.id] || { min: 0, last: 0, ends: campaign.endsAt };
      if (now - entry.last >= MIN_GAP_MS) {
        next[campaign.id] = { ...entry, min: entry.min + 1, last: now, ends: campaign.endsAt };
        changed = true;
      }
    }
    // forget campaigns that have ended
    for (const [id, entry] of Object.entries(next)) {
      if (!entry || entry.ends < now) {
        delete next[id];
        changed = true;
      }
    }
    if (changed) {
      await chrome.storage.local.set({ [WATCH_KEY]: next }).catch(() => {});
    }
  }

  // ---- "to unlock" sync ----

  // "249 hr 32 min", "2 d 3 h", "45m", "249 ч 32 мин", "12 小时 5 分钟"... in minutes
  const DURATION =
    /(\d+)\s*(days?|d|дн(?:ей|я)?|д|天|日|gün|g|días?|dni|dzień|يوم|أيام|hours?|hrs?|h|час(?:а|ов)?|ч|小时|小時|時間|saat|sa|horas?|godz\.?|ساعة|ساعات|minutes?|mins?|m|минут[аы]?|мин|м|分钟|分鐘|分|dakika|dk|minutos?|min\.?|دقيقة|دقائق)(?![\p{L}])/giu;
  const DAY = /^(days?|d|дн|дня|дней|д|天|日|gün|g|días?|dni|dzień|يوم|أيام)$/i;
  const HOUR = /^(hours?|hrs?|h|час|часа|часов|ч|小时|小時|時間|saat|sa|horas?|godz\.?|ساعة|ساعات)$/i;

  function parseRemaining(text) {
    let total = 0;
    let found = false;
    for (const [, value, unit] of text.matchAll(DURATION)) {
      found = true;
      total += Number(value) * (DAY.test(unit) ? 1440 : HOUR.test(unit) ? 60 : 1);
    }
    return found ? total : null;
  }

  /** The campaign reward a row of Kick's is about: by its picture first, else by its name. */
  function rewardOf(box, list) {
    const byId = new Map();
    const byName = [];
    for (const campaign of list) {
      for (const reward of campaign.rewards) {
        byId.set(reward.id.toLowerCase(), { campaign, reward });
        if (reward.name.length >= 3) {
          byName.push({ campaign, reward });
        }
      }
    }
    // the picture may sit beside the text rather than inside it: look a few levels up
    let scope = box;
    for (let depth = 0; scope && depth < 4; depth += 1, scope = scope.parentElement) {
      for (const img of scope.querySelectorAll("img")) {
        const id = (img.currentSrc || img.src || "").match(REWARD_ID)?.[1];
        if (id && byId.has(id.toLowerCase())) {
          return byId.get(id.toLowerCase());
        }
      }
      const text = scope.textContent || "";
      if (text.length > 600) {
        break;
      }
      const named = byName.filter(({ reward }) => text.includes(reward.name)).sort((a, b) => b.reward.name.length - a.reward.name.length);
      if (named.length) {
        return named[0];
      }
    }
    return null;
  }

  let scanTimer = 0;
  let scanObserver = null;

  async function scan() {
    scanTimer = 0;
    if (!enabled || !alive()) {
      return;
    }
    const rows = [...document.querySelectorAll(UNLOCK_BOXES)]
      .map((box) => ({ box, text: box.textContent || "" }))
      .filter(({ text }) => text.length < 400 && UNLOCK_WORDS.test(text));
    if (!rows.length) {
      return;
    }
    const list = await loadCampaigns();
    if (!list?.length) {
      return;
    }
    const found = new Map(); // campaignId -> minutes watched, as Kick has it
    for (const { box } of rows) {
      // the smallest part that says both the time and "unlock": a row may also name other hours
      let left = null;
      let shortest = Infinity;
      for (const part of [box, ...box.querySelectorAll("*")]) {
        const text = part.textContent || "";
        if (text.length < shortest && UNLOCK_WORDS.test(text)) {
          const minutes = parseRemaining(text);
          if (minutes != null) {
            left = minutes;
            shortest = text.length;
          }
        }
      }
      const match = left == null ? null : rewardOf(box, list);
      if (!match) {
        continue;
      }
      const watched = Math.max(0, match.reward.minutes - left);
      // several rewards of one campaign: they all say the same, keep the largest reading
      found.set(match.campaign.id, Math.max(found.get(match.campaign.id) ?? 0, watched));
    }
    if (!found.size) {
      return;
    }
    const stored = (await chrome.storage.local.get(WATCH_KEY).catch(() => ({})))[WATCH_KEY];
    const next = stored && typeof stored === "object" ? { ...stored } : {};
    const now = Date.now();
    let changed = false;
    for (const [id, minutes] of found) {
      const campaign = list.find((item) => item.id === id);
      const entry = next[id];
      if (entry && entry.min === minutes && entry.synced) {
        continue;
      }
      // Kick's own number replaces the count; `last` stays, so the minute ticker is not reset
      next[id] = { min: minutes, last: entry?.last || 0, ends: campaign.endsAt, synced: now };
      changed = true;
    }
    if (changed) {
      await chrome.storage.local.set({ [WATCH_KEY]: next }).catch(() => {});
    }
  }

  function watchPage(on) {
    if (on && !scanObserver && document.body) {
      // only a timer is set here: chat makes many changes a second
      scanObserver = new MutationObserver(() => {
        scanTimer ||= setTimeout(() => scan().catch(() => {}), SCAN_MS);
      });
      scanObserver.observe(document.body, { childList: true, subtree: true, characterData: true });
      scanTimer ||= setTimeout(() => scan().catch(() => {}), SCAN_MS);
    } else if (!on && scanObserver) {
      scanObserver.disconnect();
      scanObserver = null;
      clearTimeout(scanTimer);
      scanTimer = 0;
    }
  }

  // ---- card ----

  function rewardRow(reward, minutes, campaign, now) {
    const row = make("div", "reward");
    const img = make("img", "rimg");
    img.alt = "";
    img.loading = "lazy";
    img.decoding = "async";
    img.referrerPolicy = "no-referrer";
    img.src = imageUrl(reward.image);
    img.addEventListener("error", () => (img.style.visibility = "hidden"), { once: true });

    const need = Math.max(1, reward.minutes);
    const got = Math.min(minutes, need);
    const upcoming = campaign.startsAt > now;
    const state = upcoming ? "locked" : got >= need ? "claimable" : got > 0 ? "progress" : "notStarted";

    const body = make("div", "rbody");
    const name = make("div", "rname", reward.name);
    name.title = reward.name;
    const line = make("div", "rline");
    line.append(make("span", "mins", tr("min", { a: got, b: reward.minutes })), make("span", `state ${state}`, tr(state)));
    const bar = make("div", "bar");
    bar.setAttribute("role", "progressbar");
    bar.setAttribute("aria-valuemin", "0");
    bar.setAttribute("aria-valuemax", String(need));
    bar.setAttribute("aria-valuenow", String(got));
    const fill = make("div", upcoming ? "fill locked" : "fill");
    fill.style.width = `${Math.round((got / need) * 100)}%`;
    bar.append(fill);
    body.append(name, bar, line);
    row.append(img, body);
    return row;
  }

  function campaignBlock(campaign, info, now) {
    const block = make("article", "camp");
    const top = make("div", "ctop");
    const logo = make("img", "logo");
    logo.alt = "";
    logo.referrerPolicy = "no-referrer";
    logo.src = imageUrl(campaign.organization.logo || campaign.category.image);
    logo.addEventListener("error", () => (logo.style.visibility = "hidden"), { once: true });
    const name = make("div", "cname");
    const title = make("b", null, campaign.name);
    title.title = campaign.name;
    name.append(title, make("small", null, [campaign.category.name, campaign.organization.name].filter(Boolean).join(" · ")));
    top.append(logo, name);

    const chips = make("div", "chips");
    const left = campaign.endsAt - now;
    if (campaign.startsAt > now) {
      chips.append(make("span", "chip time", tr("starts", { t: duration(campaign.startsAt - now) })));
    } else {
      chips.append(make("span", left < 24 * 3600 * 1000 ? "chip time soon" : "chip time", tr("left", { t: duration(left) })));
    }
    chips.append(
      make(
        "span",
        "chip",
        campaign.channels.length ? tr("channels", { n: campaign.channels.length }) : tr("anyChannel", { game: campaign.category.name })
      )
    );
    if (running(campaign, now) && counts(campaign, info)) {
      block.classList.add("now");
      chips.append(make("span", "chip live", tr("watching")));
    }
    if (watch[campaign.id]?.synced) {
      const synced = make("span", "chip synced", tr("synced"));
      synced.title = new Date(watch[campaign.id].synced).toLocaleString(lang);
      chips.append(synced);
    }

    const minutes = watch[campaign.id]?.min || 0;
    const rewards = [...campaign.rewards].sort((a, b) => a.minutes - b.minutes);
    block.append(top, chips, ...rewards.map((reward) => rewardRow(reward, minutes, campaign, now)));
    return block;
  }

  function render(card) {
    const now = Date.now();
    const info = channelInfo?.slug === currentChannel() ? channelInfo : null;
    card.element.dir = lang === "ar" ? "rtl" : "ltr";
    card.title.textContent = tr("title");
    card.element.setAttribute("aria-label", tr("title"));

    const list = (campaigns || []).filter((campaign) => campaign.endsAt > now);
    card.count.textContent = campaigns ? String(list.length) : "";
    card.count.hidden = !campaigns;
    if (!campaigns) {
      card.list.replaceChildren(make("p", "msg", campaignsFailed ? tr("failed") : tr("loading")));
    } else if (!list.length) {
      card.list.replaceChildren(make("p", "msg", tr("empty")));
    } else {
      // the stream being watched first, then running before upcoming, then the soonest to end
      const rank = (campaign) => (running(campaign, now) && counts(campaign, info) ? 0 : running(campaign, now) ? 1 : 2);
      list.sort((a, b) => rank(a) - rank(b) || a.endsAt - b.endsAt);
      // re-drawn when progress changes: keep the reader's place
      const scrolled = card.list.scrollTop;
      card.list.replaceChildren(...list.map((campaign) => campaignBlock(campaign, info, now)));
      card.list.scrollTop = scrolled;
    }

    const more = make("a", null, tr("inventory"));
    more.href = DROPS_PAGE;
    card.foot.replaceChildren(document.createTextNode(`${tr("note")} `), more);
    card.place();
  }

  /**
   * Kick's Drops links: the Drops page and its tabs (/drops, /drops/inventory, ...), or the
   * sidebar-styled link that says "Drops". The Events link has its own card (kick-events-tracker.js).
   */
  const isDropsLink = (url, anchor) =>
    (url.hostname === "kick.com" && /^\/drops(\/[a-z-]*)?\/?$/i.test(url.pathname)) ||
    (anchor.matches(LINK_CLASS) && /^\s*drops\s*$/i.test(anchor.textContent));

  const hover = KickModHoverCard.attach({
    name: "drops",
    style: STYLE,
    matches: isDropsLink,
    enabled: () => enabled,
    onOpen(card) {
      render(card);
      // fresh data each time the card opens (cached for a few minutes)
      Promise.all([loadCampaigns(), channelNow()]).then(() => card.isOpen() && render(card));
    }
  });

  const redraw = () => {
    const card = hover.card();
    if (card?.isOpen()) {
      render(card);
    }
  };

  // a region-restricted / 403 page has nothing to watch: timer and scanner rest there
  // (kick-page-state.js), and start again on the next page
  const restricted = () => globalThis.KickModPageState?.blocked === true;
  let tickTimer = 0;

  function runTicks(want) {
    if (want && !tickTimer) {
      tickTimer = setInterval(() => tick().catch(() => {}), TICK_MS);
    } else if (!want && tickTimer) {
      clearInterval(tickTimer);
      tickTimer = 0;
    }
  }

  runTicks(!restricted());
  globalThis.KickModPageState?.onChange((blocked) => {
    runTicks(!blocked);
    watchPage(enabled && !blocked);
    if (blocked) {
      hover.close();
    }
  });

  if (!alive()) {
    return;
  }
  chrome.storage.local
    .get([ON_KEY, WATCH_KEY, LANG_KEY])
    .then((data) => {
      enabled = data[ON_KEY] !== false;
      watch = data[WATCH_KEY] && typeof data[WATCH_KEY] === "object" ? data[WATCH_KEY] : {};
      lang = resolveLang(data[LANG_KEY] || navigator.language);
      watchPage(enabled && !restricted());
    })
    .catch(() => {});
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local") {
      return;
    }
    if (changes[ON_KEY]) {
      enabled = changes[ON_KEY].newValue !== false;
      watchPage(enabled && !restricted());
      if (!enabled) {
        hover.close();
      }
    }
    if (changes[WATCH_KEY]) {
      const value = changes[WATCH_KEY].newValue;
      watch = value && typeof value === "object" ? value : {};
    }
    if (changes[LANG_KEY]) {
      lang = resolveLang(changes[LANG_KEY].newValue || navigator.language);
    }
    if (changes[WATCH_KEY] || changes[LANG_KEY]) {
      redraw();
    }
  });
})();
