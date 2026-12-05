/*
 * KickMod's decorations in chat: the "K" badge before a name (left of the username, after Kick's
 * own badges), the nickname colour or effect people picked, and highlighting of messages by the
 * sender's role. Only on people's own messages, never on ban, timeout or other system notices.
 * Your own badge and colour show from your settings; other
 * people's come from the badge server through the background worker (see scripts/badge-server.js).
 * The signed-in name is read from the avatar in the top bar; the login itself is never touched.
 */
(() => {
  const KEYS = {
    showOwn: "kickmod:badgeShowOwn",
    showOthers: "kickmod:badgeShowOthers",
    colorOn: "kickmod:nameColorOn",
    color: "kickmod:nameColor",
    highlight: "kickmod:highlight",
    colors: "kickmod:highlightColors", // colours picked in the popup, by role
    // 1.10's single switch, honoured until the two new ones are set
    old: "kickmod:userBadge"
  };
  const ACTIVE_KEY = "kickmod:activeSeconds"; // decides your badge tier
  const OWN_KEY = "kickmod:ownName"; // your username as seen on kick.com, for the dashboards
  const DASHBOARD = location.hostname === "dashboard.kick.com";
  const BADGE_NAME = "KickMod User";
  const ROLED = "data-km-role";
  const SYNC_MS = 15000;
  const NAV_CHECK_MS = 1000;
  const TOGGLE_DEBOUNCE_MS = 600;
  const BADGE = "kickmod-user-badge";
  const COLORED = "data-km-color";
  // a message sender's name. Kick marks it; the names inside system notices are bare buttons
  const NAME_BUTTON = "#chatroom-messages button.font-bold[data-prevent-expand], #chatroom-messages button.font-bold[title]";
  // the filled box of moderation and other system notices
  const SYSTEM_NOTICE = ".bg-surface-bg-highest";
  // the account button's avatar; its alt text is the username
  const OWN_AVATAR = '[data-testid="navbar-account"] img[alt], img.size-8.cursor-pointer.rounded-full.lg\\:box-content[alt]';
  const NOT_CHANNELS = new Set([
    "browse", "following", "categories", "category", "search", "settings", "dashboard",
    "subscriptions", "transactions", "clips", "videos", "auth", "login", "signup", "wallet",
    "drops", "events", "about", "help", "terms-of-service", "privacy-policy", "community-guidelines"
  ]);

  let settings = { showOwn: true, showOthers: true, color: null, tier: 0, highlight: {}, colors: {} };
  let others = new Map(); // lower-case username -> { badge, color, tier }
  let channel = null;
  let savedName = "";
  let sentName = "";
  let syncedAt = 0;
  let shared = false; // the server currently lists us
  let observer = null;
  let timer = null;
  let reloadTimer = null;

  const alive = () => Boolean(globalThis.chrome?.runtime?.id);
  const validColor = (value) => (KickModLook.validNameStyle(value) ? value : null);
  const validTier = (value) => (KickModLook.TIERS[value] ? value : 0);

  // channel addresses use "-" where usernames have "_"
  const slug = (name) => name.toLowerCase().replace(/_/g, "-");

  const validName = (name) => (/^[A-Za-z0-9_.-]{2,40}$/.test(name || "") ? name : "");

  // Home's featured mini-chat gets no role outlines. The flag on <html> lets the stylesheet hold
  // them off too, in the moment between Kick navigating and the next redraw.
  const onHome = () => location.pathname === "/";
  const flagHome = () => document.documentElement.toggleAttribute("data-km-home", onHome());

  /**
   * Your username. kick.com shows it on the account avatar, which is also remembered, because the
   * dashboards have no such avatar. Other avatars there belong to other people, so only the
   * account button counts.
   */
  function ownName() {
    if (DASHBOARD) {
      return savedName || validName(document.querySelector('[data-testid="navbar-account"] img[alt]')?.alt.trim());
    }
    return validName(document.querySelector(OWN_AVATAR)?.alt.trim());
  }

  function rememberName() {
    const name = DASHBOARD ? "" : ownName();
    if (name && name !== savedName) {
      savedName = name;
      chrome.storage.local.set({ [OWN_KEY]: name }).catch(() => {});
    }
  }

  function currentChannel() {
    const [first = "", second] = location.pathname.split("/").filter(Boolean);
    if (first === "popout" && second) {
      return slug(second);
    }
    if (DASHBOARD) {
      if (first === "moderator" && second) {
        return slug(second);
      }
      // your own stream
      return first === "stream" && ownName() ? slug(ownName()) : null;
    }
    return first && !NOT_CHANNELS.has(first.toLowerCase()) ? slug(first) : null;
  }

  function createBadge() {
    const badge = document.createElement("span");
    badge.className = `${BADGE} km-tier`;
    badge.setAttribute("role", "img");
    badge.setAttribute("aria-label", BADGE_NAME);
    badge.innerHTML = KickModLook.BADGE_GLYPH; // constant markup
    return badge;
  }

  // ---------- the bubble over the badge ----------
  let tip = null;
  let tipFor = null;

  function placeTip() {
    const anchor = tipFor.getBoundingClientRect();
    const middle = anchor.left + anchor.width / 2;
    const width = tip.offsetWidth;
    const left = Math.max(4, Math.min(middle - width / 2, innerWidth - width - 4));
    const below = anchor.top < tip.offsetHeight + 10;
    tip.toggleAttribute("data-below", below);
    tip.style.left = `${left}px`;
    tip.style.top = `${below ? anchor.bottom + 7 : anchor.top - tip.offsetHeight - 7}px`;
    tip.style.setProperty("--km-arrow", `${middle - left}px`);
  }

  function hideTip() {
    tip?.remove();
    tipFor = null;
  }

  function showTip(badge) {
    if (!tip) {
      tip = document.createElement("div");
      tip.className = "kickmod-tip";
      tip.setAttribute("role", "tooltip");
      tip.textContent = BADGE_NAME;
    }
    tipFor = badge;
    document.body.appendChild(tip); // outside the chat, so nothing there moves or clips it
    placeTip();
  }

  function onPointerOver(event) {
    const badge = event.target.closest?.(`.${BADGE}`) || null;
    if (badge && badge !== tipFor) {
      showTip(badge);
    } else if (!badge && tipFor) {
      hideTip();
    }
  }

  /** Chat scrolls under a resting pointer: follow the badge, or let go once it has moved away. */
  function onScroll() {
    if (!tipFor) {
      return;
    }
    if (tipFor.isConnected && tipFor.matches(":hover")) {
      placeTip();
    } else {
      hideTip();
    }
  }

  /** What a chat name should carry right now. */
  function decorationFor(name, own) {
    if (name === own) {
      return { badge: settings.showOwn, color: settings.color, tier: settings.tier };
    }
    const other = settings.showOthers ? others.get(name) : null;
    return { badge: Boolean(other?.badge), color: other?.color || null, tier: other?.tier || 0 };
  }

  function paint(button, color) {
    if (!color) {
      if (button.hasAttribute(COLORED)) {
        button.removeAttribute(COLORED);
        button.removeAttribute("data-km-fx");
        button.style.removeProperty("--km-name");
      }
    } else if (button.getAttribute(COLORED) !== color) {
      button.setAttribute(COLORED, color);
      const effect = KickModLook.effectOf(color);
      if (effect) {
        button.setAttribute("data-km-fx", effect);
        button.style.removeProperty("--km-name");
      } else {
        button.removeAttribute("data-km-fx");
        button.style.setProperty("--km-name", color);
      }
    }
  }

  const badgeColors = new Map(); // role id -> colour read from Kick's badge

  /** [r, g, b] of "#rgb" / "#rrggbb", unless it is white, grey or black. */
  function vividColor(value) {
    const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(value || "")?.[1];
    if (!hex) {
      return null;
    }
    const full = hex.length === 3 ? [...hex].map((c) => c + c).join("") : hex;
    const channels = [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16));
    return Math.max(...channels) - Math.min(...channels) > 60 ? channels : null;
  }

  /** The colour you see on a badge: its topmost layer that is not white (a gradient is averaged). */
  function colorOfBadge(mark) {
    const painted = [...mark.querySelectorAll("svg [fill]")].filter((part) => !part.closest("defs"));
    for (let i = painted.length - 1; i >= 0; i -= 1) {
      const fill = painted[i].getAttribute("fill");
      const id = /^url\(["']?#([^"')]+)/.exec(fill)?.[1];
      const gradient = id && (painted[i].closest("svg").querySelector(`[id="${id}"]`) || document.getElementById(id));
      const values = id ? [...(gradient?.querySelectorAll("stop") || [])].map((stop) => stop.getAttribute("stop-color")) : [fill];
      const colors = values.map(vividColor).filter(Boolean);
      if (colors.length) {
        const mean = [0, 1, 2].map((c) => Math.round(colors.reduce((sum, color) => sum + color[c], 0) / colors.length));
        return `rgb(${mean.join(", ")})`;
      }
    }
    return null;
  }

  /** The highest switched-on role among the badges Kick put before this name, with its colour. */
  function roleOf(button) {
    const line = button.parentElement;
    for (const role of KickModLook.ROLES) {
      const mark = settings.highlight[role.id] && line.querySelector(`[data-testid="identity-badge-${role.id}"]`);
      if (mark) {
        if (!badgeColors.has(role.id)) {
          const color = colorOfBadge(mark);
          if (color) {
            badgeColors.set(role.id, color);
          }
        }
        return { id: role.id, color: settings.colors[role.id] || badgeColors.get(role.id) || role.color };
      }
    }
    return null;
  }

  const REPLY_COLOR = "#53fc18"; // a reply to you, from someone without a highlighted role

  /** Is this reply card addressed to you? Only the part before the quote counts, in any language. */
  function repliesTo(card, own) {
    const header = card.querySelector(":scope > button");
    const addressed = header?.textContent.split(":")[0] || "";
    const escaped = own.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return Boolean(own) && new RegExp(`(^|[^a-z0-9_])@?${escaped}([^a-z0-9_]|$)`, "i").test(addressed);
  }

  // Kick's "Thread" drawer re-uses the chat list, id and all: its list sits right under a titled
  // panel, the chat's own does not. The same test in any language.
  function inThread(element) {
    const box = element.closest("#chatroom-messages")?.parentElement;
    return Boolean(box?.classList.contains("flex-1") && box.parentElement?.querySelector(":scope > div > h2"));
  }

  function highlight(buttons, own) {
    const rows = new Map(); // message -> role; in a reply the sender's name comes last and wins
    const anyOn = Object.values(settings.highlight).some(Boolean);
    // none on Home or in the "Thread" drawer; rows left out here also lose an outline they have
    const outlined = onHome() ? [] : buttons.filter((button) => !inThread(button));
    outlined.forEach((button) => {
      const line = button.closest(".break-words, .wrap-break-word");
      // a reply: the card around "Replying to ..." and the message line, not the line alone
      const card = line?.parentElement;
      const reply = Boolean(card?.classList.contains("flex-col") && card.querySelector(":scope > button") && card.closest("#chatroom-messages"));
      const row = reply ? card : line;
      if (!row) {
        return;
      }
      if (own && button.textContent.trim().toLowerCase() === own) {
        rows.set(row, null); // your own messages are never outlined
        return;
      }
      let role = roleOf(button);
      if (!role && anyOn && reply && repliesTo(card, own)) {
        role = { id: "reply", color: REPLY_COLOR };
      }
      rows.set(row, role);
    });
    document.querySelectorAll(`[${ROLED}]`).forEach((row) => {
      if (!rows.get(row)) {
        row.removeAttribute(ROLED);
        row.style.removeProperty("--km-role");
      }
    });
    rows.forEach((role, row) => {
      if (role && (row.getAttribute(ROLED) !== role.id || row.style.getPropertyValue("--km-role") !== role.color)) {
        row.setAttribute(ROLED, role.id);
        row.style.setProperty("--km-role", role.color);
      }
    });
  }

  /** Make the chat match. Kick reuses chat rows, so stale decorations are removed too. */
  function draw() {
    flagHome();
    const own = channel ? ownName().toLowerCase() : "";
    const buttons = [...document.querySelectorAll(NAME_BUTTON)].filter((button) => !button.closest(SYSTEM_NOTICE));
    const senders = new Set(buttons);
    buttons.forEach((button) => {
      const badge = button.previousElementSibling?.classList.contains(BADGE) ? button.previousElementSibling : null;
      const name = button.textContent.trim().toLowerCase();
      const wanted = channel ? decorationFor(name, own) : { badge: false, color: null };
      if (!wanted.badge) {
        badge?.remove();
      } else {
        const shown = badge || createBadge();
        if (shown.dataset.kmTier !== String(wanted.tier)) {
          shown.dataset.kmTier = String(wanted.tier);
        }
        if (!badge) {
          button.before(shown);
        }
      }
      paint(button, wanted.color);
    });
    // Kick re-uses elements: take everything off whatever is no longer a sender's name
    document.querySelectorAll(`.${BADGE}`).forEach((badge) => {
      if (!senders.has(badge.nextElementSibling)) {
        badge.remove();
      }
    });
    document.querySelectorAll(`[${COLORED}]`).forEach((button) => {
      if (!senders.has(button)) {
        paint(button, null);
      }
    });
    highlight(buttons, own);
    if (tipFor && !tipFor.isConnected) {
      hideTip();
    }
  }

  function show(users) {
    others = new Map(
      users
        .filter((user) => typeof user?.username === "string")
        .map((user) => [
          user.username.toLowerCase(),
          { badge: user.badge === true, color: validColor(user.color), tier: validTier(user.tier) }
        ])
    );
    draw();
  }

  async function sync() {
    const target = channel;
    const username = ownName();
    syncedAt = Date.now();
    sentName = username;
    if (!target) {
      show([]);
      return;
    }
    if (document.visibilityState === "visible" && document.getElementById("chatroom-messages")) {
      chrome.runtime.sendMessage({ type: "KICKMOD_ACTIVITY" }).catch(() => {});
    }
    const sharing = settings.showOwn || Boolean(settings.color);
    // one more report after switching both off, so the server drops us at once
    const share =
      username && (sharing || shared)
        ? { username, badge: settings.showOwn, color: settings.color, tier: settings.tier }
        : null;
    if (!share && !settings.showOthers) {
      show([]);
      return;
    }
    shared = Boolean(share) && sharing;
    let result = null;
    try {
      result = await chrome.runtime.sendMessage({
        type: "KICKMOD_BADGE_SYNC",
        channel: target,
        share,
        list: settings.showOthers
      });
    } catch {
      /* the extension was reloaded or the worker is gone */
    }
    // a failed call (server down, rate limit) keeps what is shown instead of wiping everyone's badges
    if (target === channel && !result?.failed) {
      show(result?.users || []);
    }
  }

  /** In-site navigation, a late-rendering avatar, or simply time for the next heartbeat. */
  function check() {
    if (!alive()) {
      shutdown();
      return;
    }
    rememberName();
    flagHome();
    // nothing watches the page on Home, so take off anything left over from where you came from
    if (onHome() && document.querySelector(`[${ROLED}]`)) {
      highlight([], "");
    }
    const next = currentChannel();
    const changed = next !== channel;
    if (changed) {
      channel = next;
      shared = false;
      show([]); // takes every decoration off the page
    }
    // asleep wherever there is no channel chat (Home, Browse, ...): nothing watches the page there
    if (channel) {
      watchPage();
    } else {
      sleepPage();
    }
    if (changed || ownName() !== sentName || Date.now() - syncedAt >= SYNC_MS) {
      sync();
    }
  }

  /** Start decorating: directly in the callback, so a new message never shows without its badge first. */
  /** Where the badge pictures live, for look.css (a relative address there would point at kick.com). */
  function publishBadgeImages() {
    ["scout", "hyper", "mod", "godmode"].forEach((name, index) => {
      document.documentElement.style.setProperty(`--km-badge-${index}`, `url("${chrome.runtime.getURL(`icons/badges/${name}.png`)}")`);
    });
  }

  function watchPage() {
    if (observer) {
      return;
    }
    publishBadgeImages();
    observer = new MutationObserver(draw);
    observer.observe(document.documentElement, { childList: true, subtree: true, characterData: true });
    document.addEventListener("pointerover", onPointerOver, true);
    document.addEventListener("scroll", onScroll, true);
    draw();
  }

  function sleepPage() {
    if (!observer) {
      return;
    }
    observer.disconnect();
    observer = null;
    hideTip();
    document.removeEventListener("pointerover", onPointerOver, true);
    document.removeEventListener("scroll", onScroll, true);
  }

  function shutdown() {
    sleepPage();
    clearInterval(timer);
    clearTimeout(reloadTimer);
    channel = null;
    settings.highlight = {};
    show([]);
  }

  async function load() {
    const data = await chrome.storage.local.get([...Object.values(KEYS), ACTIVE_KEY, OWN_KEY]);
    savedName = validName(data[OWN_KEY]);
    const fallback = data[KEYS.old] !== false;
    settings = {
      showOwn: data[KEYS.showOwn] ?? fallback,
      showOthers: data[KEYS.showOthers] ?? fallback,
      color: data[KEYS.colorOn] ? validColor(data[KEYS.color]) || KickModLook.DEFAULT_NAME_COLOR : null,
      tier: KickModLook.tierFor(data[ACTIVE_KEY]),
      highlight: KickModLook.highlightSettings(data[KEYS.highlight]),
      colors: KickModLook.roleColors(data[KEYS.colors])
    };
  }

  // for kick-typing.js
  globalThis.KickModChat = { channel: () => channel, name: () => ownName() };

  function start() {
    timer = setInterval(check, NAV_CHECK_MS);
    // Kick navigates without reloading: notice it at once where the browser says so
    globalThis.navigation?.addEventListener("navigatesuccess", check);
    window.addEventListener("popstate", check);
    check(); // wakes the page watch when this is a channel
  }

  chrome.storage.onChanged.addListener((changes, area) => {
    // the seconds tick all the time; only a new tier changes anything
    const newTier = changes[ACTIVE_KEY] && KickModLook.tierFor(changes[ACTIVE_KEY].newValue) !== settings.tier;
    const newName = changes[OWN_KEY] && changes[OWN_KEY].newValue !== savedName; // seen in another tab
    // a colour being dragged in the popup's picker: repaint at once, nothing to send
    if (area === "local" && changes[KEYS.colors] && Object.keys(changes).length === 1) {
      settings.colors = KickModLook.roleColors(changes[KEYS.colors].newValue);
      draw();
      return;
    }
    if (area === "local" && (newTier || newName || Object.values(KEYS).some((key) => changes[key]))) {
      // rapid clicks on the switches: only the last state is loaded and sent
      clearTimeout(reloadTimer);
      reloadTimer = setTimeout(() => {
        load()
          .then(() => {
            draw();
            return sync();
          })
          .catch(() => {});
      }, TOGGLE_DEBOUNCE_MS);
    }
  });
  load()
    .catch(() => {})
    .finally(start);
})();
