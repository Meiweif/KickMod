/* global KickModTracker, KickModModeration, KickModApi, KickModConstants, KickModNetRules */

// Runs in the statistics page: Chrome's header rules do not reach WebSockets
// opened by an extension service worker, so the chat socket cannot live there.
//
// Chat comes from, in this order:
//  1. a kick.com tab that has this channel's chat open: its own socket is read (kick-relay.js and
//     kick-modlog-page.js), so KickMod opens no connection of its own and Kick cannot refuse one;
//  2. KickMod's own socket, with Origin set by net-rules.js. If Kick answers its handshake with a
//     refusal (the browser reports it only as a failed connection), this is not repeated for a
//     while, and the tab relay is looked for instead.
const KickModTracker = (() => {
  const KICK_TABS = ["https://kick.com/*", "https://dashboard.kick.com/*"];
  const RELAY_CHECK_MS = 4000; // how often an open Kick tab is asked, which also keeps it relaying
  const MAX_MESSAGES = 5000; // recent messages kept, so a deletion can be told whose and what it was
  const MAX_DELETIONS = 1000;
  const DIRECT_TRIES = 2; // refused handshakes in a row before the socket is left alone
  const DIRECT_PAUSE_MS = 10 * 60 * 1000;
  let directFailures = 0;
  let directBlockedUntil = 0;
  let updateListener = () => {};
  const wsSessions = new Map();
  const pageSessions = new Map();
  // Only for the short repeat check. A missing actor and a withheld actor
  // both display as "unknown", but are different sources of actions.
  const withheld = new WeakSet();

  function getWsSession(slug) {
    const key = KickModApi.normalizeSlug(slug);
    if (!wsSessions.has(key)) {
      wsSessions.set(key, {
        slug: key,
        ws: null,
        chatroomId: null,
        channelId: null,
        provider: null,
        status: "idle",
        lastError: null,
        generation: 0,
        connecting: false,
        reconnectTimer: null,
        reconnectAttempts: 0,
        refreshTimer: null,
        watchdogTimer: null,
        relayTimer: null,
        relay: false, // chat arrives through a Kick tab
        gotData: false, // the current socket has said something
        userLastMessages: {},
        recentMessages: new Map() // message id -> { sender, content }
      });
    }
    return wsSessions.get(key);
  }

  function createPageSession() {
    return {
      startedAt: Date.now(),
      actions: [],
      deletions: [], // deleted messages: in the log, but not counted as bans or timeouts
      messageCount: 0,
      minuteBuckets: new Map(),
      wordMeta: new Map(),
      chatters: new Set(),
      seenEventIds: new Set(),
      revision: 0
    };
  }

  function getPageSession(slug) {
    const key = KickModApi.normalizeSlug(slug);
    if (!pageSessions.has(key)) {
      pageSessions.set(key, createPageSession());
    }
    return pageSessions.get(key);
  }

  /**
   * Written straight from the socket handler: no timer or animation frame in between, so a
   * background or minimised statistics tab updates the kick.com counter at once.
   */
  function publishCounts(slug) {
    const page = pageSessions.get(slug);
    if (!page) {
      return;
    }
    globalThis.chrome?.storage?.local
      .set({
        [`kickmod:liveCounts:${slug}`]: {
          bans: page.actions.filter((a) => a.actionType === "ban").length,
          timeouts: page.actions.filter((a) => a.actionType === "timeout").length,
          at: Date.now()
        }
      })
      .catch(() => {});
  }

  function notifySessionUpdate(slug) {
    updateListener(slug);
  }

  function recordChatWords(page, sender, content) {
    const text = String(content || "");
    const senderKey = KickModModeration.normalizeUsernameKey(sender);
    if (!text.trim() || !senderKey) {
      return;
    }

    const seenInMessage = new Set();
    const re = /[\p{L}\p{N}]{2,}/gu;
    let match;
    while ((match = re.exec(text)) !== null) {
      const display = match[0];
      const key = display.toLowerCase();
      if (key.length < 2 || key.length > 32 || seenInMessage.has(key)) {
        continue;
      }
      seenInMessage.add(key);

      const meta = page.wordMeta.get(key) || { display, totalHits: 0 };
      meta.totalHits += 1;
      page.wordMeta.set(key, meta);
    }
  }

  function getTopWords(page, limit = 5) {
    return [...page.wordMeta.values()]
      .filter((item) => item.totalHits >= 2)
      .sort((a, b) => b.totalHits - a.totalHits)
      .slice(0, limit)
      .map((item) => ({ word: item.display, count: item.totalHits }));
  }

  function minuteKey(ts, startedAt) {
    const minute = Math.floor((ts - startedAt) / 60000);
    return String(Math.max(0, minute));
  }

  function bumpMinuteBucket(page, ts, field) {
    const key = minuteKey(ts, page.startedAt);
    if (!page.minuteBuckets.has(key)) {
      page.minuteBuckets.set(key, { bans: 0, timeouts: 0, messages: 0 });
    }
    page.minuteBuckets.get(key)[field] += 1;
  }

  function beginPageSession(slug) {
    const key = KickModApi.normalizeSlug(slug);
    pageSessions.set(key, createPageSession());
    publishCounts(key);
    return { ok: true, startedAt: pageSessions.get(key).startedAt };
  }

  /** The same event can arrive on more than one subscribed channel. */
  function isDuplicateEvent(page, eventId) {
    if (!eventId) {
      return false;
    }
    if (page.seenEventIds.has(eventId)) {
      return true;
    }
    page.seenEventIds.add(eventId);
    if (page.seenEventIds.size > 5000) {
      page.seenEventIds.delete(page.seenEventIds.values().next().value);
    }
    return false;
  }

  /** Every ban and timeout is its own log record; an unban closes the latest open one. */
  function addAction(page, action, redacted, eventId) {
    const target = KickModModeration.normalizeUsernameKey(action.target);
    if (!KickModModeration.isValidKickUsername(action.target)) {
      return false;
    }

    const now = Date.now();
    const openRecords = page.actions.filter(
      (item) =>
        KickModModeration.normalizeUsernameKey(item.target) === target &&
        !item.unbannedAt &&
        !item.supersededAt
    );

    if (action.actionType === "unban") {
      const latest = openRecords[openRecords.length - 1];
      if (!latest) {
        return false;
      }
      latest.unbannedAt = now;
      page.revision += 1;
      return true;
    }

    const repeated = openRecords.some(
      (item) =>
        item.actionType === action.actionType &&
        item.moderator === action.moderator &&
        withheld.has(item) === redacted &&
        item.durationSeconds === action.durationSeconds &&
        now - item.createdAt < 3000
    );
    if (repeated) {
      return false;
    }

    openRecords.forEach((item) => {
      item.supersededAt = now;
    });

    const record = {
      ...action,
      ...(eventId ? { eventId } : {}),
      id: `${now}-${Math.random().toString(16).slice(2)}`,
      createdAt: now
    };
    if (redacted) {
      withheld.add(record);
      setTimeout(() => withheld.delete(record), 3000);
    }
    page.actions.push(record);
    page.revision += 1;
    bumpMinuteBucket(page, now, record.actionType === "ban" ? "bans" : "timeouts");

    return true;
  }

  /** Only a message heard while tracking can be logged: the event carries its id and nothing else. */
  function addDeletion(page, session, messageId) {
    const message = session.recentMessages.get(messageId);
    if (!message) {
      return false;
    }
    session.recentMessages.delete(messageId);
    page.deletions.push({
      id: `delete-${messageId}`,
      actionType: "delete",
      target: message.sender,
      moderator: "unknown",
      lastMessage: message.content,
      createdAt: Date.now()
    });
    if (page.deletions.length > MAX_DELETIONS) {
      page.deletions.shift();
    }
    page.revision += 1;
    return true;
  }

  function handleEvent(slug, msg) {
    const session = getWsSession(slug);
    const page = pageSessions.get(slug);
    if (!page) {
      return;
    }

    const parsed = KickModModeration.extractFromWsMessage(msg);
    if (!parsed || isDuplicateEvent(page, parsed.eventId)) {
      return;
    }

    if (parsed.kind === "chat") {
      const senderKey = KickModModeration.normalizeUsernameKey(parsed.data.sender);
      session.userLastMessages[senderKey] = parsed.data.content;
      if (parsed.data.messageId) {
        session.recentMessages.set(parsed.data.messageId, { sender: parsed.data.sender, content: parsed.data.content });
        if (session.recentMessages.size > MAX_MESSAGES) {
          session.recentMessages.delete(session.recentMessages.keys().next().value);
        }
      }
      page.messageCount += 1;
      page.chatters.add(parsed.data.senderId != null ? `id:${parsed.data.senderId}` : `name:${senderKey}`);
      bumpMinuteBucket(page, Date.now(), "messages");
      recordChatWords(page, parsed.data.sender, parsed.data.content);
      notifySessionUpdate(slug);
      return;
    }

    if (parsed.kind === "deletion") {
      if (addDeletion(page, session, parsed.data.messageId)) {
        notifySessionUpdate(slug);
      }
      return;
    }

    const moderation = parsed.data;
    const targetKey = KickModModeration.normalizeUsernameKey(moderation.target);
    if (targetKey && session.userLastMessages[targetKey]) {
      moderation.lastMessage = session.userLastMessages[targetKey];
    }

    if (addAction(page, moderation, parsed.redacted, parsed.eventId)) {
      publishCounts(slug);
      notifySessionUpdate(slug);
    }
  }

  function chatChannels(session) {
    const id = session.chatroomId;
    return [`chatrooms.${id}.v2`, `chatrooms.${id}`, `chatroom_${id}`];
  }

  function setStatus(session, status, error = null) {
    session.status = status;
    session.lastError = error;
    if (error) {
      console.warn(`[KickMod] ${session.slug}: ${error}`);
    }
    notifySessionUpdate(session.slug);
  }

  function clearSocket(session) {
    clearTimeout(session.refreshTimer);
    clearTimeout(session.watchdogTimer);
    clearInterval(session.relayTimer);
    session.refreshTimer = null;
    session.watchdogTimer = null;
    session.relayTimer = null;
    session.relay = false;
    const ws = session.ws;
    session.ws = null;
    if (ws) {
      ws.onopen = null;
      ws.onclose = null;
      ws.onmessage = null;
      ws.onerror = null;
      try {
        ws.close();
      } catch {
        /* ignore */
      }
    }
  }

  function scheduleReconnect(session, reason) {
    clearSocket(session);
    clearTimeout(session.reconnectTimer);
    session.reconnectAttempts += 1;
    setStatus(session, "reconnecting", reason);
    const delay = Math.min(30000, 1000 * Math.pow(1.5, session.reconnectAttempts));
    session.reconnectTimer = setTimeout(() => {
      session.reconnectTimer = null;
      connect(session);
    }, delay);
  }

  /** Reconnect if the server goes silent (both protocols ping well within this window). */
  function armWatchdog(session, ms) {
    session.gotData = true;
    clearTimeout(session.watchdogTimer);
    session.watchdogTimer = setTimeout(() => scheduleReconnect(session, "connection went silent"), ms);
  }

  function markSubscribed(session) {
    session.reconnectAttempts = 0;
    if (session.status !== "connected") {
      setStatus(session, "connected");
    }
  }

  function openPusher(session, credentials) {
    const { app_key: appKey, cluster } = credentials;
    const ws = new WebSocket(
      `wss://ws-${cluster}.pusher.com/app/${appKey}?protocol=7&client=js&version=8.4.0&flash=false`
    );
    session.ws = ws;

    ws.onmessage = (event) => {
      armWatchdog(session, 150000);
      let msg;
      try {
        msg = JSON.parse(event.data);
      } catch {
        return;
      }
      if (msg.event === "pusher:ping") {
        ws.send(JSON.stringify({ event: "pusher:pong", data: {} }));
      } else if (msg.event === "pusher:connection_established") {
        chatChannels(session).forEach((channel) => {
          ws.send(JSON.stringify({ event: "pusher:subscribe", data: { auth: "", channel } }));
        });
      } else if (msg.event === "pusher_internal:subscription_succeeded") {
        markSubscribed(session);
      } else if (msg.event === "pusher:error") {
        scheduleReconnect(session, `Pusher error: ${JSON.stringify(msg.data)}`);
      } else {
        handleEvent(session.slug, msg);
      }
    };
    return ws;
  }

  function openCentrifugo(session, url, token, clientId) {
    const ws = new WebSocket(url);
    session.ws = ws;
    let commandId = 0;
    const pending = new Map();

    const send = (kind, body) => {
      commandId += 1;
      pending.set(commandId, kind);
      ws.send(JSON.stringify({ id: commandId, [kind]: body }));
    };

    const scheduleRefresh = (ttlSeconds) => {
      clearTimeout(session.refreshTimer);
      const delay = Math.max(5, Number(ttlSeconds) - 30) * 1000;
      session.refreshTimer = setTimeout(async () => {
        const next = await KickModApi.fetchRealtimeToken(clientId);
        if (session.ws !== ws) {
          return;
        }
        if (next) {
          send("refresh", { token: next });
        } else {
          scheduleReconnect(session, "could not refresh the realtime token");
        }
      }, delay);
    };

    const onReply = (reply) => {
      if (reply.push) {
        const publication = reply.push.pub?.data;
        if (publication?.event) {
          handleEvent(session.slug, { event: publication.event, data: publication.data });
        } else if (reply.push.disconnect) {
          scheduleReconnect(session, `server disconnect ${reply.push.disconnect.code || ""}`);
        }
        return;
      }

      if (!reply.id) {
        ws.send("{}"); // server ping
        return;
      }

      const kind = pending.get(reply.id);
      pending.delete(reply.id);
      if (reply.error) {
        const detail = `${kind} rejected: ${reply.error.code} ${reply.error.message}`;
        if (kind === "subscribe") {
          console.warn(`[KickMod] ${detail}`);
        } else {
          scheduleReconnect(session, detail);
        }
        return;
      }

      if (kind === "connect") {
        if (reply.connect?.expires) {
          scheduleRefresh(reply.connect.ttl);
        }
        chatChannels(session).forEach((channel) => send("subscribe", { channel }));
      } else if (kind === "subscribe") {
        markSubscribed(session);
      } else if (kind === "refresh" && reply.refresh?.expires) {
        scheduleRefresh(reply.refresh.ttl);
      }
    };

    ws.onopen = () => {
      send("connect", token ? { token, name: "js" } : { name: "js" });
    };

    ws.onmessage = (event) => {
      armWatchdog(session, 60000);
      // one frame may carry several newline-separated replies
      String(event.data)
        .split("\n")
        .forEach((line) => {
          if (!line.trim() || session.ws !== ws) {
            return;
          }
          try {
            onReply(JSON.parse(line));
          } catch {
            /* ignore malformed frame */
          }
        });
    };
    return ws;
  }

  /**
   * Ask every open Kick tab whether it has this chat's socket. The question also tells the tab to
   * pass this chat's events on for the next few seconds.
   */
  async function relayAvailable(chatroomId) {
    try {
      const tabs = await chrome.tabs.query({ url: KICK_TABS });
      const answers = await Promise.all(
        tabs.map((tab) =>
          chrome.tabs.sendMessage(tab.id, { type: "KICKMOD_RELAY_WANT", chatroom: String(chatroomId) }).catch(() => null)
        )
      );
      return answers.some((answer) => answer?.has === true);
    } catch {
      return false;
    }
  }

  function startRelay(session, generation) {
    session.relay = true;
    session.reconnectAttempts = 0;
    setStatus(session, "connected");
    session.relayTimer = setInterval(async () => {
      if (generation !== session.generation) {
        return;
      }
      if (!(await relayAvailable(session.chatroomId)) && generation === session.generation) {
        scheduleReconnect(session, "no Kick tab has this chat open");
      }
    }, RELAY_CHECK_MS);
  }

  // events a Kick tab passes on (kick-relay.js)
  chrome.runtime.onMessage.addListener((message) => {
    if (message?.type === "KICKMOD_RELAY_EVENT") {
      wsSessions.forEach((session) => {
        if (session.relay && String(session.chatroomId) === String(message.chatroom)) {
          handleEvent(session.slug, { event: message.event, data: message.data });
        }
      });
    }
    return false;
  });

  /** Kick assigns the realtime server per channel, so ask before every connection. */
  async function connect(session) {
    if (session.connecting) {
      return;
    }
    session.connecting = true;
    session.generation += 1;
    const generation = session.generation;
    clearSocket(session);
    session.gotData = false;

    try {
      if (await relayAvailable(session.chatroomId)) {
        if (generation === session.generation) {
          startRelay(session, generation);
        }
        return;
      }
      if (Date.now() < directBlockedUntil) {
        scheduleReconnect(session, "Kick refused the connection; open this channel on kick.com");
        return;
      }
      await KickModNetRules.ensure();
      const clientId = crypto.randomUUID();
      const connection = await KickModApi.fetchRealtimeConnection(session.channelId, clientId);
      if (generation !== session.generation) {
        return;
      }

      let ws;
      if (connection?.provider === "centrifugo" && connection.credentials?.url) {
        const token = await KickModApi.fetchRealtimeToken(clientId);
        ws = openCentrifugo(session, connection.credentials.url, token, clientId);
      } else if (connection?.provider === "pusher" && connection.credentials?.app_key) {
        ws = openPusher(session, connection.credentials);
      } else {
        scheduleReconnect(session, "Kick did not return a realtime server");
        return;
      }

      session.provider = connection.provider;
      ws.onclose = (event) => {
        if (session.ws !== ws) {
          return;
        }
        if (session.gotData) {
          directFailures = 0;
        } else if ((directFailures += 1) >= DIRECT_TRIES) {
          // never opened: the handshake was refused. Stop knocking; a Kick tab is the other way in.
          directBlockedUntil = Date.now() + DIRECT_PAUSE_MS;
          directFailures = 0;
        }
        scheduleReconnect(session, `socket closed ${event?.code || ""} ${event?.reason || ""}`.trim());
      };
      armWatchdog(session, 30000);
      session.gotData = false; // only what the server actually sends counts as an answer
    } catch (error) {
      scheduleReconnect(session, `connection failed: ${error?.message || error}`);
    } finally {
      session.connecting = false;
    }
  }

  async function startTracking(slug) {
    const normalized = KickModApi.normalizeSlug(slug);
    if (!normalized) {
      return { ok: false, error: "invalid_channel" };
    }

    const bundle = await KickModApi.fetchChannelBundle(normalized);
    if (!bundle?.chatroomId || !bundle?.channelId) {
      return { ok: false, error: "channel_not_found", slug: normalized };
    }

    const session = getWsSession(normalized);
    session.chatroomId = bundle.chatroomId;
    session.channelId = bundle.channelId;

    if (!session.ws && !session.connecting && !session.reconnectTimer) {
      setStatus(session, "connecting");
      connect(session);
    }

    return {
      ok: true,
      slug: normalized,
      chatroomId: bundle.chatroomId,
      verified: Boolean(bundle.verified)
    };
  }

  function getChannelData(slug) {
    const key = KickModApi.normalizeSlug(slug);
    const page = pageSessions.get(key);
    const connection = wsSessions.get(key)?.status || "idle";
    if (!page) {
      return {
        slug: key,
        actions: [],
        deletions: [],
        messageCount: 0,
        uniqueChatters: 0,
        startedAt: null,
        minuteBuckets: [],
        topWords: [],
        revision: 0,
        connection,
        updatedAt: Date.now()
      };
    }

    const buckets = [...page.minuteBuckets.entries()]
      .sort((a, b) => Number(a[0]) - Number(b[0]))
      .map(([minute, data]) => ({ minute: Number(minute), ...data }));

    return {
      slug: key,
      actions: page.actions,
      deletions: page.deletions,
      messageCount: page.messageCount,
      uniqueChatters: page.chatters.size,
      startedAt: page.startedAt,
      minuteBuckets: buckets,
      topWords: getTopWords(page),
      revision: page.revision,
      connection,
      updatedAt: Date.now()
    };
  }

  return {
    startTracking,
    setUpdateListener(listener) {
      updateListener = listener;
    },
    beginPageSession,
    getChannelData,
    getPageSession
  };
})();
