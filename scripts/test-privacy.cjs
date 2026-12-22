// node --test scripts/test-privacy.cjs
// Optional KICKMOD_BASELINE points at the extracted pre-change extension for replay comparison.
const test = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
// Set KICKMOD_EXTENSION to an extracted store ZIP to test that package.
const root = process.env.KICKMOD_EXTENSION || path.join(__dirname, "..");
const read = (file, base = root) => fs.readFileSync(path.join(base, file), "utf8");
const plain = (value) => JSON.parse(JSON.stringify(value));
const flush = () => new Promise((resolve) => setImmediate(resolve));
const noop = () => {};
const digest = (s) => crypto.createHash("sha256").update(String(s)).digest("hex");
const username = "fixture_mod";
const id = 739105263;
const person = { username, id, slug: username, display_name: "Test Alias", profile: "private-profile" };
const other = { username: "visible_mod", id: 32 };
const target = { username: "recipient_one", slug: "recipient-one", id: 84 };
const room = "93";
const channel = "sandbox";
const vendor = "lib/vendor/noble-sha256.js";
const privacy = "lib/privacy-filter.js";
const ban = "App\\Events\\UserBannedEvent";
const lift = "App\\Events\\UserUnbannedEvent";
const chat = "App\\Events\\ChatMessageEvent";
const channelName = "chatrooms." + room + ".v2";

function synthetic() {
  const values = [digest(username), digest(id)];
  const source = read(privacy).replace(/[0-9a-f]{64}/g, () => values.shift());
  assert.equal(values.length, 0);
  return source;
}
function context(globals = {}) {
  const ctx = vm.createContext({ TextEncoder, TextDecoder, ...globals });
  ctx.window = ctx;
  return ctx;
}
function load(ctx, file, base = root) {
  return vm.runInContext(file === privacy ? synthetic() : read(file, base), ctx, { filename: file });
}
function browser(globals) {
  const ctx = context(globals);
  load(ctx, vendor);
  load(ctx, privacy);
  ctx.filter = vm.runInContext("KickModPrivacy", ctx);
  return ctx;
}
function nodeFilter() {
  const ctx = context({ module: {}, require });
  load(ctx, privacy);
  return ctx.module.exports;
}
function action(kind, actor = person, key = kind, user = target) {
  const removing = kind === "unban" || kind === "remove_timeout";
  const permanent = kind === "ban" || kind === "unban";
  return {
    event: removing ? lift : ban,
    data: {
      id: key, user, [removing ? "unbanned_by" : "banned_by"]: actor, permanent,
      duration: permanent ? 0 : 2, expires_at: permanent ? null : "2040-01-02T03:04:05Z",
      created_at: "2039-01-02T03:04:05Z"
    }
  };
}
function assertClean(value) {
  const json = JSON.stringify(value).toLowerCase();
  for (const word of [username, String(id), "test alias", "private-profile", digest(username), digest(id)]) {
    assert.ok(!json.includes(word), "unexpected actor data");
  }
}

test("A - identical local Node and browser matching, canonical ID precedence", () => {
  const ctx = browser();
  for (const sample of ["", "abc", "Канал", "x".repeat(200)]) {
    ctx.sample = sample;
    assert.ok(vm.runInContext("KickModSha256.hex(sample)", ctx) === digest(sample));
  }
  for (const filter of [ctx.filter, nodeFilter()]) {
    const { matchesUser, sanitize } = filter;
    for (const value of [username, username.toUpperCase(), "  " + username, username + " ", "@" + username, " @@Fixture_Mod "]) {
      assert.ok(matchesUser(value));
    }
    assert.ok(matchesUser("renamed", null, username));
    for (const number of [id, String(id), "000" + id]) assert.ok(matchesUser("renamed", number));
    for (const invalid of [-1, 0, "0", "00", "+1", 1.1, "1.1", "1e9", " 12", "17 ", NaN, Infinity, {}, [id], 2 ** 53]) {
      assert.ok(matchesUser(username, invalid));
      assert.ok(!matchesUser(null, invalid));
    }
    for (const empty of [null, undefined, "", "  ", "@@", {}, [username], other.username]) assert.ok(!matchesUser(empty));
    assert.ok(!matchesUser(username, other.id, username));
    assert.ok(!matchesUser(username, "99999999999999999999999999"));
    const data = { id, user: person, target_id: id, channel_id: id, chatroom_id: id, message_id: id,
      user_id: id, broadcaster: person, channel: person, banned_by: other };
    assert.equal(sanitize(ban, data), data);
    for (const field of ["banned_by", "unbanned_by", "moderator", "actor", "mod", "staff", "sender", "created_by", "timed_out_by"]) {
      const event = field === "unbanned_by" ? lift : ban;
      for (const actor of [{ id }, { user_id: id }, { user: { id } }, { user: { username } },
        { slug: username }, { username }, { login: username }, { display_name: username }, username]) {
        assertClean(sanitize(event, { user: target, [field]: actor }));
      }
      const reassigned = { user: target, [field]: { username, id: other.id }, actor_username: username };
      assert.equal(sanitize(event, reassigned), reassigned);
      assertClean(sanitize(event, { user: target, [field + "_username"]: username }));
    }
    assertClean(sanitize(ban, { user: target, banned_by: { id: other.id, user: { id } } }));
  }
});

