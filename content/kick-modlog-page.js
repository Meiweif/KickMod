/*
 * Runs in the page's own world. Kick tells every viewer about bans, timeouts and their lifting but
 * writes the notice only into a moderator's chat. This hands the same notice to Kick's own chat
 * store for everyone else, so Kick draws it as an ordinary row of its list: its classes, icons,
 * wording and user cards, measured and placed like any message. Nothing is added to the chat's DOM.
 * While you read older messages it also keeps them in place as Kick removes a banned person's.
 * It only listens to the chat socket the page already has open; it sends nothing. Deleted messages
 * are kick-deleted-page.js.
 *
 * It also lets the statistics page read this tab's chat when asked (kick-relay.js): the sockets
 * and the chats they carry are noted on <html>, and a chat's events are handed over while the
 * statistics page wants them.
 */
(() => {
  // Kick creates its store and sockets only once. Keep the discovery hooks
  // for the document lifetime and subscribe only while KickMod is enabled.
  let running = false;
  const unsubscribe = [];
  const pending = new Set();
  const ENABLED = "data-km-modlog"; // set on <html> by kick-declutter.js from the popup switch
  const OURS = "km-mod-"; // starts the id of every entry added here
  // rendered by Kick only for people who can moderate: they get Kick's own notice
  const MOD_ACTIONS = '#chatroom-messages [style*="--chatroom-mod-actions-display"]';
  const SETTLE_MS = 350; // let Kick remove the banned person's messages first
  const SAME_EVENT_MS = 3000; // the same action can arrive on more than one chat channel
  // set on <html>: what became of the last ban or unban this tab heard of, for finding out why a
  // notice is missing. No names. Absent means no such event has reached this tab.
  const STATUS = "data-km-modlog-status";

  const WANTED = "data-km-relay"; // chat ids the statistics page wants, set by kick-relay.js
  const ROOMS = "data-km-socket-rooms"; // chat ids this page's sockets carry, with when they last spoke
  const ROOM_CHANNEL = /^chatrooms?[._](\d+)/; // chatrooms.ID.v2, chatrooms.ID, chatroom_ID

  const sockets = new Set(); // { rooms: Set, spokeAt }
  let roomsAt = 0;
  const seen = new Map(); // action -> when it arrived
  let added = 0;

  // Kick's chat store (zustand) is not reachable from outside. It puts its methods on its hook with
  // Object.assign as it is created, which is noted here.
  let chatStore = null;
  const nativeAssign = Object.assign;
  function assign(target, ...sources) {
    const result = nativeAssign(target, ...sources);
    const api = sources[0];
    if (typeof api?.getState === "function" && typeof api.setState === "function") {
      const state = api.getState();
      if (typeof state?.addEntry === "function" && typeof state.handleBanUserEvent === "function") {
        chatStore = api;
        if (running) watchStore();
        if (Object.assign === assign) {
          Object.assign = nativeAssign; // nothing else to learn
        }
      }
    }
    return result;
  }
  Object.assign = assign;

  const BOTTOM_PX = 10; // what Kick itself counts as the bottom

  /*
   * "Keep banned users' messages". Kick's ban handler treats people differently: for moderators it
   * keeps the banned or timed-out person's messages and marks them (ui_metadata.deleted
   * "mod_ban" / "mod_timeout"), and Kick draws them struck through with "(Banned)" or
   * "(Timed out)"; for everyone else it drops them from the chat. With the switch on, everyone
   * gets the moderators' way: the messages stay, marked, and Kick draws them itself. Only Kick's
   * data is changed, never the chat's DOM, so a row Kick re-uses for another message cannot keep
   * the mark. Switched off, or for moderators, Kick's own handler runs untouched.
   */
  const KEEP_BANNED = "data-km-keep-banned"; // set on <html> by kick-declutter.js
  const WRAPPED = Symbol("kickmod keep banned");

  function watchStore() {
    const api = chatStore;
    if (!api) return;
    unsubscribe.push(api.subscribe(holdPlace));
    keepBannedMessages(api);
    unsubscribe.push(api.subscribe(() => keepBannedMessages(api)));
  }

  function keepBannedMessages(api) {
    const current = api.getState().handleBanUserEvent;
    if (typeof current !== "function" || current[WRAPPED]) {
      return;
    }
    const original = current;
    function handleBanUserEvent(event, ...rest) {
      const state = api.getState();
      const id = event?.user?.id;
      if (!document.documentElement.hasAttribute(KEEP_BANNED) || state.userCanModerate || id == null) {
        return original.call(this, event, ...rest);
      }
      // the same test and the same marks as Kick's moderator branch
      const mark = event.expires_at ? "mod_timeout" : "mod_ban";
      api.setState((now) => ({
        entries: now.entries.map((entry) =>
          entry?.type === "message" && entry.data?.sender?.id === id && !entry.data.ui_metadata?.deleted
            ? { ...entry, data: { ...entry.data, ui_metadata: { ...entry.data.ui_metadata, deleted: mark } } }
            : entry
        )
      }));
      return undefined;
    }
    handleBanUserEvent[WRAPPED] = original;
    api.setState({ handleBanUserEvent });
  }

  // Kick's "Thread" drawer re-uses the chat list's id: its list sits right under a titled panel
  const isThreadList = (list) =>
    Boolean(list.parentElement?.classList.contains("flex-1") && list.parentElement.parentElement?.querySelector(":scope > div > h2"));
  const mainChat = () => [...document.querySelectorAll('[id="chatroom-messages"]')].find((list) => !isThreadList(list)) || null;

  /** Kick keys each chat row by its entry's id. */
  function keyOf(row) {
    const name = Object.keys(row).find((key) => key.startsWith("__reactFiber$"));
    return name ? row[name].key : null;
  }

  /** Whether the row can be seen: Kick floats the pinned message over the top of the list. */
  function uncovered(row) {
    const box = row.getBoundingClientRect();
    return row.contains(document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2));
  }

  /**
   * A ban removes that person's messages from a viewer's chat, and Kick leaves the scroll position
   * as it was: removed rows above what you are reading make it jump. The first row you can see that
   * stays is noted, and the list is scrolled by as much as that row moved, before it is painted.
   */
  function holdPlace(state, previous) {
    if (state.entries === previous.entries || !document.documentElement.hasAttribute(ENABLED)) {
      return;
    }
    const chat = mainChat();
    if (!chat || chat.scrollHeight - chat.scrollTop - chat.clientHeight < BOTTOM_PX) {
      return; // following the newest message: Kick keeps it at the bottom itself
    }
    const kept = new Set(state.entries.map((entry) => String(entry.id)));
    if (previous.entries.every((entry) => kept.has(String(entry.id)))) {
      return; // nothing was removed
    }
    const top = chat.getBoundingClientRect().top;
    const staying = [...chat.querySelectorAll("[data-index]")]
      .filter((row) => row.getBoundingClientRect().bottom > top && kept.has(keyOf(row)))
      .sort((one, two) => Number(one.dataset.index) - Number(two.dataset.index));
    const anchor = staying.find(uncovered) || staying[0];
    if (!anchor) {
      return;
    }
    const target = anchor.getBoundingClientRect().top;
    // Called as React changes the list, in the same task, so no frame shows the jump. It renders a
    // second time once new rows are measured, hence not only the first change. Where the row is on
    // screen is compared, so a correction the list made itself is not made twice.
    const observer = new MutationObserver(() => {
      const moved = anchor.isConnected ? anchor.getBoundingClientRect().top - target : 0;
      if (Math.abs(moved) >= 1) {
        chat.scrollTop += moved;
      }
    });
    observer.observe(chat, { childList: true, subtree: true, attributes: true, attributeFilter: ["style"] });
    setTimeout(() => observer.disconnect(), 0);
  }

  const slug = (name) => String(name || "").toLowerCase().replace(/_/g, "-");

  // channel, popout and moderator pages only; Home's mini chat gets no notices
  const onChatRoute = () => {
    return !document.dispatchEvent(new Event("kickmod:channel-route", { cancelable: true }));
  };

  /** Why this tab writes no notice, or null when it does. */
  function skipReason() {
    if (!document.documentElement.hasAttribute(ENABLED)) {
      return "feed is off";
    }
    // moderators, the broadcaster and every dashboard visitor get Kick's own notice
    if (location.hostname === "dashboard.kick.com") {
      return "dashboard";
    }
    if (!onChatRoute()) {
      return "not a channel page";
    }
    if (!chatStore) {
      return "Kick's chat store was not found";
    }
    if (chatStore.getState().userCanModerate || document.querySelector(MOD_ACTIONS)) {
      return "moderator: Kick writes its own";
    }
    return null;
  }

  /** The entry Kick itself adds to a moderator's chat. */
  function add(action) {
    const skipped = skipReason();
    document.documentElement.setAttribute(STATUS, `${action.kind}: ${skipped || "written"}`);
    if (skipped) {
      return;
    }
    added += 1;
    chatStore.getState().addEntry({
      id: `${OURS}${Date.now()}-${added}`,
      type: "mod_action",
      data: {
        action: action.kind,
        by: action.by,
        target: action.user,
        duration: action.minutes,
        created_at: new Date().toISOString()
      }
    });
  }

  /** Switching the feed off takes the notices out of the chat again. */
  const feed = new MutationObserver(() => {
    if (chatStore && !document.documentElement.hasAttribute(ENABLED)) {
      chatStore.setState((state) => ({ entries: state.entries.filter((entry) => !String(entry.id).startsWith(OURS)) }));
    }
  });

  /** What a ban or unban event amounts to. "permanent" tells the two kinds of each apart. */
  function read(event, data) {
    const lifted = event.endsWith("UserUnbannedEvent");
    const user = data?.user;
    const by = lifted ? data?.unbanned_by : data?.banned_by;
    if (!user?.username || !by?.username) {
      return null;
    }
    if (lifted) {
      return { kind: data.permanent === false ? "remove_timeout" : "unban", user, by };
    }
    const minutes = Number(data.duration) || Math.round((Date.parse(data.expires_at) - Date.now()) / 60000);
    return { kind: data.permanent === true || !(minutes > 0) ? "ban" : "timeout", user, by, minutes };
  }

  function onModeration(event, data) {
    if (data?.actor_redacted) return;
    const action = read(event, data);
    if (!action) {
      return;
    }
    const id = `${event}:${data.id}:${slug(action.user.username)}`;
    if (Date.now() - (seen.get(id) || 0) < SAME_EVENT_MS) {
      return;
    }
    seen.set(id, Date.now());
    const timer = setTimeout(() => {
      pending.delete(timer);
      if (running) add(action);
    }, SETTLE_MS);
    pending.add(timer);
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
    if (!running) return;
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
    if (!wanted && !moderation && entry.rooms.size) {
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
      const data = KickModPrivacy.relayData(message.event, message.data);
      if (room) {
        if (!entry.rooms.has(room)) {
          entry.rooms.add(room);
          publishRooms(true);
        }
        if (wanted?.split(",").includes(room)) {
          document.dispatchEvent(
            new CustomEvent("kickmod:relay", {
              detail: JSON.stringify({ chatroom: room, event: message.event, data })
            })
          );
        }
      }
      if (/^App\\Events\\User(Banned|Unbanned)Event$/.test(message.event)) {
        onModeration(message.event, parse(data));
      }
    });
  }

  const NativeWebSocket = window.WebSocket;
  window.WebSocket = new Proxy(NativeWebSocket, {
    construct(target, args, newTarget) {
      const socket = Reflect.construct(target, args, newTarget);
      if (/(\.kick\.com|\.pusher\.com)\//.test(String(args[0]))) {
        const entry = { socket, rooms: new Set(), spokeAt: Date.now() };
        entry.read = (event) => onFrame(entry, event);
        sockets.add(entry);
        if (running) socket.addEventListener("message", entry.read);
        socket.addEventListener("close", () => {
          socket.removeEventListener("message", entry.read);
          sockets.delete(entry);
          publishRooms(true);
        });
        const send = socket.send;
        socket.send = function (data) {
          if (running) noteSubscription(entry, data);
          return send.call(this, data);
        };
      }
      return socket;
    }
  });

  KickModPageRuntime.mount(() => {
    running = true;
    watchStore();
    feed.observe(document.documentElement, { attributes: true, attributeFilter: [ENABLED] });
    for (const entry of sockets) entry.socket.addEventListener("message", entry.read);
    if (sockets.size) publishRooms(true);
    return () => {
      running = false;
      feed.disconnect();
      pending.forEach(clearTimeout);
      pending.clear();
      seen.clear();
      for (const entry of sockets) {
        entry.socket.removeEventListener("message", entry.read);
        entry.rooms.clear(); // Kick may switch rooms while the extension is off
      }
      document.documentElement.removeAttribute(ROOMS);
      document.documentElement.removeAttribute(STATUS);
      unsubscribe.splice(0).forEach((off) => off?.());
      if (chatStore) {
        const original = chatStore.getState().handleBanUserEvent?.[WRAPPED];
        if (original) chatStore.setState({ handleBanUserEvent: original });
        if (added) {
          chatStore.setState((state) => ({ entries: state.entries.filter((entry) => !String(entry.id).startsWith(OURS)) }));
          added = 0;
        }
      }
    };
  });
})();
