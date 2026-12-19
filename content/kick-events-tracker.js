/*
 * Events widget: hovering Kick's "Events" link in the left sidebar (/events?source=sidebar) shows
 * Kick's live events: each event's name, game and time left, how many people watch it and on how
 * many streams, and the same two numbers for its whole game on Kick. Nothing personal is shown;
 * your drop rewards and their progress are the Drops link's card (kick-drops-tracker.js). Both
 * cards are drawn by kick-hover-card.js.
 *
 * Everything comes from Kick's public endpoints, through the background page, without cookies:
 * the live events list Kick's Events page uses, and per game its viewer total and its live list.
 * The last result is kept under kickmod:eventsCache, so the card opens with numbers at once and
 * fresh ones replace them every few minutes.
 */
(() => {
  try {
    if (localStorage.getItem("kickmod:off") === "1") {
      return; // KickMod is switched off in the popup (see kick-runtime-gate.js)
    }
  } catch {
    /* no page storage (sandboxed frame): run as usual */
  }
  if (globalThis.__kickmodEventsTracker || !globalThis.KickModHoverCard) {
    return;
  }
  globalThis.__kickmodEventsTracker = true;

  const ON_KEY = "kickmod:eventsTracker";
  const CACHE_KEY = "kickmod:eventsCache"; // { at, lang, events: [...], stats: { [categoryId]: {...} } }
  const LANG_KEY = "kickmod:lang";
  const FRESH_MS = 3 * 60 * 1000;
  const EVENTS_PAGE = "https://kick.com/events";
  const { make } = KickModHoverCard;

  const TEXT = {
    en: {
      title: "Events", watching: "{n} watching", streams: "{n} streams", game: "{game}", gameNums: "{v} viewers · {s} live",
      ends: "Ends in {t}", host: "by {name}", loading: "Loading events…", empty: "No events are live right now.",
      failed: "Could not load events.", note: "Live numbers from Kick, refreshed every 3 minutes.", all: "All events",
      d: "d", h: "h", m: "m"
    },
    ru: {
      title: "События", watching: "{n} смотрят", streams: "{n} трансляций", game: "{game}", gameNums: "{v} зрителей · {s} в эфире",
      ends: "Закончится через {t}", host: "от {name}", loading: "Загрузка событий…", empty: "Сейчас нет событий в эфире.",
      failed: "Не удалось загрузить события.", note: "Живые цифры Kick, обновляются каждые 3 минуты.", all: "Все события",
      d: "д", h: "ч", m: "м"
    },
    tr: {
      title: "Etkinlikler", watching: "{n} izliyor", streams: "{n} yayın", game: "{game}", gameNums: "{v} izleyici · {s} canlı",
      ends: "{t} sonra biter", host: "{name} tarafından", loading: "Etkinlikler yükleniyor…", empty: "Şu anda canlı etkinlik yok.",
      failed: "Etkinlikler yüklenemedi.", note: "Kick'ten canlı sayılar, 3 dakikada bir yenilenir.", all: "Tüm etkinlikler",
      d: "g", h: "sa", m: "dk"
    },
    zh: {
      title: "活动", watching: "{n} 人观看", streams: "{n} 个直播", game: "{game}", gameNums: "{v} 观众 · {s} 个直播",
      ends: "{t} 后结束", host: "由 {name} 主办", loading: "正在加载活动…", empty: "当前没有直播中的活动。",
      failed: "无法加载活动。", note: "来自 Kick 的实时数据，每 3 分钟刷新。", all: "全部活动",
      d: "天", h: "时", m: "分"
    },
    ja: {
      title: "イベント", watching: "{n} 人が視聴中", streams: "配信 {n}", game: "{game}", gameNums: "視聴者 {v} · 配信 {s}",
      ends: "{t} 後に終了", host: "主催 {name}", loading: "イベントを読み込み中…", empty: "現在ライブ中のイベントはありません。",
      failed: "イベントを読み込めませんでした。", note: "Kick のライブ数値、3 分ごとに更新。", all: "すべてのイベント",
      d: "日", h: "時間", m: "分"
    },
    es: {
      title: "Eventos", watching: "{n} viendo", streams: "{n} directos", game: "{game}", gameNums: "{v} espectadores · {s} en directo",
      ends: "Termina en {t}", host: "de {name}", loading: "Cargando eventos…", empty: "No hay eventos en directo ahora mismo.",
      failed: "No se pudieron cargar los eventos.", note: "Cifras en directo de Kick, cada 3 minutos.", all: "Todos los eventos",
      d: "d", h: "h", m: "min"
    },
    ar: {
      title: "الفعاليات", watching: "{n} يشاهدون", streams: "{n} بث", game: "{game}", gameNums: "{v} مشاهد · {s} بث مباشر",
      ends: "تنتهي بعد {t}", host: "من {name}", loading: "جارٍ تحميل الفعاليات…", empty: "لا توجد فعاليات مباشرة الآن.",
      failed: "تعذّر تحميل الفعاليات.", note: "أرقام مباشرة من Kick، تُحدَّث كل 3 دقائق.", all: "كل الفعاليات",
      d: "ي", h: "س", m: "د"
    },
    pl: {
      title: "Wydarzenia", watching: "{n} ogląda", streams: "{n} streamów", game: "{game}", gameNums: "{v} widzów · {s} na żywo",
      ends: "Koniec za {t}", host: "od {name}", loading: "Wczytywanie wydarzeń…", empty: "Brak wydarzeń na żywo.",
      failed: "Nie udało się wczytać wydarzeń.", note: "Liczby na żywo z Kick, odświeżane co 3 minuty.", all: "Wszystkie wydarzenia",
      d: "d", h: "godz.", m: "min"
    }
  };

  const STYLE = `
    .event { display: block; padding: 10px; border-radius: 10px; color: inherit; text-decoration: none; }
    .event:hover { background: #202328; }
    .event + .event { border-top: 1px solid #24272c; }
    .etop { display: flex; gap: 10px; align-items: center; }
    .thumb { flex: none; width: 64px; height: 36px; border-radius: 6px; object-fit: cover; background: #24272c; }
    .ename { min-width: 0; flex: 1; }
    .ename b { display: block; overflow: hidden; color: #fff; font-weight: 700; white-space: nowrap; text-overflow: ellipsis; }
    .ename small { display: block; overflow: hidden; color: #8b9199; font-size: 12px; white-space: nowrap; text-overflow: ellipsis; }
    .game {
      display: flex; justify-content: space-between; gap: 8px; margin-top: 8px; padding: 6px 8px;
      border-radius: 8px; background: #141619; font-size: 12px;
    }
    .game span:first-child { min-width: 0; overflow: hidden; color: #a9adb5; white-space: nowrap; text-overflow: ellipsis; }
    .game span:last-child { flex: none; color: #e8eaed; font-weight: 600; font-variant-numeric: tabular-nums; }
    .game.waiting span:last-child { color: #6b7077; }
  `;

  let enabled = true;
  let lang = "en";
  let cache = null; // what kickmod:eventsCache holds
  let failed = false;
  let loading = null;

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
  const compact = (value) => {
    try {
      return new Intl.NumberFormat(lang, { notation: "compact", maximumFractionDigits: 1 }).format(value);
    } catch {
      return String(value);
    }
  };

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

  const fresh = () => Boolean(cache && cache.lang === lang && Date.now() - cache.at < FRESH_MS);

  /** The events, then their games' numbers; each step is kept and drawn as it arrives. */
  function refresh(onStep) {
    if (fresh() || loading) {
      return loading || Promise.resolve();
    }
    loading = (async () => {
      const answer = await send({ type: "KICKMOD_EVENTS_LIST", lang });
      if (!answer?.ok || !Array.isArray(answer.events)) {
        failed = !cache;
        onStep();
        return;
      }
      failed = false;
      // the old numbers stay until the new ones come, for games still on the list
      cache = { at: Date.now(), lang, events: answer.events, stats: cache?.stats || {} };
      onStep();
      const games = new Map();
      answer.events.forEach((event) => event.category.id && games.set(event.category.id, { id: event.category.id, slug: event.category.slug }));
      const numbers = await send({ type: "KICKMOD_EVENTS_STATS", categories: [...games.values()] });
      if (numbers?.ok && numbers.stats) {
        cache = { ...cache, stats: numbers.stats };
      }
      onStep();
      await chrome.storage.local.set({ [CACHE_KEY]: cache }).catch(() => {});
    })().finally(() => {
      loading = null;
    });
    return loading;
  }

  // ---- card ----

  function eventBlock(event, now) {
    const block = make("a", "event");
    block.href = `${EVENTS_PAGE}/${encodeURIComponent(event.slug)}`;
    const top = make("div", "etop");
    const thumb = make("img", "thumb");
    thumb.alt = "";
    thumb.loading = "lazy";
    thumb.referrerPolicy = "no-referrer";
    thumb.src = event.image;
    thumb.addEventListener("error", () => (thumb.style.visibility = "hidden"), { once: true });
    const name = make("div", "ename");
    const title = make("b", null, event.title);
    title.title = event.title;
    const under = [event.category.name, event.host && tr("host", { name: event.host })].filter(Boolean).join(" · ");
    name.append(title, make("small", null, under));
    top.append(thumb, name);

    const chips = make("div", "chips");
    const watching = make("span", "chip live", tr("watching", { n: compact(event.viewers) }));
    watching.title = event.viewers.toLocaleString(lang);
    chips.append(watching, make("span", "chip", tr("streams", { n: compact(event.streams) })));
    if (event.endsAt > now) {
      const left = event.endsAt - now;
      chips.append(make("span", left < 24 * 3600 * 1000 ? "chip time soon" : "chip time", tr("ends", { t: duration(left) })));
    }

    block.append(top, chips);
    // the whole game on Kick, not only this event's streams
    if (event.category.id) {
      const numbers = cache?.stats?.[event.category.id];
      const game = make("div", numbers ? "game" : "game waiting");
      const values = numbers
        ? tr("gameNums", { v: compact(numbers.viewers), s: `${compact(numbers.streams)}${numbers.capped ? "+" : ""}` })
        : "…";
      game.append(make("span", null, tr("game", { game: event.category.name })), make("span", null, values));
      if (numbers) {
        game.title = tr("gameNums", { v: numbers.viewers.toLocaleString(lang), s: numbers.streams.toLocaleString(lang) });
      }
      block.append(game);
    }
    return block;
  }

  function render(card) {
    const now = Date.now();
    card.element.dir = lang === "ar" ? "rtl" : "ltr";
    card.title.textContent = tr("title");
    card.element.setAttribute("aria-label", tr("title"));
    const events = cache?.lang === lang ? [...cache.events].sort((a, b) => b.viewers - a.viewers) : null;
    card.count.textContent = events ? String(events.length) : "";
    card.count.hidden = !events;
    if (!events) {
      card.list.replaceChildren(make("p", "msg", failed ? tr("failed") : tr("loading")));
    } else if (!events.length) {
      card.list.replaceChildren(make("p", "msg", tr("empty")));
    } else {
      const scrolled = card.list.scrollTop;
      card.list.replaceChildren(...events.map((event) => eventBlock(event, now)));
      card.list.scrollTop = scrolled;
    }
    const all = make("a", null, tr("all"));
    all.href = EVENTS_PAGE;
    card.foot.replaceChildren(document.createTextNode(`${tr("note")} `), all);
    card.place();
  }

  // Both header and sidebar links use /events with different source parameters.
  const isEventsLink = (url) => url.origin === location.origin && /^\/events\/?$/i.test(url.pathname);

  const hover = KickModHoverCard.attach({
    name: "events",
    style: STYLE,
    matches: isEventsLink,
    enabled: () => enabled,
    onOpen(card) {
      render(card);
      refresh(() => card.isOpen() && render(card));
    }
  });

  if (!alive()) {
    return;
  }
  chrome.storage.local
    .get([ON_KEY, CACHE_KEY, LANG_KEY])
    .then((data) => {
      enabled = data[ON_KEY] !== false;
      const stored = data[CACHE_KEY];
      cache = stored && Array.isArray(stored.events) ? stored : null;
      lang = resolveLang(data[LANG_KEY] || navigator.language);
    })
    .catch(() => {});
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local") {
      return;
    }
    if (changes[ON_KEY]) {
      enabled = changes[ON_KEY].newValue !== false;
      if (!enabled) {
        hover.close();
      }
    }
    // another tab fetched newer numbers
    const stored = changes[CACHE_KEY]?.newValue;
    if (stored && Array.isArray(stored.events) && stored.at > (cache?.at || 0)) {
      cache = stored;
      const card = hover.card();
      if (card?.isOpen()) {
        render(card);
      }
    }
    if (changes[LANG_KEY]) {
      lang = resolveLang(changes[LANG_KEY].newValue || navigator.language);
      const card = hover.card();
      if (card?.isOpen()) {
        render(card);
        refresh(() => card.isOpen() && render(card));
      }
    }
  });
})();