class Observer { observe() {} disconnect() {} }
function feed() {
  const relays = [], forwarded = [], added = [], pending = [], native = [];
  const attrs = new Map([["data-km-relay", room], ["data-km-modlog", ""]]);
  const document = new EventTarget();
  document.documentElement = {
    hasAttribute: (key) => attrs.has(key), getAttribute: (key) => attrs.get(key),
    setAttribute: (key, value) => attrs.set(key, value), removeAttribute: (key) => attrs.delete(key)
  };
  document.querySelector = () => null;
  document.addEventListener("kickmod:channel-route", (event) => event.preventDefault());
  document.addEventListener("kickmod:relay", (event) => relays.push(JSON.parse(event.detail)));
  const main = browser({
    WebSocket: class extends EventTarget { send() {} }, Event, CustomEvent, document,
    location: { hostname: "kick.com" }, MutationObserver: Observer,
    KickModPageRuntime: { mount: (start) => start() },
    setTimeout: (f, ms) => { pending.push({ f, ms }); return pending.length; },
    state: { entries: [], addEntry: (entry) => added.push(entry), handleBanUserEvent: noop }
  });
  const isolated = browser({
    chrome: { runtime: { id: "extension", sendMessage: async (m) => forwarded.push(m) } },
    document, KickModRuntime: { mount: (start) => start({
      active: true, listen: (el, name, fn) => el.addEventListener(name, fn), messages: noop,
      setInterval: noop, clearInterval: noop
    }) }
  });
  load(isolated, "content/kick-relay.js");
  load(main, "content/kick-modlog-page.js");
  vm.runInContext("Object.assign({}, {getState:()=>state, setState:o=>Object.assign(state,o), subscribe:()=>()=>{}})", main);
  const ws = new main.WebSocket("wss://fixture.kick.com/");
  ws.addEventListener("message", (e) => native.push(e.data));
  function send(messages, push = false) {
    const data = messages.map((message) => JSON.stringify(push
      ? { push: { channel: channelName, pub: { data: message } } }
      : { channel: channelName, ...message })).join("\n");
    ws.dispatchEvent(Object.assign(new Event("message"), { data }));
    assert.equal(native.at(-1), data);
  }
  return { send, relays, forwarded, added, pending, document };
}

const kinds = ["ban", "unban", "timeout", "remove_timeout"];
test("B/E - MAIN never schedules private entries, sanitized document and extension relays", () => {
  const f = feed();
  const batch = kinds.map((kind, i) => {
    const msg = action(kind);
    msg.data.metadata = { moderator: person, staff: person, actor_username: username };
    msg.data.raw_profile = person;
    msg.data.actor = person;
    if (i % 2) msg.data = JSON.stringify(msg.data);
    return msg;
  });
  const original = plain(batch);
  f.send(batch.slice(0, 2));
  f.send(batch.slice(2), true);
  assert.deepEqual(batch, original);
  assert.equal(f.pending.length, 0);
  assert.equal(f.added.length, 0);
  for (const events of [f.relays, f.forwarded]) {
    assert.equal(events.length, 4);
    assertClean(events);
    events.forEach((msg, i) => {
      assert.equal(msg.event, batch[i].event);
      assert.equal(typeof msg.data, typeof batch[i].data);
      const data = typeof msg.data === "string" ? JSON.parse(msg.data) : msg.data;
      const expected = action(kinds[i]).data;
      for (const key of ["id", "permanent", "duration", "expires_at", "created_at", "user"]) {
        assert.deepEqual(plain(data[key]), expected[key]);
      }
    });
  }
  f.document.dispatchEvent(new CustomEvent("kickmod:relay", { detail: JSON.stringify(action("ban")) }));
  assertClean(f.forwarded.at(-1));
});

test("C - normal actions, reassigned name, protected target, ordinary chat and channel", () => {
  const f = feed();
  const batch = kinds.map((kind) => action(kind, other, kind, person));
  batch.push(action("ban", { username, id: other.id }, "new_owner"));
  batch.push({ event: chat, data: JSON.stringify({ id: "chat", sender: person, content: "@" + username }) });
  batch.push({ event: "ChannelUpdated", data: { actor: person, channel_id: id } });
  f.send(batch);
  assert.equal(f.pending.length, 5);
  for (const { f: callback, ms } of f.pending) { assert.equal(ms, 350); callback(); }
  assert.deepEqual(f.added.map((entry) => entry.data.action), [...kinds, "ban"]);
  assert.ok(f.added.every((entry) => entry.id.startsWith("km-mod-")));
  assert.ok(f.added.slice(0, 4).every((entry) => entry.data.target.id === id && entry.data.by.id === other.id));
  for (const events of [f.relays, f.forwarded]) {
    assert.deepEqual(events.map((m) => plain(m.data)), batch.map((m) => m.data));
  }
});

function clock() {
  let now = 1900000000000;
  let timers = [];
  return {
    Date: class extends Date { static now() { return now; } },
    setTimeout(fn, delay) { const t = { fn, at: now + delay }; timers.push(t); return t; },
    clearTimeout(t) { timers = timers.filter((item) => item !== t); },
    setInterval: noop, clearInterval: noop,
    advance(delta) {
      now += delta;
      const ready = timers.filter((t) => t.at <= now);
      timers = timers.filter((t) => t.at > now);
      ready.forEach((t) => t.fn());
    }
  };
}

