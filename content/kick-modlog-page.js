/*
 * Runs in the page's own world. Kick tells every viewer about bans, timeouts and their lifting but
 * writes the notice only into a moderator's chat. This writes the same notice, with Kick's own
 * classes, icons and wording, for everyone else. It only listens to the chat
 * socket the page already has open; it sends nothing.
 *
 * It also lets the statistics page read this tab's chat when asked (kick-relay.js): the sockets
 * and the chats they carry are noted on <html>, and a chat's events are handed over while the
 * statistics page wants them.
 */
(() => {
  const ENABLED = "data-km-modlog"; // set on <html> by kick-declutter.js from the popup switch
  const OURS = "data-km-mod-notice";
  const CHAT = "chatroom-messages";
  const ROW = "[data-index]";
  // rendered by Kick only for people who can moderate: they get Kick's own notice
  const MOD_ACTIONS = `#${CHAT} [style*="--chatroom-mod-actions-display"]`;
  const SETTLE_MS = 350; // let Kick remove the banned person's messages first
  const MAX_NOTICES = 60;
  // Kick's "Prohibited", "Hourglass" and "UnbanRequest" icons
  const PROHIBITED =
    "M10 1.67a8.34 8.34 0 1 0 0 16.67 8.34 8.34 0 0 0 0-16.67m4.76 4.76-8.33 8.33a.8.8 0 0 1-.6.24.83.83 0 0 1-.6-1.42l8.34-8.33a.83.83 0 1 1 1.18 1.18";
  const HOURGLASS =
    "M16.67 4.25v-.92c0-.91-.75-1.66-1.67-1.66H5c-.92 0-1.67.75-1.67 1.66v.92c0 .48.2.93.56 1.24l4.98 4.44-4.89 3.73c-.41.31-.65.8-.65 1.32v1.68c0 .91.75 1.66 1.66 1.66h10c.92 0 1.67-.75 1.67-1.66v-1.68c0-.51-.24-1-.66-1.32l-4.9-3.73 5-4.44c.35-.31.55-.76.55-1.24zm-1.67 0-5 4.44-5-4.44v-.92h10z";
  const LIFTED = [
    "M15 16.67H6.18l-1.6 1.6q.2.07.42.06h10c.92 0 1.67-.75 1.67-1.66V6.18L15 7.85z",
    "M10.83 14.17v-2.15l-1.66 1.66v.49a.83.83 0 1 0 1.66 0m3.25-5.39L12.95 9.9q.18.09.38.09.34 0 .6-.24a.84.84 0 0 0 .14-.98M18.1 1.9a.83.83 0 0 0-1.18 0l-2.25 2.26-3-2.5H5c-.92 0-1.67.76-1.67 1.67V15.5l-1.42 1.43a.83.83 0 0 0 .59 1.41q.33 0 .6-.24l15-15a.83.83 0 0 0 0-1.17zM5 3.34h6.07l2.4 2.01-1.39 1.4-1.49-1.5a.86.86 0 0 0-1.18 0L6.08 8.58a.84.84 0 0 0 0 1.18c.32.32.85.32 1.18 0l1.9-1.92v1.82L5 13.82zm5.9 4.59-.07.07v-.15z"
  ];
  // the four notices Kick writes for moderators: its own sentence key and icon for each
  const KINDS = {
    ban: { key: "mod_banned_user", icon: [PROHIBITED] },
    timeout: { key: "mod_timed_out_user", icon: [HOURGLASS] },
    unban: { key: "mod_unbanned_user", icon: LIFTED },
    remove_timeout: { key: "mod_removed_timeout_user", icon: LIFTED }
  };
  const SAME_EVENT_MS = 3000; // the same action can arrive on more than one chat channel
  // used only if the page's own wording cannot be found
  const FALLBACK = {
    en: {
      mod_banned_user: "<moderatorHTML></moderatorHTML> banned <userHTML></userHTML>",
      mod_timed_out_user: "<moderatorHTML></moderatorHTML> timed out <userHTML></userHTML> for <durationHTML></durationHTML>",
      mod_unbanned_user: "<moderatorHTML></moderatorHTML> unbanned <userHTML></userHTML>",
      mod_removed_timeout_user: "<moderatorHTML></moderatorHTML> removed timeout on <userHTML></userHTML>"
    },
    ru: {
      mod_banned_user: "<moderatorHTML></moderatorHTML> заблокировал <userHTML></userHTML>",
      mod_timed_out_user: "<moderatorHTML></moderatorHTML> отправил в тайм-аут <userHTML></userHTML> на <durationHTML></durationHTML>",
      mod_unbanned_user: "<moderatorHTML></moderatorHTML> разблокировал <userHTML></userHTML>",
      mod_removed_timeout_user: "<moderatorHTML></moderatorHTML> отменил(-а) тайм-аут для <userHTML></userHTML>"
    },
    tr: {
      mod_banned_user: "<moderatorHTML></moderatorHTML>, <userHTML></userHTML> isimli kullanıcıyı yasakladı",
      mod_timed_out_user: "<moderatorHTML></moderatorHTML>, <userHTML></userHTML> isimli kullanıcıyı <durationHTML></durationHTML> süreliğine sohbetten uzaklaştırdı",
      mod_unbanned_user: "<moderatorHTML></moderatorHTML>, <userHTML></userHTML> isimli kullanıcının yasağını kaldırdı",
      mod_removed_timeout_user: "<moderatorHTML></moderatorHTML>, <userHTML></userHTML> isimli kullanıcının uzaklaştırma yasağını kaldırdı"
    },
    zh: {
      mod_banned_user: "<moderatorHTML></moderatorHTML> 已禁止 <userHTML></userHTML>",
      mod_timed_out_user: "<moderatorHTML></moderatorHTML> 已暂停 <userHTML></userHTML> <durationHTML></durationHTML>",
      mod_unbanned_user: "<moderatorHTML></moderatorHTML> 已解禁 <userHTML></userHTML>",
      mod_removed_timeout_user: "<moderatorHTML></moderatorHTML> 解除了 <userHTML></userHTML> 的禁言"
    },
    ja: {
      mod_banned_user: "<moderatorHTML></moderatorHTML>は<userHTML></userHTML>をBANしました。",
      mod_timed_out_user: "<moderatorHTML></moderatorHTML>は<userHTML></userHTML>を<durationHTML></durationHTML>の間タイムアウトにしました。",
      mod_unbanned_user: "<moderatorHTML></moderatorHTML>は<userHTML></userHTML>をBAN解除しました。",
      mod_removed_timeout_user: "<moderatorHTML></moderatorHTML> は<userHTML></userHTML>のタイムアウトを削除しました。"
    },
    es: {
      mod_banned_user: "<moderatorHTML></moderatorHTML> baneó a <userHTML></userHTML>",
      mod_timed_out_user: "<moderatorHTML></moderatorHTML> suspendió a <userHTML></userHTML> por <durationHTML></durationHTML>",
      mod_unbanned_user: "<moderatorHTML></moderatorHTML> desbaneó a <userHTML></userHTML>",
      mod_removed_timeout_user: "<moderatorHTML></moderatorHTML> eliminó la suspensión de <userHTML></userHTML>"
    },
    ar: {
      mod_banned_user: "<moderatorHTML></moderatorHTML> حظَر<userHTML></userHTML>",
      mod_timed_out_user: "<moderatorHTML></moderatorHTML> أوقف مؤقتاً <userHTML></userHTML> لمدة <durationHTML></durationHTML>",
      mod_unbanned_user: "<moderatorHTML></moderatorHTML> ألغى حظر <userHTML></userHTML>",
      mod_removed_timeout_user: "<moderatorHTML></moderatorHTML> أزال المهلة عن <userHTML></userHTML>"
    },
    pl: {
      mod_banned_user: "<moderatorHTML></moderatorHTML> zbanował <userHTML></userHTML>",
      mod_timed_out_user: "<moderatorHTML></moderatorHTML> wyciszył <userHTML></userHTML> na <durationHTML></durationHTML>",
      mod_unbanned_user: "<moderatorHTML></moderatorHTML> odbanował <userHTML></userHTML>",
      mod_removed_timeout_user: "<moderatorHTML></moderatorHTML> usunął ograniczenie z użytkownika <userHTML></userHTML>"
    }
  };
  const UNITS = [
    ["years", 315576e5], ["months", 26298e5], ["weeks", 6048e5], ["days", 864e5],
    ["hours", 36e5], ["minutes", 6e4], ["seconds", 1e3]
  ];

  const WANTED = "data-km-relay"; // chat ids the statistics page wants, set by kick-relay.js
  const ROOMS = "data-km-socket-rooms"; // chat ids this page's sockets carry, with when they last spoke
  const ROOM_CHANNEL = /^chatrooms?[._](\d+)/; // chatrooms.ID.v2, chatrooms.ID, chatroom_ID

  const notices = []; // { key, sender, node, path }
  const sockets = new Set(); // { rooms: Set, spokeAt }
  let roomsAt = 0;
  const seen = new Map(); // action -> when it arrived
  const wordings = new Map();
  let frame = 0;

  const slug = (name) => String(name || "").toLowerCase().replace(/_/g, "-");

  // Kick's "Thread" drawer re-uses the chat list, id and all, and can come first on the page:
  // its list sits right under a titled panel, the chat's own does not
  const isThreadList = (list) =>
    Boolean(list.parentElement?.classList.contains("flex-1") && list.parentElement.parentElement?.querySelector(":scope > div > h2"));
  const chatLists = () => [...document.querySelectorAll(`[id="${CHAT}"]`)];
  const mainChat = () => chatLists().find((list) => !isThreadList(list)) || null;

  const pageLanguage = () => document.documentElement.lang || "en";

  /** Kick's own sentence, from the translations it ships inside the page. */
  function wording(name) {
    const id = `${pageLanguage()}:${name}`;
    if (wordings.has(id)) {
      return wordings.get(id);
    }
    // inside a script the quotes are escaped: \"key\":\"value\"
    const pattern = new RegExp(`\\\\"${name}\\\\":\\\\"(.*?)(?<!\\\\)\\\\"`);
    let found = null;
    for (const script of document.scripts) {
      const match = !script.src && script.textContent.includes(name) && pattern.exec(script.textContent);
      if (match) {
        try {
          found = JSON.parse(`"${match[1]}"`);
        } catch {
          continue;
        }
        break;
      }
    }
    if (found?.includes("<userHTML>")) {
      wordings.set(id, found);
      return found;
    }
    return (FALLBACK[pageLanguage().slice(0, 2)] || FALLBACK.en)[name];
  }

  /** "5 minutes", worded the way Kick words it. */
  function duration(minutes) {
    let rest = minutes * 60000;
    const parts = {};
    UNITS.forEach(([unit, ms]) => {
      if (rest >= ms) {
        parts[unit] = Math.floor(rest / ms);
        rest %= ms;
      }
    });
    try {
      return new Intl.DurationFormat(pageLanguage(), { style: "long" }).format(parts);
    } catch {
      return `${minutes} min`;
    }
  }

  function element(tag, className, text) {
    const node = document.createElement(tag);
    node.className = className;
    if (text !== undefined) {
      node.textContent = text;
    }
    return node;
  }

  function icon(paths) {
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    Object.entries({
      width: "20", height: "20", viewBox: "0 0 20 20", fill: "rgb(255, 157, 0)",
      class: "inline-block shrink-0 mr-1 inline h-4 w-4", "aria-hidden": "true"
    }).forEach(([name, value]) => svg.setAttribute(name, value));
    paths.forEach((path) => {
      const shape = document.createElementNS(ns, "path");
      shape.setAttribute("fill", "currentColor");
      shape.setAttribute("d", path);
      svg.appendChild(shape);
    });
    return svg;
  }

  /** The same boxes and classes as Kick's moderator notice. */
  function build(action) {
    const outer = element("div", "relative px-2 lg:px-3");
    outer.setAttribute(OURS, action.kind);
    outer.style.marginTop = "2px"; // the gap between chat rows
    const box = element("div", "w-full min-w-0 shrink-0 rounded bg-surface-bg-highest px-2 py-[4px] wrap-break-word");
    box.style.fontSize = "var(--chatroom-font-size)";

    const time = element(
      "span",
      "text-neutral pr-1 font-semibold",
      new Date().toLocaleTimeString(pageLanguage(), { hour: "2-digit", minute: "2-digit" })
    );
    time.style.display = "var(--chatroom-timestamps-display)";
    time.style.fontSize = "calc(var(--chatroom-font-size) - 2px)";

    const text = element("span", "text-surface-fg-subtle");
    text.style.fontSize = "calc(100% - 1px)";
    const values = {
      moderatorHTML: () => element("span", "inline font-bold", action.by),
      userHTML: () => element("span", "inline font-bold", action.user),
      durationHTML: () => document.createTextNode(duration(action.minutes))
    };
    wording(KINDS[action.kind].key)
      .split(/<(moderatorHTML|userHTML|durationHTML)><\/\1>/)
      .forEach((part, index) => text.append(index % 2 ? values[part]() : part));

    box.append(time, icon(KINDS[action.kind].icon), text);
    outer.appendChild(box);
    return outer;
  }

  /** Kick keys each chat row by its message, so the key survives scrolling and re-use. */
  function keyOf(row) {
    const name = Object.keys(row).find((key) => key.startsWith("__reactFiber$"));
    return name ? row[name].key : null;
  }

  const senderOf = (row) => slug(row.querySelector("button.font-bold[title]")?.title);

  /** Put every notice back under the message it followed. */
  function place() {
    frame = 0;
    const chat = mainChat();
    if (!chat) {
      return;
    }
    const enabled = document.documentElement.hasAttribute(ENABLED);
    const rows = new Map([...chat.querySelectorAll(ROW)].map((row) => [keyOf(row), row]));
    notices.forEach((notice) => {
      const row = enabled && notice.path === location.pathname ? rows.get(notice.key) : null;
      if (!row) {
        notice.node.remove();
      } else if (notice.node.parentElement !== row) {
        row.appendChild(notice.node);
      }
    });
  }

  // channel, popout and moderator pages only; Home's mini chat gets no notices
  const NOT_CHANNELS = new Set([
    "browse", "following", "categories", "category", "search", "settings", "dashboard",
    "subscriptions", "transactions", "clips", "videos", "auth", "login", "signup", "wallet",
    "drops", "events", "about", "help", "terms-of-service", "privacy-policy", "community-guidelines"
  ]);
  const onChatRoute = () => {
    const first = location.pathname.split("/").filter(Boolean)[0]?.toLowerCase() || "";
    return first !== "" && !NOT_CHANNELS.has(first);
  };

  let watching = false;

  function schedule() {
    if (!frame && notices.length) {
      frame = requestAnimationFrame(place);
    }
  }

  /** Whether Kick has already written about these two itself (it does for moderators). */
  const kickWroteIt = (chat, action) =>
    [...chat.querySelectorAll(`${ROW} .text-surface-fg-subtle`)].slice(-5).some((line) => {
      const names = [...line.querySelectorAll("button")].map((button) => button.textContent);
      return !line.closest(`[${OURS}]`) && names.includes(action.by) && names.includes(action.user);
    });

  function add(action) {
    const chat = mainChat(); // never the Thread drawer
    // moderators, the broadcaster and every dashboard visitor get Kick's own notice
    if (
      !chat ||
      !onChatRoute() ||
      !document.documentElement.hasAttribute(ENABLED) ||
      location.hostname === "dashboard.kick.com" ||
      document.querySelector(MOD_ACTIONS) ||
      kickWroteIt(chat, action)
    ) {
      return;
    }
    // a ban or timeout removes that person's messages; lifting one removes nothing
    const removed = action.kind === "ban" || action.kind === "timeout" ? action.slug : null;
    const rows = [...chat.querySelectorAll(ROW)].sort((a, b) => Number(a.dataset.index) - Number(b.dataset.index));
    const anchor = rows.reverse().find((row) => !removed || senderOf(row) !== removed);
    if (!anchor) {
      return; // an empty chat has nowhere to put it
    }
    const key = keyOf(anchor);
    const sender = senderOf(anchor);
    // notices that followed this person's messages lost their place with them
    notices.forEach((notice) => {
      if (removed && notice.sender === removed) {
        notice.key = key;
        notice.sender = sender;
      }
    });
    const atBottom = chat.scrollHeight - chat.scrollTop - chat.clientHeight < 40;
    notices.push({ key, sender, node: build(action), path: location.pathname });
    if (!watching) {
      // only once there is a notice to keep in place: Home never gets here
      watching = true;
      new MutationObserver(schedule).observe(document, { childList: true, subtree: true, attributes: true, attributeFilter: [ENABLED] });
    }
    if (notices.length > MAX_NOTICES) {
      notices.shift().node.remove();
    }
    place();
    if (atBottom) {
      // the row grew; the list measures it again over the next frames
      const stick = () => {
        chat.scrollTop = chat.scrollHeight;
      };
      requestAnimationFrame(() => requestAnimationFrame(stick));
      setTimeout(stick, 150);
    }
  }

  /** What a ban or unban event amounts to. "permanent" tells the two kinds of each apart. */
  function read(event, data) {
    const lifted = event.endsWith("UserUnbannedEvent");
    const user = data?.user?.username;
    const by = (lifted ? data?.unbanned_by : data?.banned_by)?.username;
    if (!user || !by) {
      return null;
    }
    if (lifted) {
      return { kind: data.permanent === false ? "remove_timeout" : "unban", user, by };
    }
    const minutes = Number(data.duration) || Math.round((Date.parse(data.expires_at) - Date.now()) / 60000);
    return { kind: data.permanent === true || !(minutes > 0) ? "ban" : "timeout", user, by, minutes };
  }

  function onModeration(event, data) {
    const action = read(event, data);
    if (!action) {
      return;
    }
    const id = `${event}:${data.id}:${action.user}`;
    if (Date.now() - (seen.get(id) || 0) < SAME_EVENT_MS) {
      return;
    }
    seen.set(id, Date.now());
    action.slug = slug(action.user);
    setTimeout(() => add(action), SETTLE_MS); // in order of arrival
  }

  const parse = (text) => {
    try {
      return typeof text === "string" ? JSON.parse(text) : text;
    } catch {
      return null;
    }
  };

  const roomOf = (channel) => ROOM_CHANNEL.exec(String(channel || ""))?.[1] || null;

  /** Which chats the page's sockets carry and how recently each spoke, for the statistics page. */
  function publishRooms(force) {
    const now = Date.now();
    if (!force && now - roomsAt < 1000) {
      return;
    }
    roomsAt = now;
    const rooms = {};
    sockets.forEach((entry) => entry.rooms.forEach((id) => (rooms[id] = Math.max(rooms[id] || 0, entry.spokeAt))));
    document.documentElement.setAttribute(ROOMS, JSON.stringify(rooms));
  }

  /** The chats a socket asks for. */
  function noteSubscription(entry, data) {
    if (typeof data !== "string" || !data.includes("chatroom")) {
      return;
    }
    data.split("\n").forEach((line) => {
      const request = parse(line);
      const id = roomOf(request?.subscribe?.channel || request?.data?.channel);
      if (id) {
        entry.rooms.add(id);
      }
    });
    publishRooms(true);
  }

  /** Both of Kick's realtime protocols: one JSON object per line, or one per frame. */
  function onFrame(entry, event) {
    entry.spokeAt = Date.now();
    publishRooms(false);
    if (typeof event.data !== "string" || event.data.length < 3) {
      return;
    }
    const wanted = document.documentElement.getAttribute(WANTED);
    const moderation = /User(Un)?[Bb]annedEvent/.test(event.data);
    if (!wanted && !moderation) {
      return;
    }
    event.data.split("\n").forEach((line) => {
      const frameData = parse(line);
      const message = frameData?.push?.pub?.data || frameData;
      const channel = frameData?.push?.channel || frameData?.channel;
      if (!message?.event) {
        return;
      }
      const room = roomOf(channel);
      if (room) {
        entry.rooms.add(room);
        if (wanted?.split(",").includes(room)) {
          document.dispatchEvent(
            new CustomEvent("kickmod:relay", { detail: JSON.stringify({ chatroom: room, event: message.event, data: message.data }) })
          );
        }
      }
      if (/^App\\Events\\User(Banned|Unbanned)Event$/.test(message.event)) {
        onModeration(message.event, parse(message.data));
      }
    });
  }

  const NativeWebSocket = window.WebSocket;
  window.WebSocket = new Proxy(NativeWebSocket, {
    construct(target, args, newTarget) {
      const socket = Reflect.construct(target, args, newTarget);
      if (/(\.kick\.com|\.pusher\.com)\//.test(String(args[0]))) {
        const entry = { rooms: new Set(), spokeAt: Date.now() };
        sockets.add(entry);
        socket.addEventListener("message", (event) => onFrame(entry, event));
        socket.addEventListener("close", () => {
          sockets.delete(entry);
          publishRooms(true);
        });
        const send = socket.send;
        socket.send = function (data) {
          noteSubscription(entry, data);
          return send.call(this, data);
        };
      }
      return socket;
    }
  });

})();
