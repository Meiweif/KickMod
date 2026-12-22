/*
 * Reward timers on Kick's reward button in the top bar. A small badge on the button counts down to
 * the Daily Reward ("2h", "53m", "!" when it can be claimed); hovering the button lists every
 * reward the "Claim Your Rewards" window showed (Daily, Weekly, a seasonal or event case).
 *
 * Nothing is asked of Kick: the times are read from that window's own text whenever it is open
 * (its "... resets at Dec 07, 04:00 AM" lines and "Resets in 5h" timers), kept in
 * chrome.storage.local and counted down here. Until the window has been opened once, the tooltip
 * says so. If Kick moves or drops the button, this does nothing, quietly.
 *
 * Claiming a reward makes Kick drop it from the window or show it as claimed, which would leave
 * the badge with nothing but the Weekly Reward. So a claim (the Claim button clicked, or a
 * "Claimed" card) is stored as that reward's next reset: the last reset moment Kick showed for its
 * tier, rolled forward by a day or a week, or the claim time plus one cycle when none was seen.
 */
KickModRuntime.mount((life) => {
  const { setTimeout, clearTimeout, setInterval, clearInterval, requestAnimationFrame } = life;
  const ON_KEY = "kickmod:rewardsTimer";
  // { at, items: [{ name, state, until?, minutes?, claimed? }], anchors: { tier: a reset moment, ms } }
  const DATA_KEY = "kickmod:rewardTimers";
  // 2: "ready" only from a Claim button that can be pressed. Older data could call a locked reward ready.
  // 3: that Claim button must be the card's own; older data could call a claimed Weekly ready
  //    because the Daily's Claim stood next to it.
  const DATA_VERSION = 3;
  const LANG_KEY = "kickmod:lang";
  const HOST_ATTR = "data-kickmod-rewards";
  const FIND_MS = 2000;
  const TICK_MS = 30000;
  const PARSE_DELAY_MS = 250;
  const KEEP_MS = 8 * 24 * 3600 * 1000; // a reward not seen for this long is forgotten
  const DAY_MS = 24 * 3600 * 1000;
  const WEEK_MS = 7 * DAY_MS;
  const CLAIM_RECENT_MS = 2 * 60 * 1000; // a reward gone from the window this soon after a claim click was claimed
  const CLAIM_STALE_MS = 15000; // Kick may still show a just-claimed reward as claimable for a moment
  const HUB = 'section[aria-labelledby="available-crates-title"]';
  const HUB_LINK = 'header a[href="/rewards-hub"]';
  const LABEL_HINT = /reward|наград|ödül|recompens|nagrod|奖励|獎勵|報酬|リワード|مكافأ/i;
  const DAILY = /daily|ежедн|günlük|diari|dzienn|每日|デイリー|يومي/i;
  const WEEKLY = /weekly|еженед|haftalık|semanal|tygodn|每周|每週|ウィークリー|週間|أسبوع/i;
  const CLAIM_WORDS = /^(claim|забрать|получить|topla|reclamar|odbierz|领取|領取|受け取る|استلام|احصل)/i;
  const CLAIMED_WORDS = /^(claimed|получено|получена|забрано|alındı|reclamad[oa]|odebran[oa]|已领取|已領取|受け取り済み|تم الاستلام)/i;
  // "View" / "Share": what a claimed reward's card offers in place of "Claim"
  const VIEW_WORDS = /^(view|share|посмотреть|просмотр|поделиться|görüntüle|paylaş|ver|compartir|zobacz|udostępnij|查看|分享|表示|見る|共有|عرض|مشاركة)/i;
  const RESET_WORDS = /reset|renew|сбрас|сброс|обнов|sıfırl|yenilen|restabl|reinici|renueva|resetuje|odnawia|odnowi|重置|刷新|リセット|更新|إعادة|تجديد/i;
  const ENDS_WORDS = /\bends?\b|заканчива|bitiyor|termina|kończy|结束|終了|ينتهي/i;
  // "Watch 58 more minutes to claim", "58 min remaining", "2/60 min watched": watch time still owed
  const WATCH_WORDS = /watch|смотр|izle|mira|\bver\b|obejrz|oglądaj|观看|觀看|視聴|شاهد|remaining|\bleft\b|осталось|kaldı|restan|zostało|剩余|残り|متبق/i;
  const HOUR_UNIT = "hours?|hrs?|h|час\\w*|ч|saat|sa|horas?|godz\\w*|小时|小時|時間|ساع\\w*";
  const MIN_UNIT = "minutes?|mins?|m|минут\\w*|мин|м|dakika|dk|minutos?|min|分钟|分鐘|分|دقيق\\w*|د";
  const PROGRESS = new RegExp(`(\\d+)\\s*(?:\\/|of|из|z|de|/)\\s*(\\d+)\\s*(?:${MIN_UNIT})(?![a-zа-я])`, "i");
  const AMOUNT = new RegExp(`(\\d+)\\s*(?:more\\s+|ещё\\s+|еще\\s+|daha\\s+|más\\s+|jeszcze\\s+)?(${HOUR_UNIT}|${MIN_UNIT})(?![a-zа-я])`, "gi");
  // how sure each kind of line is; a stronger one wins when two lines describe the same reward
  const RANK = { ready: 1, locked: 2, wait: 3, watch: 4, claimed: 5 };
  const TICK_CAP_MS = TICK_MS + 5000; // one tick never counts more watch time than this

  const TEXT = {
    en: { title: "Reward timers", ready: "Ready", in: "in {t}", watch: "watch {n} more min", sync: "Open rewards once to sync timers", synced: "Synced {t} ago", now: "Synced just now", d: "d", h: "h", m: "m", claimed: "Claimed", unlock: "Watch to unlock", check: "Likely ready, open rewards to check", locked: "Not claimable yet" },
    ru: { title: "Таймеры наград", ready: "Готово", in: "через {t}", watch: "смотреть ещё {n} мин", sync: "Откройте награды один раз, чтобы синхронизировать таймеры", synced: "Обновлено {t} назад", now: "Обновлено только что", d: "д", h: "ч", m: "м", claimed: "Получено", unlock: "Смотрите, чтобы открыть", check: "Вероятно, готово, откройте награды", locked: "Пока недоступно" },
    tr: { title: "Ödül sayaçları", ready: "Hazır", in: "{t} sonra", watch: "{n} dk daha izle", sync: "Sayaçları eşitlemek için ödülleri bir kez açın", synced: "{t} önce eşitlendi", now: "Az önce eşitlendi", d: "g", h: "sa", m: "dk", claimed: "Alındı", unlock: "Açmak için izleyin", check: "Muhtemelen hazır, ödülleri açın", locked: "Henüz alınamaz" },
    zh: { title: "奖励计时", ready: "可领取", in: "{t}后", watch: "再观看 {n} 分钟", sync: "打开一次奖励窗口以同步计时", synced: "{t}前同步", now: "刚刚同步", d: "天", h: "时", m: "分", claimed: "已领取", unlock: "观看以解锁", check: "可能已可领取，请打开奖励查看", locked: "暂不可领取" },
    ja: { title: "報酬タイマー", ready: "受け取り可能", in: "あと{t}", watch: "あと{n}分視聴", sync: "タイマーを同期するには報酬を一度開いてください", synced: "{t}前に同期", now: "たった今同期", d: "日", h: "時間", m: "分", claimed: "受け取り済み", unlock: "視聴で解放", check: "受け取れるかも。報酬を開いて確認", locked: "まだ受け取れません" },
    es: { title: "Temporizadores de recompensas", ready: "Lista", in: "en {t}", watch: "mira {n} min más", sync: "Abre las recompensas una vez para sincronizar", synced: "Sincronizado hace {t}", now: "Sincronizado ahora", d: "d", h: "h", m: "min", claimed: "Reclamada", unlock: "Mira para desbloquear", check: "Probablemente lista, abre las recompensas", locked: "Aún no disponible" },
    ar: { title: "مؤقتات المكافآت", ready: "جاهزة", in: "بعد {t}", watch: "شاهد {n} دقيقة أخرى", sync: "افتح المكافآت مرة واحدة لمزامنة المؤقتات", synced: "تمت المزامنة قبل {t}", now: "تمت المزامنة الآن", d: "ي", h: "س", m: "د", claimed: "تم الاستلام", unlock: "شاهد لفتحها", check: "قد تكون جاهزة، افتح المكافآت للتحقق", locked: "غير متاحة بعد" },
    pl: { title: "Liczniki nagród", ready: "Gotowe", in: "za {t}", watch: "obejrzyj jeszcze {n} min", sync: "Otwórz raz nagrody, aby zsynchronizować liczniki", synced: "Zsynchronizowano {t} temu", now: "Zsynchronizowano przed chwilą", d: "d", h: "godz", m: "min", claimed: "Odebrano", unlock: "Oglądaj, aby odblokować", check: "Pewnie gotowe, otwórz nagrody", locked: "Jeszcze niedostępne" }
  };

  const STYLE = `
    :host { all: initial; }
    .pill {
      position: absolute; top: -5px; right: -6px; z-index: 1;
      min-width: 17px; height: 17px; padding: 0 5px; box-sizing: border-box;
      border-radius: 9px; border: 1px solid #41494e; box-shadow: 0 0 0 2px #101315;
      background: #23292e; color: #eef2f4;
      font: 650 10px/15px Onest, Inter, "Segoe UI", system-ui, sans-serif;
      text-align: center; white-space: nowrap; pointer-events: none; font-variant-numeric: tabular-nums;
    }
    .pill.ready { background: #53fc18; color: #0b0e0f; border-color: #53fc18; }
    .pill[hidden] { display: none; }
    .tip {
      position: fixed; z-index: 2147483000; width: min(310px, 100vw - 16px);
      box-sizing: border-box; border-radius: 15px; border: 1px solid #373d42;
      background: #101315; color: #f5f7f6; box-shadow: 0 12px 36px #0007, 0 2px 6px #0003;
      font: 500 13px/1.45 Onest, Inter, "Segoe UI", system-ui, sans-serif;
      padding: 0 15px; pointer-events: none; overflow-wrap: anywhere;
      opacity: 0; transition: opacity 125ms ease;
    }
    .tip.open { opacity: 1; }
    @media (prefers-reduced-motion: reduce) { .tip { transition: none; } }
    .tip h3 {
      display: flex; align-items: center; gap: 10px; margin: 0 -15px 3px; padding: 13px 15px;
      border-bottom: 1px solid #30363c; font-size: 15px; font-weight: 670; letter-spacing: -.015em;
    }
    .tip h3::before {
      content: ""; flex: none; width: 14px; height: 14px; border-radius: 50%; border: 2px solid #83ea66;
      background: linear-gradient(#83ea66 0 0) 6px 2px/2px 6px no-repeat, linear-gradient(#83ea66 0 0) 6px 6px/5px 2px no-repeat;
    }
    .row { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 9px 0; }
    .row + .row { border-top: 1px solid #ffffff0f; }
    .row b { font-weight: 580; min-width: 0; }
    .row span {
      flex: none; max-width: 56%; padding: 3px 7px; border-radius: 6px; background: #23292e; color: #d3dae0;
      font-size: 12px; font-weight: 580; text-align: end; font-variant-numeric: tabular-nums;
    }
    .row span.ready { background: #1b3929; color: #a4f6a0; }
    .note { margin: 3px -15px 0; padding: 11px 15px; border-top: 1px solid #30363c; color: #abb5bd; font-size: 12px; }
    h3 + .note { border: 0; margin-top: 0; }
  `;

  let on = true;
  let lang = "en";
  let data = null; // what DATA_KEY holds
  let button = null;
  let host = null; // the badge's shadow host, inside the button
  let pill = null;
  let tipHost = null;
  let tip = null;
  let hovering = false;
  let dialogWatch = null; // { dialog, observer }
  let parseTimer = null;
  let findTimer = null;
  let tickTimer = null;
  let bodyObserver = null;
  let lastClaim = null; // { name, at }: the Claim button last clicked in the rewards window

  const alive = () => life.active && Boolean(globalThis.chrome?.runtime?.id);
  const tr = (key, vars = {}) =>
    Object.entries(vars).reduce((text, [name, value]) => text.replace(`{${name}}`, value), (TEXT[lang] || TEXT.en)[key] ?? TEXT.en[key]);
  const quietly = (work) => (...args) => {
    try {
      return work(...args);
    } catch {
      return undefined; // Kick changed something: do nothing rather than break the page
    }
  };

  // ---------- reading times from the rewards window ----------
  const months = (() => {
    const names = [];
    const locales = [...new Set([document.documentElement.lang, navigator.language, "en", "ru"].filter(Boolean))];
    locales.forEach((locale) => {
      try {
        for (let month = 0; month < 12; month += 1) {
          const date = new Date(2024, month, 15);
          ["short", "long"].forEach((style) => {
            const alone = new Intl.DateTimeFormat(locale, { month: style }).format(date);
            const withDay = new Intl.DateTimeFormat(locale, { month: style, day: "numeric" })
              .formatToParts(date)
              .find((part) => part.type === "month")?.value;
            [alone, withDay].filter(Boolean).forEach((name) => {
              const clean = name.toLowerCase().replace(/\.$/, "");
              if (clean.length >= 3 && !/^\d+$/.test(clean)) {
                names.push([clean, month]);
              }
            });
          });
        }
      } catch {
        /* a locale this browser lacks */
      }
    });
    return names.sort((a, b) => b[0].length - a[0].length);
  })();

  /**
   * "Dec 07, 04:00 AM" / "07 дек., 04:00" -> the next such moment, in ms; null if none. With
   * dayOnly, a reset line with no time ("resets at Dec 07") counts from that day's midnight.
   */
  function parseDate(text, dayOnly = false) {
    const lower = text.toLowerCase();
    const time = /(\d{1,2})[:.](\d{2})(?:\s*([ap])\.?\s?m\.?)?/i.exec(lower) || (dayOnly ? ["", "0", "00", undefined] : null);
    const found = months.find(([name]) => lower.includes(name));
    if (!time || !found) {
      return null;
    }
    const rest = time[0] ? lower.replace(time[0], " ") : lower;
    const day = Number(/(?:^|\D)(\d{1,2})(?!\d)/.exec(rest)?.[1]);
    if (!day || day > 31) {
      return null;
    }
    let hour = Number(time[1]) % 24;
    if (time[3] === "p" && hour < 12) {
      hour += 12;
    } else if (time[3] === "a" && hour === 12) {
      hour = 0;
    }
    const now = new Date();
    const date = new Date(now.getFullYear(), found[1], day, hour, Number(time[2]));
    if (date.getTime() < now.getTime() - 3 * 24 * 3600 * 1000) {
      date.setFullYear(date.getFullYear() + 1); // "Jan 02" seen in late December
    }
    return date.getTime();
  }

  /** "5 hours, 3 minutes" / "5ч 3м" -> ms; null if no time is in it. */
  function parseDuration(text) {
    const units = [
      [/^(w|нед|hafta|sem|tydz|週|周)/, 7 * 86400000],
      [/^(d|д|g|gün|dí|dz|日|天|ي)/, 86400000],
      [/^(h|ч|sa|godz|時|小|س)/, 3600000],
      [/^(m|мин|м|dk|分|د)/, 60000],
      [/^(s|с|сек|秒|ث)/, 1000]
    ];
    let total = 0;
    let any = false;
    for (const [, count, word] of text.toLowerCase().matchAll(/(\d+)\s*([^\d\s,.:;]*)/g)) {
      const unit = units.find(([test]) => test.test(word));
      if (unit) {
        total += Number(count) * unit[1];
        any = true;
      }
    }
    return any ? total : null;
  }

  const isTitle = (element) => {
    const text = element.textContent.trim();
    return (
      text.length > 1 &&
      text.length <= 48 &&
      !element.querySelector("button, img, video, svg") &&
      (/^H[1-4]$/.test(element.tagName) || /\bfont-(bold|semibold)\b/.test(element.className))
    );
  };

  /** The reward a status line belongs to, { name, box }: the title in the nearest box around it that has one. */
  function rewardCard(status, dialog, dialogTitle) {
    for (let box = status.parentElement; box && box !== dialog.parentElement; box = box.parentElement) {
      const titles = [...box.querySelectorAll("h1, h2, h3, h4, [class*='font-bold'], [class*='font-semibold']")]
        .filter((element) => !element.contains(status) && isTitle(element) && element.textContent.trim() !== dialogTitle)
        .map((element) => element.textContent.trim());
      // "Daily Reward resets at ...": a title written into the line itself
      const inLine = titles.find((title) => status.textContent.includes(title));
      if (inLine || titles.length) {
        return { name: inLine || titles[0], box };
      }
    }
    return null;
  }

  const rewardName = (status, dialog, dialogTitle) => rewardCard(status, dialog, dialogTitle)?.name || null;

  /** Minutes of watching still owed in a line ("Watch 58 more minutes", "1h 5m left", "2/60 min"); null if none. */
  function watchMinutes(text) {
    if (!text || !WATCH_WORDS.test(text) || RESET_WORDS.test(text)) {
      return null;
    }
    const progress = PROGRESS.exec(text);
    if (progress) {
      const left = Number(progress[2]) - Number(progress[1]);
      return left > 0 ? left : null;
    }
    let total = 0;
    for (const [, count, unit] of text.matchAll(AMOUNT)) {
      total += new RegExp(`^(?:${HOUR_UNIT})$`, "i").test(unit) ? Number(count) * 60 : Number(count);
    }
    return total > 0 ? total : null;
  }

  const buttonLabel = (button) => (button.textContent.trim() || button.getAttribute("aria-label") || "").trim();
  const isOff = (button) => button.disabled || button.getAttribute("aria-disabled") === "true" || button.hasAttribute("data-disabled");

  /**
   * The buttons of this card only. The box found around a card's title can be wide enough to hold
   * the next card too (the Daily's Claim beside a claimed Weekly), so each button is traced back to
   * the title of its own card.
   */
  function ownButtons(card, dialog, dialogTitle) {
    if (!card?.box) {
      return [];
    }
    return [...card.box.querySelectorAll("button")].filter((button) => rewardName(button, dialog, dialogTitle) === card.name);
  }

  /**
   * The card's action: "open" (a Claim that can be pressed), "shut" (a Claim shown but disabled),
   * "view" (no Claim, but "View" / "Share": a reward already taken) or null (no such button).
   * Only a Claim makes a reward ready; a green button alone does not.
   */
  function cardAction(card, dialog, dialogTitle) {
    const buttons = ownButtons(card, dialog, dialogTitle);
    const claims = buttons.filter((button) => {
      const label = buttonLabel(button);
      return CLAIM_WORDS.test(label) && !CLAIMED_WORDS.test(label);
    });
    if (claims.length) {
      return claims.some((button) => !isOff(button)) ? "open" : "shut";
    }
    return buttons.some((button) => VIEW_WORDS.test(buttonLabel(button))) ? "view" : null;
  }

  // The hub separates remaining watch time from the footer's reset/deadline.
  // "View" on a locked case is not evidence that it has been claimed.
  function readHub(section) {
    const items = [];
    for (const card of section.querySelectorAll("article")) {
      const name = card.querySelector("h3")?.textContent.trim();
      const footer = card.querySelector("footer");
      if (!name || !footer) continue;
      const remaining = parseDuration(card.querySelector("h3 ~ p")?.textContent || "");
      const reset = RESET_WORDS.test(footer.textContent) ? parseDuration(footer.textContent) : null;
      const action = footer.querySelector("button");
      const label = action ? buttonLabel(action) : "";
      if (remaining > 0) {
        items.push({ name, state: "watch", minutes: Math.ceil(remaining / 60000) });
      } else if (reset > 0) {
        items.push({ name, state: "wait", until: Date.now() + reset });
      } else if (CLAIMED_WORDS.test(label)) {
        items.push({ name, state: "claimed" });
      } else if (action && !isOff(action) && CLAIM_WORDS.test(label)) {
        items.push({ name, state: "ready", until: Date.now() + DAY_MS });
      }
    }
    return items;
  }

  /** Every reward the open window tells us about. */
  function readDialog(dialog) {
    const heading = dialog.querySelector("h1, h2, [id*='title']");
    const dialogTitle = heading?.textContent.trim() || "";
    const items = new Map();
    // several lines can describe one reward: the surest state wins, and a time any of them gave is kept
    const add = (card, item) => {
      if (!card?.name) {
        return;
      }
      const old = items.get(card.name);
      if (!old) {
        items.set(card.name, { name: card.name, box: card.box, ...item });
        return;
      }
      const [strong, weak] = RANK[item.state] > RANK[old.state] ? [item, old] : [old, item];
      items.set(card.name, {
        ...weak,
        ...strong,
        name: card.name,
        box: old.box,
        until: Number.isFinite(strong.until) ? strong.until : weak.until,
        minutes: strong.minutes ?? weak.minutes
      });
    };
    // "Resets in 5h 3m" next to "Watch 15 more minutes to claim"
    dialog.querySelectorAll('[role="timer"]').forEach((timer) => {
      const left = parseDuration(timer.getAttribute("aria-label") || "") ?? parseDuration(timer.textContent);
      if (left === null) {
        return;
      }
      const minutes = watchMinutes(timer.parentElement?.textContent.replace(timer.textContent, "") || "");
      add(rewardCard(timer, dialog, dialogTitle), {
        state: minutes ? "watch" : "wait",
        until: Date.now() + left,
        ...(minutes ? { minutes } : {})
      });
    });
    // "Watch 58 more minutes to claim" with no timer beside it: the innermost element holding the line
    const lines = document.createTreeWalker(dialog, NodeFilter.SHOW_ELEMENT);
    for (let element = lines.nextNode(); element; element = lines.nextNode()) {
      const text = element.textContent.trim();
      if (text.length > 90 || element.closest('[role="timer"]') || element.querySelector('[role="timer"]')) {
        continue;
      }
      const minutes = watchMinutes(text);
      if (minutes && ![...element.children].some((child) => watchMinutes(child.textContent.trim()) === minutes)) {
        add(rewardCard(element, dialog, dialogTitle), { state: "watch", minutes });
      }
    }
    // lines with a date: "Weekly Reward resets at Dec 07, 04:00 AM", "Claim before Dec 05, 11:00 PM"
    const walker = document.createTreeWalker(dialog, NodeFilter.SHOW_ELEMENT);
    for (let element = walker.nextNode(); element; element = walker.nextNode()) {
      if (element.children.length > 3 || element.closest('[role="timer"]')) {
        continue;
      }
      const text = element.textContent.trim();
      if (text.length > 120 || !/\d{1,2}[:.]\d{2}/.test(text) || [...element.children].some((child) => /\d{1,2}[:.]\d{2}/.test(child.textContent) && child.textContent.trim().length > 8 && child.textContent.trim() !== text)) {
        continue; // only the innermost element holding the whole line
      }
      const reset = RESET_WORDS.test(text);
      const until = parseDate(text, reset);
      if (until === null || ENDS_WORDS.test(text)) {
        continue;
      }
      // "Weekly Reward resets at Dec 07, 04:00 AM": the next cycle; a date that is not a reset
      // ("Claim before Dec 05, 11:00 PM") is a deadline, not proof the reward can be taken: only
      // the card's own Claim button that can be pressed says that
      const card = rewardCard(element, dialog, dialogTitle);
      const action = cardAction(card, dialog, dialogTitle);
      const state = reset || action === "view" ? "wait" : action === "open" ? "ready" : "locked";
      add(card, { state, until });
    }
    // a card that only says "Claimed": its next reset is worked out in parse()
    dialog.querySelectorAll("button, span, p, div").forEach((element) => {
      const text = element.textContent.trim();
      if (text.length <= 32 && element.children.length <= 2 && CLAIMED_WORDS.test(text)) {
        add(rewardCard(element, dialog, dialogTitle), { state: "claimed" });
      }
    });
    // last word to the card's own Claim button: a disabled one means the reward is not ready yet, a
    // pressable one that it is, whatever else the card says ("Watch 120 minutes to claim" is often
    // just the reward's description, left in place once the time has been watched)
    const now = Date.now();
    return [...items.values()].map(({ box, ...item }) => {
      const action = cardAction({ name: item.name, box }, dialog, dialogTitle);
      const later = Number.isFinite(item.until) && item.until > now;
      if (action === "view") {
        // taken already: count down to its reset when the card names one, else just "claimed"
        return later && item.state !== "claimed" ? { name: item.name, state: "wait", until: item.until } : { name: item.name, state: "claimed" };
      }
      if (item.state === "ready" && action !== "open") {
        return { ...item, state: "locked" };
      }
      if (action === "open" && item.state !== "ready" && item.state !== "claimed") {
        const { minutes, watched, ...rest } = item;
        return { ...rest, state: "ready", until: later ? item.until : now + DAY_MS };
      }
      return item;
    });
  }

  /** The "Claim Your Rewards" window, if open: a dialog with a reward timer or reset line in it. */
  function rewardsDialog() {
    const hub = document.querySelector(HUB);
    if (hub) return hub;
    return [...document.querySelectorAll('[role="dialog"]')].find((dialog) => {
      const label = `${dialog.getAttribute("aria-label") || ""} ${dialog.querySelector("h1, h2")?.textContent || ""}`;
      return LABEL_HINT.test(label) || dialog.querySelector('[role="timer"]');
    });
  }

  // ---------- claims and the next reset ----------
  const tierOf = (name) => (DAILY.test(name) ? "daily" : WEEKLY.test(name) ? "weekly" : String(name).toLowerCase());
  const periodOf = (name) => (DAILY.test(name) ? DAY_MS : WEEKLY.test(name) ? WEEK_MS : null);

  /** The first reset of this reward's tier after `from`: a reset Kick showed, rolled by whole cycles. */
  function nextReset(name, from, anchors) {
    const period = periodOf(name);
    if (!period) {
      return null;
    }
    const anchor = anchors?.[tierOf(name)];
    if (!Number.isFinite(anchor)) {
      return from + period;
    }
    return anchor + (Math.floor((from - anchor) / period) + 1) * period;
  }

  /** A claimed reward: waiting for its next reset, or just "claimed" (for a day) when no cycle is known. */
  function claimedItem(name, at, anchors, old) {
    const until = old?.state === "wait" && old.until > at ? old.until : nextReset(name, at, anchors);
    return until ? { name, state: "wait", until, claimed: at } : { name, state: "claimed", claimed: at, until: at + DAY_MS };
  }

  /** The reset moments the window shows, by tier, so a later claim can be rolled forward from them. */
  function learnAnchors(items, anchors) {
    const next = { ...(anchors || {}) };
    items.forEach((item) => {
      if (item.state === "wait" && !item.claimed && Number.isFinite(item.until) && periodOf(item.name)) {
        next[tierOf(item.name)] = item.until;
      }
    });
    return next;
  }

  /** Tiers whose reward Kick has asked watch time for: after a reset they need it again, so are not "Ready". */
  function learnGated(items, gated) {
    const next = { ...(gated || {}) };
    items.forEach((item) => {
      if (item.state === "watch") {
        next[tierOf(item.name)] = true;
      }
    });
    return next;
  }

  function save(items, now, anchors) {
    data = { v: DATA_VERSION, at: now, items, anchors: learnAnchors(items, anchors ?? data?.anchors), gated: learnGated(items, data?.gated) };
    chrome.storage.local.set({ [DATA_KEY]: data }).catch(() => {});
    render();
  }

  // Kick's Daily Reward is earned by watching, so until the window has said otherwise it counts as gated
  const isGated = (item) => data?.gated?.[tierOf(item.name)] ?? tierOf(item.name) === "daily";
  const isClaimable = (item, now) => item.state === "ready" || item.state === "watch" || (item.state === "wait" && item.until <= now);

  const parse = quietly(() => {
    const dialog = dialogWatch?.dialog;
    if (!dialog?.isConnected) {
      return;
    }
    const found = dialog.matches(HUB) ? readHub(dialog) : readDialog(dialog);
    if (!found.length) {
      return;
    }
    const now = Date.now();
    const old = new Map((data?.items || []).map((item) => [item.name, item]));
    const anchors = learnAnchors(found, data?.anchors);
    const recent = lastClaim && now - lastClaim.at < CLAIM_RECENT_MS ? lastClaim : null;
    const fresh = found.map((item) => {
      const before = old.get(item.name);
      if (item.state === "claimed") {
        // a countdown already worked out for this claim stays as it is
        return before?.claimed && before.until > now ? before : claimedItem(item.name, before?.claimed || now, anchors, before);
      }
      if (item.state === "ready" && recent?.name === item.name && now - recent.at < CLAIM_STALE_MS) {
        return claimedItem(item.name, recent.at, anchors, before); // Kick has not redrawn the card yet
      }
      if ((item.state === "watch" || item.state === "locked") && !Number.isFinite(item.until)) {
        // no reset time beside the line: the watch time is owed until this tier's next reset
        return { ...item, until: nextReset(item.name, now, anchors) ?? now + DAY_MS };
      }
      return item;
    });
    const kept = (data?.items || [])
      .filter((item) => !found.some((other) => other.name === item.name) && now - (item.seen || 0) < KEEP_MS)
      .map((item) =>
        // gone from the window right after its Claim button was clicked: it was claimed
        isClaimable(item, now) && recent && (recent.name === item.name || (!recent.name && DAILY.test(item.name)))
          ? { ...claimedItem(item.name, recent.at, anchors, null), seen: item.seen }
          : item
      );
    save([...fresh.map((item) => ({ ...item, seen: now })), ...kept], now, anchors);
  });

  /** The Claim button inside the rewards window: the claim is stored at once, before Kick redraws. */
  const onDialogClick = quietly((event) => {
    const dialog = dialogWatch?.dialog;
    const button = event.target?.closest?.("button");
    if (!dialog || !button || !dialog.contains(button) || button.disabled) {
      return;
    }
    const label = (button.textContent.trim() || button.getAttribute("aria-label") || "").trim();
    if (!CLAIM_WORDS.test(label) || CLAIMED_WORDS.test(label)) {
      return;
    }
    const now = Date.now();
    const heading = dialog.querySelector("h1, h2, [id*='title']")?.textContent.trim() || "";
    const items = data?.items || [];
    let name = rewardName(button, dialog, heading);
    if (!name) {
      // no title found for the card: the claimable Daily, else the only claimable reward
      const claimable = items.filter((item) => isClaimable(item, now));
      name = (claimable.find((item) => DAILY.test(item.name)) || (claimable.length === 1 ? claimable[0] : null))?.name || null;
    }
    lastClaim = { name, at: now };
    if (name) {
      const before = items.find((item) => item.name === name);
      save([{ ...claimedItem(name, now, data?.anchors, before), seen: now }, ...items.filter((item) => item.name !== name)], now);
    }
    [800, 2500].forEach((delay) => setTimeout(parse, delay));
  });

  const watchDialog = quietly(() => {
    const dialog = on ? rewardsDialog() : null;
    if (dialog === dialogWatch?.dialog) {
      return;
    }
    dialogWatch?.observer.disconnect();
    dialogWatch?.dialog.removeEventListener("click", onDialogClick, true);
    dialogWatch = null;
    if (!dialog) {
      return;
    }
    dialog.addEventListener("click", onDialogClick, true);
    // claims and slides change the window's text: read it again a moment after it settles
    const observer = new MutationObserver(() => {
      clearTimeout(parseTimer);
      parseTimer = setTimeout(parse, PARSE_DELAY_MS);
    });
    observer.observe(dialog, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["aria-label"] });
    dialogWatch = { dialog, observer };
    clearTimeout(parseTimer);
    parseTimer = setTimeout(parse, PARSE_DELAY_MS);
  });

  // ---------- showing them ----------
  function short(ms) {
    const minutes = Math.max(1, Math.ceil(ms / 60000));
    if (minutes >= 1440) {
      return `${Math.floor(minutes / 1440)}${tr("d")}`;
    }
    if (minutes >= 60) {
      return `${Math.floor(minutes / 60)}${tr("h")}`;
    }
    return `${minutes}${tr("m")}`;
  }

  function long(ms) {
    const minutes = Math.max(1, Math.ceil(ms / 60000));
    const d = Math.floor(minutes / 1440);
    const h = Math.floor((minutes % 1440) / 60);
    const m = minutes % 60;
    // "2d 5h", "5h 3m", "53m"
    return (d ? [`${d}${tr("d")}`, h && `${h}${tr("h")}`] : [h && `${h}${tr("h")}`, (m || !h) && `${m}${tr("m")}`]).filter(Boolean).join(" ");
  }

  // ---------- what Kick's own button says ----------
  // Kick marks its reward button when something can be claimed: a small dot or count over the icon,
  // or a label that asks to claim. That beats our own count of watched minutes, which can lag.
  const CLAIM_LABEL = /^(claim your daily reward|заберите ежедневную награду)$/i;
  const SMALL_PX = 16;
  let headerReady = false;
  let buttonObserver = null;

  const isMarker = (element) => {
    if (element.closest(`[${HOST_ATTR}]`) || element.matches("svg, svg *, img, video")) {
      return false;
    }
    const box = element.getBoundingClientRect();
    if (box.width < 3 || box.height < 3 || box.width > SMALL_PX || box.height > SMALL_PX) {
      return false;
    }
    const style = getComputedStyle(element);
    if (style.position !== "absolute" || style.visibility === "hidden" || Number(style.opacity) === 0) {
      return false;
    }
    const color = style.backgroundColor;
    return Boolean(color) && color !== "transparent" && !/rgba\([^)]*,\s*0\)$/.test(color);
  };

  const readHeader = quietly(() => {
    const label = (button?.getAttribute("aria-label") || "").trim();
    const next = Boolean(button) && (CLAIM_LABEL.test(label) || [...button.querySelectorAll("*")].some(isMarker));
    if (next !== headerReady) {
      headerReady = next;
      render();
    }
  });

  /**
   * Kick's marker on its button says something can be taken, not what. Only the watch-gated Daily
   * is taken to be it, while we still thought it owed watch time, and only when nothing else is
   * already known to be ready (the marker is then for that one). A Weekly the window showed as
   * claimed is never turned "Ready" by it.
   */
  const headerSaysReady = (item) =>
    headerReady &&
    tierOf(item.name) === "daily" &&
    (item.state === "watch" || item.state === "locked") &&
    !(data?.items || []).some((other) => other !== item && other.state === "ready" && Date.now() < other.until);

  /** After a reset: "Ready" only for a reward Kick never asked watch time for; otherwise it has to be watched for again. */
  const afterReset = (item) => (isGated(item) ? { text: tr("unlock"), badge: "\u25b6" } : { text: tr("ready"), ready: true });

  /** { text, ready } for one reward now; null when its time is unknown again. */
  function statusOf(item, now) {
    if (headerSaysReady(item)) {
      return { text: tr("ready"), ready: true };
    }
    if (item.state === "ready") {
      return now < item.until ? { text: tr("ready"), ready: true } : null;
    }
    if (item.state === "locked") {
      return now < item.until ? { text: tr("locked"), badge: "\u2013" } : null;
    }
    if (item.state === "claimed") {
      return now < item.until ? { text: tr("claimed"), badge: "\u2713" } : afterReset(item);
    }
    if (item.state === "watch") {
      if (!(now < item.until)) {
        return afterReset(item); // the window to watch in closed and a new one began
      }
      // watch time counted in this tab since the last sync; a guess, so never shown as "Ready"
      const watched = Math.floor((item.watched || 0) / 60000);
      const left = item.minutes - watched;
      if (left <= 0) {
        return { text: tr("check"), badge: "?" };
      }
      const n = watched > 0 ? `~${left}` : String(left);
      return { text: tr("watch", { n }), badge: `${left}${tr("m")}` };
    }
    return now < item.until ? { text: tr("in", { t: long(item.until - now) }), badge: short(item.until - now) } : afterReset(item);
  }

  // ---------- watch time since the last sync ----------
  let lastTick = Date.now();

  /** A live stream (not a VOD, clip or Kick's ad clip) playing in this tab while it is on screen. */
  function watchingLive() {
    if (document.visibilityState !== "visible") {
      return false;
    }
    return [...document.querySelectorAll("video")].some(
      (video) => !video.paused && !video.ended && video.readyState > 2 && video.duration === Infinity
    );
  }

  /** Adds the time since the last tick to every reward still owed watch time, if a stream was playing. */
  const countWatching = quietly(() => {
    const now = Date.now();
    const elapsed = Math.min(now - lastTick, TICK_CAP_MS);
    lastTick = now;
    const owed = (data?.items || []).filter((item) => item.state === "watch" && now < item.until);
    if (!owed.length || elapsed <= 0 || !watchingLive()) {
      return;
    }
    data = {
      ...data,
      items: data.items.map((item) => (owed.includes(item) ? { ...item, watched: (item.watched || 0) + elapsed } : item))
    };
    chrome.storage.local.set({ [DATA_KEY]: data }).catch(() => {});
  });

  const tick = () => {
    countWatching();
    render();
  };

  /** The reward the badge counts down to: the Daily (claimed or not), else the soonest one. */
  function daily() {
    const items = data?.items || [];
    const found = items.find((item) => DAILY.test(item.name));
    if (found) {
      return found;
    }
    // a Daily whose card is gone for good: its tier's reset moment is still known
    if (Number.isFinite(data?.anchors?.daily)) {
      return { name: "daily", state: "wait", until: nextReset("daily", Date.now(), data.anchors) };
    }
    const now = Date.now();
    const soonest = (item) => (Number.isFinite(item.until) && item.until > now ? item.until : Infinity);
    return [...items].sort((a, b) => soonest(a) - soonest(b))[0] || null;
  }

  function renderPill(now) {
    if (!pill) {
      return;
    }
    const item = daily();
    const status = item && statusOf(item, now);
    pill.hidden = !status;
    if (status) {
      pill.textContent = status.ready ? "!" : status.badge;
      pill.classList.toggle("ready", Boolean(status.ready));
    }
  }

  function renderTip(now) {
    if (!tip) {
      return;
    }
    tip.dir = lang === "ar" ? "rtl" : "ltr";
    const heading = document.createElement("h3");
    heading.textContent = tr("title");
    tip.replaceChildren(heading);
    const items = (data?.items || []).map((item) => [item, statusOf(item, now)]).filter(([, status]) => status);
    if (!items.length) {
      const note = document.createElement("p");
      note.className = "note";
      note.textContent = tr("sync");
      tip.appendChild(note);
      return;
    }
    items.forEach(([item, status]) => {
      const row = document.createElement("div");
      row.className = "row";
      const name = document.createElement("b");
      name.textContent = item.name;
      const value = document.createElement("span");
      value.textContent = status.text;
      value.classList.toggle("ready", Boolean(status.ready));
      row.append(name, value);
      tip.appendChild(row);
    });
    const ago = now - data.at;
    const note = document.createElement("p");
    note.className = "note";
    note.textContent = ago < 60000 ? tr("now") : tr("synced", { t: long(ago) });
    tip.appendChild(note);
  }

  const render = quietly(() => {
    const now = Date.now();
    renderPill(now);
    if (hovering) {
      renderTip(now);
      placeTip();
    }
  });

  function placeTip() {
    const rect = button.getBoundingClientRect();
    const width = tip.offsetWidth;
    const left = Math.max(8, Math.min(rect.left + rect.width / 2 - width / 2, innerWidth - width - 8));
    tip.style.left = `${left}px`;
    const height = tip.offsetHeight;
    const below = rect.bottom + 8;
    const top = below + height <= innerHeight - 8 ? below : rect.top - height - 8;
    tip.style.top = `${Math.max(8, top)}px`;
  }

  const showTip = quietly(() => {
    if (!button?.isConnected) {
      return;
    }
    hovering = true;
    if (!tipHost) {
      tipHost = document.createElement("span");
      tipHost.setAttribute(HOST_ATTR, "tip");
      const shadow = tipHost.attachShadow({ mode: "open" });
      shadow.innerHTML = `<style>${STYLE}</style><div class="tip" role="tooltip"></div>`; // constant markup
      tip = shadow.querySelector(".tip");
    }
    document.body.appendChild(tipHost);
    renderTip(Date.now());
    placeTip();
    requestAnimationFrame(() => tip?.classList.add("open"));
  });

  const hideTip = quietly(() => {
    hovering = false;
    tip?.classList.remove("open");
    tipHost?.remove();
  });

  // ---------- the button ----------
  function detach() {
    buttonObserver?.disconnect();
    buttonObserver = null;
    headerReady = false;
    button?.removeEventListener("mouseenter", showTip);
    button?.removeEventListener("mouseleave", hideTip);
    button?.removeEventListener("focus", showTip);
    button?.removeEventListener("blur", hideTip);
    button?.removeEventListener("click", onButtonClick);
    host?.remove();
    hideTip();
    button = null;
    host = null;
    pill = null;
  }

  function onButtonClick() {
    // the window opens a moment after the click
    [300, 1000, 2500].forEach((delay) => setTimeout(watchDialog, delay));
  }

  const find = quietly(() => {
    if (!alive()) {
      stop();
      return;
    }
    watchDialog();
    if (!on) {
      detach();
      return;
    }
    if (button?.isConnected && host?.isConnected && button.offsetWidth && button.matches(HUB_LINK)) {
      return;
    }
    detach();
    const next = [...document.querySelectorAll(HUB_LINK)].find((link) => link.offsetWidth && !link.closest("[inert]"));
    if (!next) {
      return; // no such button (logged out, or Kick dropped it): nothing to do
    }
    if (next.dispatchEvent(new CustomEvent("kickmod:hydration-ask", { cancelable: true }))) return;
    button = next;
    // the badge sits over the button's corner: absolutely placed, so the top bar never moves
    host = document.createElement("span");
    host.setAttribute(HOST_ATTR, "badge");
    host.style.cssText = "position:absolute;inset:0;pointer-events:none;display:block;";
    const shadow = host.attachShadow({ mode: "open" });
    shadow.innerHTML = `<style>${STYLE}</style><span class="pill" hidden></span>`; // constant markup
    pill = shadow.querySelector(".pill");
    button.appendChild(host);
    button.addEventListener("mouseenter", showTip);
    button.addEventListener("mouseleave", hideTip);
    button.addEventListener("focus", showTip);
    button.addEventListener("blur", hideTip);
    button.addEventListener("click", onButtonClick);
    // Kick's own marker on the button comes and goes: watched on the button alone
    buttonObserver = new MutationObserver((records) => {
      if (records.some((record) => !record.target.closest?.(`[${HOST_ATTR}]`) && !(record.target === button && [...record.addedNodes].every((node) => node === host)))) {
        readHeader();
      }
    });
    buttonObserver.observe(button, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "style", "aria-label", "hidden"] });
    readHeader();
    render();
  });

  let running = false;
  let loaded = false;
  // a region-restricted / 403 page: nothing to track, so nothing runs (kick-page-state.js)
  const restricted = () => globalThis.KickModPageState?.blocked === true;

  function stop() {
    running = false;
    clearTimeout(parseTimer);
    clearInterval(findTimer);
    clearInterval(tickTimer);
    findTimer = 0;
    tickTimer = 0;
    bodyObserver?.disconnect();
    bodyObserver = null;
    dialogWatch?.observer.disconnect();
    dialogWatch?.dialog.removeEventListener("click", onDialogClick, true);
    dialogWatch = null;
    detach();
  }

  function start() {
    if (running || !loaded || restricted()) {
      return;
    }
    running = true;
    findTimer = setInterval(find, FIND_MS);
    lastTick = Date.now();
    tickTimer = setInterval(tick, TICK_MS);
    // dialogs are added straight under <body>: only that level is watched
    bodyObserver = new MutationObserver(quietly(() => watchDialog()));
    if (document.body) {
      bodyObserver.observe(document.body, { childList: true });
    }
    find();
  }

  chrome.storage.local
    .get([ON_KEY, DATA_KEY, LANG_KEY])
    .then((stored) => {
      if (!life.active) return;
      on = stored[ON_KEY] !== false;
      data = stored[DATA_KEY] && Array.isArray(stored[DATA_KEY].items) ? stored[DATA_KEY] : null;
      if (data && data.v !== DATA_VERSION) {
        // a "Ready" saved by an older version may be a reward still locked or already claimed: not
        // trusted until the next sync. Where its tier's reset is known, it counts down to that.
        const anchors = data.anchors;
        const recheck = (item) => {
          // a Daily stays "locked": Kick's own marker on its button can still say it is ready
          const tier = tierOf(item.name);
          const until = tier !== "daily" && Number.isFinite(anchors?.[tier]) ? nextReset(item.name, Date.now(), anchors) : null;
          return until ? { name: item.name, state: "wait", until, seen: item.seen } : { ...item, state: "locked" };
        };
        data = { ...data, v: DATA_VERSION, items: data.items.map((item) => (item.state === "ready" ? recheck(item) : item)) };
      }
      lang = TEXT[stored[LANG_KEY]] ? stored[LANG_KEY] : "en";
      loaded = true;
      start();
    })
    .catch(() => {});
  globalThis.KickModPageState?.onChange((blocked) => (blocked ? stop() : start()));
  life.changes(
    quietly((changes, area) => {
      if (area !== "local") {
        return;
      }
      if (changes[ON_KEY]) {
        on = changes[ON_KEY].newValue !== false;
        if (running) {
          find();
        }
      }
      if (changes[DATA_KEY]) {
        const value = changes[DATA_KEY].newValue;
        data = value && Array.isArray(value.items) ? value : null; // synced in another tab
      }
      if (changes[LANG_KEY]) {
        lang = TEXT[changes[LANG_KEY].newValue] ? changes[LANG_KEY].newValue : "en";
      }
      render();
    })
  );

  life.listen(window, "resize", () => { if (hovering) placeTip(); });
  life.listen(document, "keydown", (event) => { if (event.key === "Escape" && hovering) hideTip(); });
  return stop;
});