async function tracking(provider, base = root, slug = channel) {
  const time = clock();
  const counts = [], updates = [];
  let receive, ws;
  const ctx = browser({
    ...time, crypto,
    chrome: {
      storage: { local: { set: async (data) => counts.push(plain(Object.values(data)[0])) } },
      runtime: { onMessage: { addListener: (fn) => { receive = fn; } } },
      tabs: { query: async () => [{ id: 5 }], sendMessage: async () => ({ has: provider === "relay" }) }
    },
    KickModNetRules: { ensure: async () => {} },
    KickModApi: {
      normalizeSlug: (s) => s, fetchRealtimeToken: async () => null,
      fetchChannelBundle: async () => ({ chatroomId: room, channelId: id }),
      fetchRealtimeConnection: async () => ({ provider, credentials: { url: "ws://localhost", app_key: "test" } })
    },
    WebSocket: class { constructor() { ws = this; } send() {} close() {} }
  });
  for (const file of ["lib/constants.js", "lib/moderation-parser.js", "lib/tracker.js"]) load(ctx, file, base);
  const tracker = vm.runInContext("KickModTracker", ctx);
  tracker.beginPageSession(slug);
  await tracker.startTracking(slug);
  await flush();
  tracker.setUpdateListener(() => updates.push(tracker.getChannelData(slug).revision));
  const snapshot = () => plain(tracker.getChannelData(slug));
  const direct = (msg) => vm.runInContext("KickModModeration", ctx).extractFromWsMessage(msg);
  function send(...messages) {
    if (provider === "relay") {
      for (const m of messages) receive({ type: "KICKMOD_RELAY_EVENT", chatroom: room, ...m });
    } else if (provider === "pusher") {
      messages.forEach((m) => ws.onmessage({ data: JSON.stringify(m) }));
    } else {
      ws.onmessage({ data: messages.map((m) => JSON.stringify({ push: { pub: { data: m } } })).join("\n") });
    }
  }
  return { send, direct, snapshot, counts, updates, time, ctx, tracker };
}

for (const provider of ["relay", "pusher", "centrifugo"]) {
  test("B/D/E - rapid actions, overlapping subscriptions and live counts via " + provider, async () => {
    const t = await tracking(provider);
    const f = feed();
    const events = kinds.map((kind, i) => {
      const msg = action(kind);
      if (i % 2 === 0) msg.data = JSON.stringify(msg.data);
      return msg;
    });
    f.send(events, true);
    const input = provider === "relay" ? f.forwarded : events;
    t.send(...input.flatMap((m) => [m, m]));
    t.send(...events, ...f.forwarded);
    const data = t.snapshot();
    assertClean(data);
    assert.equal(data.actions.length, 2);
    assert.deepEqual(data.actions.map((a) => a.durationSeconds), [null, 120]);
    for (const a of data.actions) {
      assert.equal(a.moderator, "unknown");
      assert.equal(a.target, target.username);
      assert.equal(a.targetSlug, target.slug);
      assert.ok(a.unbannedAt && a.eventId && !a.supersededAt);
      assert.ok(!("actor_redacted" in a || "redacted" in a || "banned_by" in a));
    }
    assert.deepEqual(data.minuteBuckets, [{ minute: 0, bans: 1, timeouts: 1, messages: 0 }]);
    assert.deepEqual(t.updates, [1, 2, 3, 4]);
    assert.deepEqual(t.counts.map((c) => [c.bans, c.timeouts]), [[0, 0], [1, 0], [1, 0], [1, 1], [1, 1]]);
    t.send(action("ban", other, "second"), action("unban", person, "lift-second"));
    assert.equal(t.snapshot().actions.at(-1).moderator, other.username);
    assert.ok(t.snapshot().actions.at(-1).unbannedAt);
  });
}


function replay(t) {
  const traces = [];
  function record(event, advance = 25) {
    t.time.advance(advance);
    t.send(event);
    const { actions, minuteBuckets, revision } = t.snapshot();
    traces.push({
      actions: actions.map(({ actionType, durationSeconds, createdAt, unbannedAt, supersededAt, target }) =>
        [actionType, durationSeconds, createdAt, unbannedAt, supersededAt, target]),
      minuteBuckets, revision
    });
  }
  const missing = (actor) => action("timeout", actor, null);
  record(missing(person));
  record(missing(person));
  record(missing(null));
  record(missing(person));
  record(missing(other));
  record(action("remove_timeout", person));
  record(missing(person));
  record(missing(person), 2999);
  record(missing(person), 1);
  record(action("ban", other));
  record(action("ban", other));
  record(action("unban", person));
  record(action("ban", other, "rebanned"));
  record(action("ban", person, "replacement"));
  record(action("unban", other, "closed"));
  record(action("timeout", person, "last"), 60001);
  return { traces, updates: t.updates, counts: t.counts };
}

test("D - three-second repeat window, withheld vs missing, reban, supersession, minute boundary", async () => {
  const t = await tracking("pusher");
  const { traces } = replay(t);
  assert.deepEqual(traces.map((s) => s.actions.length), [1, 1, 2, 3, 4, 4, 5, 5, 6, 7, 7, 7, 8, 9, 9, 10]);
  assertClean(t.snapshot());
  assert.equal(t.snapshot().minuteBuckets[1].timeouts, 1);
  assert.equal(t.snapshot().actions.filter((a) => a.unbannedAt).length, 3);
  assert.equal(t.snapshot().actions.filter((a) => a.supersededAt).length, 6);
});
test("D - replay against original parser and tracker", { skip: !process.env.KICKMOD_BASELINE }, async () => {
  const original = await tracking("pusher", process.env.KICKMOD_BASELINE);
  const updated = await tracking("pusher");
  assert.deepEqual(replay(updated), replay(original));
});

test("E - fallback envelopes, nested identity, conflicting IDs, no input mutation", async () => {
  const t = await tracking("pusher");
  const event = "moderation.action";
  for (const actor of [{ actor: person }, { metadata: { moderator: { user: person } } },
    { data: { created_by: { user_id: id, username: "renamed" } } }, { actor_username: username },
    { timed_out_by: { slug: username } }, { mod: person }, { staff: person }, { sender: person }]) {
    const data = { action: "timeout", duration_ms: 90000, target_user: target, last_message: "hello", ...actor };
    for (const input of [data, { data }, { events: [data] }, { payload: data }]) {
      const before = plain(input);
      const safe = t.ctx.filter.relayData(event, input);
      assertClean(safe);
      for (const value of [input, safe, JSON.stringify(input), JSON.stringify(safe)]) {
        const parsed = t.direct({ event, data: value });
        assertClean(parsed);
        assert.equal(parsed.data.moderator, "unknown");
        assert.equal(parsed.data.target, target.username);
        assert.equal(parsed.data.durationSeconds, 90);
        assert.equal(parsed.data.lastMessage, "hello");
        assert.equal(parsed.redacted, true);
      }
      assert.deepEqual(input, before);
    }
  }
  const fallback = { event, data: { id: "first", action: "ban", moderator: person, target_username: target.username } };
  t.send(fallback, fallback, { event, data: { action: "unban", unbanned_by: person, target_username: target.username } });
  assert.equal(t.snapshot().actions.length, 1);
  assert.ok(t.snapshot().actions[0].unbannedAt);
  assert.equal(t.direct(action("ban", { username, id: other.id })).data.moderator, username);
  assert.equal(t.direct(action("unban", { username: "renamed", id })).data.moderator, "unknown");
});

function uiFor(t) {
  const ctx = t.ctx;
  const canvas = new Proxy({}, { get: (obj, key) => obj[key] || noop });
  ctx.document = { querySelector: noop, getElementById: () => ({
    classList: { toggle: noop, add: noop }, setAttribute: noop,
    getContext: () => canvas, getBoundingClientRect: () => ({ width: 400, height: 200 })
  }) };
  load(ctx, "lib/languages.js");
  // Exercise the real renderers without mounting navigation or making API calls.
  const source = read("pages/kick-statistics.js").split("  ui.copyEmailBtn.addEventListener")[0];
  const ui = vm.runInContext(source + [
    "  return {state, ui, verifiedUsers, computeStats, getActionStatus, getFilteredLogActions,",
    "  renderLog, renderModeratorBars, renderStatCards, drawActivityChart, getExportNames};",
    "})();"
  ].join("\n"), ctx);
  ui.refresh = () => {
    const data = t.snapshot();
    Object.assign(ui.state, data, { sessionStartedAt: data.startedAt, search: "" });
    const stats = ui.computeStats();
    ui.renderStatCards(stats);
    ui.renderModeratorBars(stats.modList);
    ui.drawActivityChart();
    ui.renderLog();
    return plain(stats);
  };
  return ui;
}

test("F - totals, chart, statuses, empty and mixed rankings, badge, filter, target export", async () => {
  const t = await tracking("pusher");
  const ui = uiFor(t);
  ui.verifiedUsers.add("unknown");
  const second = { username: "second_target", slug: "second-target" };
  t.send(action("ban"), action("timeout", person, "timeout", second));
  t.time.advance(1);
  assert.deepEqual(ui.refresh(), {
    total: 2, bans: 1, timeouts: 1, avg: "2.00", modCount: 0, modList: [], bestName: "—", bestCount: 0
  });
  assert.equal(ui.state.chartPoints[0].actions, 2);
  assert.equal(ui.ui.statModsValue.textContent, "0");
  assert.equal(ui.ui.statBestHint.textContent, "—");
  assert.match(ui.ui.modsBars.innerHTML, /class="empty"/);
  const log = ui.ui.logBody.innerHTML;
  assertClean(log);
  assert.equal(log.match(/<tr>/g).length, 2);
  assert.equal(log.match(/mod-pill-inner">—/g).length, 2);
  assert.doesNotMatch(log, /unknown|verify-badge|href=/);
  assert.match(log, /data-slug="recipient-one"/);
  const search = (q) => { ui.state.search = q; return ui.getFilteredLogActions().length; };
  assert.equal(search("unknown"), 0);
  assert.equal(search(username), 0);
  assert.equal(search("second"), 1);
  assert.deepEqual(plain(ui.getExportNames()), [second.username]);
  assert.deepEqual(ui.state.actions.map(ui.getActionStatus), ["banned", "suspended"]);
  t.time.advance(120000);
  assert.equal(ui.getActionStatus(ui.state.actions[1]), "expired");
  t.send(action("unban", other), action("ban", other, "third", { username: "unknown_target" }));
  const mixed = ui.refresh();
  assert.equal(mixed.bestName, other.username);
  assert.deepEqual(mixed.modList, [[other.username, 1, { b: 1, m: 0 }]]);
  assert.equal(mixed.modCount, 1);
  assert.equal(mixed.total, 3);
  assert.equal(ui.getActionStatus(ui.state.actions[0]), "unbanned");
  assert.deepEqual(plain(ui.state.chartPoints.map((p) => p.actions)), [2, 0, 1]);
  assert.equal(search("unknown"), 1);
  assert.equal(search(other.username), 1);
  assert.doesNotMatch(ui.ui.modsBars.innerHTML, /unknown/);
  assert.ok(!ui.getExportNames().includes(target.username));
});

test("C/F - ordinary chat, mentions, protected channel and target remain searchable and exportable", async () => {
  const t = await tracking("centrifugo", root, username);
  t.send({ event: chat, data: { id: "msg", sender: person, content: "unknown @" + username } },
    action("ban", other, "different", person));
  const data = t.snapshot();
  assert.equal(data.messageCount, 1);
  assert.equal(data.uniqueChatters, 1);
  assert.equal(data.actions[0].lastMessage, "unknown @" + username);
  assert.equal(data.actions[0].moderator, other.username);
  const ui = uiFor(t);
  assert.equal(ui.refresh().bestName, other.username);
  assert.ok(ui.ui.logBody.innerHTML.includes('data-user="' + username + '" data-slug="' + username + '"'));
  for (const term of [username, "unknown", other.username]) {
    ui.state.search = term;
    assert.deepEqual(plain(ui.getExportNames()), [username]);
  }
});


async function client(name) {
  const time = clock();
  const messages = [], changes = [], intervals = new Map();
  const settings = { "kickmod:typingIndicator": true, "kickmod:nameColorOn": true, "kickmod:nameColor": "#123456" };
  const input = { textContent: "", contains: () => true };
  const ctx = browser({
    ...time, location: { hostname: "kick.com", pathname: "/" + channel },
    chrome: {
      storage: { local: { get: async () => settings, set: async () => {} } },
      runtime: { id: "extension", getURL: (s) => s, sendMessage: async (message) => {
        messages.push(plain(message));
        return { users: [] };
      } }
    },
    document: {
      visibilityState: "visible", documentElement: { toggleAttribute: noop, style: { setProperty: noop } },
      getElementById: () => ({}), querySelectorAll: () => [],
      querySelector: (selector) => selector.includes("top-nav") ? { getAttribute: () => name }
        : selector.includes("chat-input") ? input : {}
    },
    KickModRoutes: { ownerDashboard: () => false, valid: () => true, channel: () => channel },
    KickModLook: { validNameStyle: () => true, tierFor: () => 1, highlightSettings: () => ({}), roleColors: () => ({}) },
    KickModText: { language: () => "en" }, MutationObserver: Observer,
    KickModRuntime: { mount: (start) => start({
      ...time, active: true, listen: noop, changes: (fn) => changes.push(fn),
      setInterval: (fn, ms) => intervals.set(ms, fn), provide: (key, value) => { ctx[key] = value; }
    }) }
  });
  load(ctx, "content/kick-user-badge.js");
  load(ctx, "content/kick-typing.js");
  await flush();
  for (const text of ["x", "xy", ""]) {
    time.advance(3100);
    input.textContent = text;
    intervals.get(500)();
    await flush();
  }
  time.advance(15100);
  intervals.get(1000)();
  await flush();
  settings["kickmod:nameColorOn"] = false;
  settings["kickmod:badgeShowOwn"] = false;
  changes.forEach((f) => f({ "kickmod:badgeShowOwn": { newValue: false } }, "local"));
  time.advance(700);
  await flush();
  return messages;
}

test("G - content badge, color, removal, typing start, refresh and stop, polling stays enabled", async () => {
  const privateMessages = await client(username);
  assertClean(privateMessages);
  const badges = privateMessages.filter((m) => m.type === "KICKMOD_BADGE_SYNC");
  assert.equal(badges.length, 3);
  assert.ok(badges.every((m) => m.share === null && m.list));
  assert.ok(privateMessages.some((m) => m.type === "KICKMOD_TYPING_LIST"));
  assert.ok(!privateMessages.some((m) => m.type === "KICKMOD_TYPING_SEND"));
  const normal = await client(other.username);
  const shares = normal.filter((m) => m.type === "KICKMOD_BADGE_SYNC").map((m) => m.share);
  assert.deepEqual(shares.map((s) => s.badge), [true, true, false]);
  assert.equal(shares[0].color, "#123456");
  assert.deepEqual(normal.filter((m) => m.type === "KICKMOD_TYPING_SEND").map((m) => m.typing), [true, true, false]);
});

test("G - service worker suppresses POSTs without triggering backoff, permits both GETs", async () => {
  const calls = [];
  let receive;
  const ctx = context({
    AbortSignal, KickModNetRules: { ensure: noop },
    chrome: { runtime: { onInstalled: { addListener: noop }, onMessage: { addListener: (fn) => { receive = fn; } } } },
    fetch: async (url, opts) => {
      calls.push({ path: new URL(url).pathname, method: opts.method || "GET", body: opts.body });
      return { status: 200, ok: true, json: async () => ({ users: [other.username] }) };
    },
    importScripts: (...files) => {
      for (const file of files) {
        const name = file.replace(/^\.\.\//, "");
        if ([vendor, privacy, "lib/constants.js"].includes(name)) load(ctx, name);
      }
    }
  });
  load(ctx, "background/background.js");
  const send = (type, options = {}) => new Promise((resolve) => receive({ type, channel, ...options }, {}, resolve));
  for (const typing of [true, true, false]) {
    const result = await send("KICKMOD_TYPING_SEND", { username, typing });
    assert.ok(!result.failed);
  }
  for (const badge of [true, false]) {
    const response = await send("KICKMOD_BADGE_SYNC", { share: { username, badge }, list: false });
    assert.ok(!response.failed);
  }
  assert.equal(calls.length, 0);
  const result = await send("KICKMOD_BADGE_SYNC", { share: { username, badge: true, color: "#123456" }, list: true });
  assert.deepEqual(result.users, [other.username]);
  assert.deepEqual((await send("KICKMOD_TYPING_LIST")).users, [other.username]);
  assertClean(calls);
  assert.deepEqual(calls.map((c) => c.method + c.path), ["GET/users", "GET/typing"]);
  assert.equal(vm.runInContext("badgeServerDownUntil", ctx), 0);
  await send("KICKMOD_BADGE_SYNC", { share: { username: other.username, badge: true } });
  await send("KICKMOD_TYPING_SEND", { username: other.username, typing: true });
  assert.deepEqual(calls.slice(2).map((c) => c.method + c.path), ["POST/heartbeat", "POST/typing"]);
});

test("G - loopback HTTP, both maps, stale data, forged IDs, TTL, rate, size and origin checks", async (t) => {
  const filter = nodeFilter();
  const ctx = context({
    require: (name) => name === "../lib/privacy-filter.js" ? filter : require(name),
    process: { env: {}, on: noop }, Buffer, URL, ...clock()
  });
  const source = read("badge-server.js", __dirname).split("const sweeper =")[0];
  const { server, channels, typists, sweep } = vm.runInContext(source + "\n({server, channels, typists, sweep})", ctx);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const base = "http://127.0.0.1:" + server.address().port;
  const request = async (path, data, headers = {}) => {
    const r = await fetch(base + "/" + path + "?channel=" + channel, {
      method: data ? "POST" : "GET", headers: { "Content-Type": "application/json", ...headers },
      body: data ? JSON.stringify({ channel, ...data }) : undefined
    });
    return { status: r.status, body: await r.json() };
  };
  const ok = { status: 200, body: { ok: true } };
  const normal = { username: other.username, badge: true, color: "#123456", tier: 2, typing: true, user_id: id };
  for (const path of ["typing", "heartbeat"]) assert.deepEqual(await request(path, normal), ok);
  const checkUsers = async () => {
    assert.deepEqual((await request("users")).body.users, [{ username: other.username, badge: true, color: "#123456", tier: 2 }]);
    assert.deepEqual((await request("typing")).body.users, [other.username]);
  };
  for (const path of ["heartbeat", "typing"]) {
    for (const map of [channels, typists]) {
      const stale = { ...person, seen: ctx.Date.now() };
      map.get(channel).set(username, stale);
      map.set("second", new Map([[username, stale]]));
    }
    const report = { ...normal, username: username.toUpperCase(), user_id: other.id, id: other.id };
    assert.deepEqual(await request(path, report), ok);
    assert.deepEqual(await request(path, { ...report, badge: false, typing: false, color: null }), ok);
    for (const map of [channels, typists]) {
      assert.equal(map.size, 1);
      assert.equal(map.get(channel).size, 1);
      assert.ok(!map.get(channel).has(username));
    }
    await checkUsers();
  }
  ctx.advance(4001);
  assert.deepEqual((await request("typing")).body.users, []);
  assert.equal((await request("users")).body.users.length, 1);
  ctx.advance(86000);
  sweep();
  assert.equal(channels.size + typists.size, 0);
  assert.equal((await request("typing", { username: "!" })).status, 400);
  assert.equal((await request("heartbeat", { username: [username] })).status, 400);
  assert.equal((await request("typing", normal, { Origin: "https://invalid.example" })).status, 403);
  assert.equal((await request("typing", normal, { "Content-Type": "text/plain" })).status, 415);
  assert.equal((await request("heartbeat", { ...normal, padding: "x".repeat(2200) })).status, 413);
  const headers = { "x-real-ip": "192.0.2.2" };
  for (let i = 0; i < 45; i++) assert.deepEqual(await request("typing", { username, typing: true }, headers), ok);
  assert.equal((await request("typing", { username }, headers)).status, 429);
  assert.equal(channels.size + typists.size, 0);
});


test("A/C/E - explicit actor wins over sender, metadata copies and non-user IDs", async () => {
  const t = await tracking("pusher");
  const { sanitize, relayData } = t.ctx.filter;
  const normal = { user: person, sender: person, banned_by: { username: other.username } };
  assert.equal(sanitize(ban, normal), normal);
  const channelActor = { user: target, actor: { type: "channel", id, slug: username } };
  assert.equal(sanitize(ban, channelActor), channelActor);
  const removal = { user: target, unbanned_by: other, banned_by: person };
  assert.equal(sanitize(lift, removal), removal);
  const native = { ...action("ban").data, metadata: { id, user: person, username, message: username }, username };
  assertClean(sanitize(ban, native));
  const msg = { event: "ModAction", data: { action: "timeout", target_user: target, user: person,
    actor: { user: person }, duration_seconds: 10 } };
  const safe = sanitize(msg.event, msg.data);
  assertClean(safe);
  assert.equal(t.direct(msg).data.target, target.username);
  const nested = { data: { events: [msg.data, { action: "timeout", target_user: target, moderator: other }] } };
  const before = plain(nested);
  const wire = JSON.parse(relayData(msg.event, JSON.stringify(nested)));
  assertClean(wire);
  assert.deepEqual(wire.data.events[1], nested.data.events[1]);
  assert.deepEqual(nested, before);
  const settings = { moderator: person, type: "add" };
  assert.equal(sanitize("ModeratorAdded", settings), settings);
  const raw = JSON.stringify({ events: [normal] }, null, 2);
  assert.equal(relayData(ban, raw), raw);
});

test("D/E - same action across direct and relay without an ID, separate unknown action and removal", async () => {
  const t = await tracking("relay");
  const f = feed();
  const first = action("timeout", person, null);
  f.send([first]);
  t.send(first, ...f.forwarded);
  assert.equal(t.snapshot().actions.length, 1);
  t.send(action("timeout", null, null));
  assert.equal(t.snapshot().actions.length, 2);
  assert.ok(t.snapshot().actions[0].supersededAt);
  t.send({ event: "moderation.action", data: { action: "remove_timeout", target_user: target, unbanned_by: person } });
  assert.equal(t.snapshot().actions.length, 2);
  assert.ok(t.snapshot().actions[1].unbannedAt);
  assertClean(t.snapshot());
});


// A raw parser candidate used to be discovered below an envelope the relay
// never visited. Run the same payload through the page, tracker and renderers.
for (const provider of ["relay", "pusher", "centrifugo"]) {
  test("H - unexpected wrappers, mixed batches and acting roles via " + provider, async () => {
    const t = await tracking(provider);
    const f = feed();
    const ui = uiFor(t);
    function deliver(data, hidden = true) {
      const event = "moderation.action";
      const raw = { event, data };
      const before = plain(raw);
      f.send([raw], provider === "centrifugo");
      const relayed = f.forwarded.at(-1);
      if (hidden) {
        assertClean(f.relays.at(-1));
        assertClean(relayed);
        for (const msg of [raw, relayed]) {
          const parsed = t.direct(msg);
          assert.equal(parsed?.redacted, true);
          assert.equal(parsed.data.moderator, "unknown");
          assert.equal(parsed.data.target, target.username);
        }
      }
      t.send(provider === "relay" ? relayed : raw);
      assert.deepEqual(plain(raw), before);
    }

    // Exactly the shape from the audit, with fixture identities.
    deliver({ wrapper: { action: "ban", target_user: target, moderator: person } });
    assert.equal(ui.refresh().total, 1);
    assert.equal(ui.computeStats().modCount, 0);
    assertClean(ui.ui.logBody.innerHTML);
    assertClean(t.snapshot());
    deliver(JSON.stringify({ one: { two: { three: { action: "unban", target_user: target,
      removed_by: { user: { user: { id: String(id), username: "renamed" } } } } } } }));
    assert.ok(t.snapshot().actions[0].unbannedAt);
    deliver({ list: [{ item: { action: "timeout", target_user: target, duration_seconds: 45,
      actor: { profile: { username: username.toUpperCase(), id: null } } } }] });
    assert.equal(t.snapshot().actions[1].durationSeconds, 45);
    deliver({ action: "remove_timeout", target_user: target, details: { unexpected: {
      removed_by: { user_id: id, username: "renamed" } } } });
    assert.ok(t.snapshot().actions[1].unbannedAt);
    deliver({ action: "ban", target_user: target, moderator: null, extra: {
      actor_username: "@" + username.toUpperCase(), actor_user_id: "bad" } });
    deliver({ action: "timeout", target_user: target, moderator: {
      username: "renamed", unknown: { wrapper: { user: { id: String(id) } } } } });
    deliver({ action: "ban", target_user: target, moderator: { id, user: { username: "renamed" } } });
    assert.deepEqual(ui.refresh().modList, []);
    assert.equal(ui.computeStats().total, 5);
    assertClean(t.snapshot());
    assertClean(ui.ui.logBody.innerHTML);
    assert.equal(f.pending.length, 0);

    const ordinary = { action: "ban", target_user: person, sender: person, moderator: other };
    const mixed = { items: [{ wrapper: ordinary }, { wrapper: {
      action: "ban", target_user: target, moderator: person } }] };
    const safe = t.ctx.filter.sanitize("moderation.action", mixed);
    assert.deepEqual(plain(safe.items[0].wrapper), ordinary);
    assertClean(safe.items[1]);
    deliver({ wrapper: ordinary }, false);
    assert.equal(ui.refresh().bestName, other.username);
    assert.equal(t.snapshot().actions.at(-1).target, username);
    assert.ok(ui.getExportNames().includes(username));
  });
}

test("H - malformed actors, ID precedence, sender as target, and unrelated profiles", async () => {
  const t = await tracking("pusher");
  const parse = (fields) => t.direct({ event: "moderation.action", data: {
    wrapper: { action: "ban", target_user: target, ...fields } } });
  for (const moderator of [undefined, null, {}, [], false, { username: {}, id: [] }]) {
    const parsed = parse({ moderator });
    assert.equal(parsed.data.moderator, "unknown");
    assert.equal(parsed.redacted, false);
  }
  for (const fields of [
    { moderator: { user: { user: person } } }, { actor: { username: "renamed", id: String(id) } },
    { moderator_id: id, moderator_username: "renamed" }, { actor: { user: { id: "000" + id } } },
    { created_by: { user: null, username: username.toUpperCase() } },
    { actor: { name: username, slug: "alias" } }, { mod: { username, user_id: -1 } }
  ]) assert.equal(parse(fields).redacted, true);
  assert.equal(parse({ moderator: { username, id: other.id } }).redacted, false);
  assert.equal(parse({ moderator: "Unrelated_Mod" }).data.moderator, "Unrelated_Mod");
  assert.equal(parse({ moderator: { username: "visible_mod", display_name: username } }).redacted, false);
  assert.equal(parse({ moderator: { username: "visible_mod", badge: { id } } }).redacted, false);
  assert.equal(parse({ moderator: { id: other.id, user: { username } } }).redacted, false);
  assert.equal(parse({ moderator: { id, user: other } }).redacted, false);
  assert.equal(parse({ moderator: other, target_user: { ...target, profile: { actor: person } },
    message: { moderator: person }, channel: { actor: person } }).data.moderator, other.username);
  assert.equal(parse({ target_user: person, sender: person }).redacted, false);
  assert.equal(parse({ moderator: other, target_user: person }).data.target, username);
  const lifted = t.direct({ event: "moderation.action", data: { action: "unban",
    target_user: target, banned_by: person, unbanned_by: other } });
  assert.equal(lifted.data.moderator, other.username);
  assert.equal(lifted.redacted, false);
});

test("H - sibling actions, inherited role ID and repeated relay filtering", async () => {
  const t = await tracking("pusher");
  const event = "moderation.action";
  const ordinary = { action: "timeout", moderator: other, target_user: person };
  const data = { first: { action: "ban", moderator: person, target_user: target }, second: ordinary };
  const safe = t.ctx.filter.sanitize(event, data);
  assertClean(safe.first);
  assert.deepEqual(plain(safe.second), ordinary);
  assert.deepEqual(plain(t.ctx.filter.sanitize(event, safe)), plain(safe));
  const split = { action: "ban", target_user: target, moderator_username: "renamed", nested: { moderator_id: id } };
  assert.equal(t.direct({ event, data: split }).redacted, true);
  const nested = action("ban", { username: "renamed", user: { user: { id: String(id) } } });
  const f = feed();
  f.send([nested]);
  assert.equal(f.pending.length, 0);
  assertClean(f.forwarded);
  assert.equal(t.direct(nested).data.moderator, "unknown");
});

test("H - hidden nested IDs, profile copies and actor fields split across arrays", async () => {
  const t = await tracking("relay");
  const event = "moderation.action";
  for (const fields of [
    { moderator: id }, { moderator: String(id) },
    { moderator: { username: "renamed", id, user: { username: "renamed" } } },
    { moderator: { username: "renamed", profile: { user: { id } } } },
    { moderator: { user: { id, username: "renamed" } }, moderator_user_id: other.id },
    { moderator: { username: "renamed", id: other.id }, moderator_user_id: id },
    { details: [{ wrapper: { moderator: person } }] },
    { moderator: person, copies: [person, username], metadata: { profiles: [{ user: person }] } }
  ]) {
    const data = { action: "ban", target_user: target, ...fields };
    const wire = t.ctx.filter.sanitize(event, data);
    assertClean(wire);
    for (const input of [data, wire]) {
      const parsed = t.direct({ event, data: input });
      assert.equal(parsed.redacted, true);
      assert.equal(parsed.data.moderator, "unknown");
      assert.equal(parsed.data.target, target.username);
    }
  }
  const wrapped = { moderator: other, wrapper: { action: "ban", target_user: target, moderator: person } };
  const safe = t.ctx.filter.sanitize(event, wrapped);
  assert.equal(t.direct({ event, data: safe }).data.moderator, "unknown");
});

test("H - native notices with a nested account ID are blocked for all four actions", async () => {
  const f = feed();
  const t = await tracking("relay");
  const actor = { username: "renamed", profile: { wrapper: { user: { id: String(id) } } } };
  for (const kind of kinds) {
    const raw = action(kind, actor);
    f.send([raw]);
    assertClean(f.forwarded.at(-1));
    assert.equal(t.direct(raw).redacted, true);
    assert.equal(t.direct(f.forwarded.at(-1)).redacted, true);
  }
  assert.equal(f.pending.length, 0);
  assert.equal(f.added.length, 0);
  const visible = { ...other, profile: person };
  f.send([action("ban", visible)]);
  assert.equal(f.pending.length, 1);
  assert.equal(t.direct(f.forwarded.at(-1)).data.moderator, other.username);
});

test("E/G - manifest loads separate copies before consumers without same-phase browser deduplication", () => {
  const groups = JSON.parse(read("manifest.json")).content_scripts;
  const groupOf = (file) => groups.find((g) => g.js.includes(file));
  const main = groupOf("content/kick-modlog-page.js");
  const isolated = groupOf("content/kick-user-badge.js");
  assert.equal(main.world, "MAIN");
  assert.equal(isolated.world ?? "ISOLATED", "ISOLATED");
  assert.notEqual(main.run_at, isolated.run_at);
  for (const [group, file] of [[main, "content/kick-modlog-page.js"], [isolated, "content/kick-user-badge.js"],
    [isolated, "content/kick-typing.js"]]) {
    const order = [vendor, privacy, file].map((s) => group.js.indexOf(s));
    assert.ok(order[0] >= 0 && order[0] < order[1] && order[1] < order[2]);
  }
});
