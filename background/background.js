// Chrome, Edge and Opera run this as a service worker and load the rest here. Firefox runs it as a
// background page, which has no importScripts: its manifest lists these files itself.
if (typeof importScripts === "function") {
  importScripts(
    "../lib/constants.js",
    "../lib/languages.js",
    "../lib/look.js",
    "../lib/features.js",
    "../lib/net-rules.js",
    "../lib/kick-api.js",
    "../lib/vendor/noble-sha256.js",
    "../lib/privacy-filter.js",
    "../lib/moderation-parser.js",
    "seventv.js"
  );
}

const openingChannels = new Set();

KickModNetRules.ensure();

const BADGE_RETRY_MS = 30000;
const BADGE_TIMEOUT_MS = 3000;
let badgeServerDownUntil = 0;

/**
 * Presence for the chat badge and name colour: report this user (when asked to) and, if wanted,
 * list the channel's KickMod users. Lives here because a kick.com page may not call another
 * site's server. Without a server it stays quiet.
 */
async function badgeSync({ channel, share, list }) {
  if (Date.now() < badgeServerDownUntil) {
    return { users: [], failed: true };
  }
  const base = KickModConstants.BADGE_SERVER_URL;
  const options = () => ({ credentials: "omit", signal: AbortSignal.timeout(BADGE_TIMEOUT_MS) });
  try {
    if (share && !KickModPrivacy.matchesUser(share.username)) {
      const sent = await fetch(`${base}/heartbeat`, {
        ...options(),
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...share, channel })
      });
      if (sent.status === 429) {
        throw new Error("rate limited");
      }
    }
    if (!list) {
      return { users: [] };
    }
    const response = await fetch(`${base}/users?channel=${encodeURIComponent(channel)}`, options());
    if (!response.ok) {
      throw new Error(`badge server answered ${response.status}`);
    }
    const data = await response.json();
    return { users: Array.isArray(data?.users) ? data.users : [] };
  } catch {
    badgeServerDownUntil = Date.now() + BADGE_RETRY_MS;
    return { users: [], failed: true };
  }
}

/** Moderators' "is typing": report ours, or list who is typing in a channel. */
async function typingRequest(path, options) {
  if (Date.now() < badgeServerDownUntil) {
    return { users: [], failed: true };
  }
  try {
    const response = await fetch(`${KickModConstants.BADGE_SERVER_URL}${path}`, {
      ...options,
      credentials: "omit",
      signal: AbortSignal.timeout(BADGE_TIMEOUT_MS)
    });
    if (!response.ok) {
      throw new Error(`badge server answered ${response.status}`);
    }
    const data = await response.json();
    return { users: Array.isArray(data?.users) ? data.users : [] };
  } catch {
    badgeServerDownUntil = Date.now() + BADGE_RETRY_MS;
    return { users: [], failed: true };
  }
}

// badge progress: seconds spent on channel pages, kept on this PC only
const ACTIVE_KEY = "kickmod:activeSeconds";
const ACTIVE_TICK_KEY = "kickmod:activeTick";
const MAX_TICK_S = 15;
let counting = Promise.resolve();

/** Ticks from several tabs add up to wall-clock time, never more. */
function countActive() {
  counting = counting
    .then(async () => {
      const data = await chrome.storage.local.get([ACTIVE_KEY, ACTIVE_TICK_KEY]);
      const now = Date.now();
      const passed = Math.min(MAX_TICK_S, Math.max(0, (now - (data[ACTIVE_TICK_KEY] || 0)) / 1000));
      await chrome.storage.local.set({ [ACTIVE_KEY]: (data[ACTIVE_KEY] || 0) + passed, [ACTIVE_TICK_KEY]: now });
    })
    .catch(() => {});
}

// An options iframe in Firefox has runtime messaging but no tabs API. Keep
// the lookup here and return only KickMod statistics tabs to that frame.
async function statisticsTabs() {
  const page = chrome.runtime.getURL("pages/kick-statistics.html");
  const tabs = await chrome.tabs.query({});
  return tabs.filter((tab) => tab.url?.startsWith(page)).map((tab) => ({
    id: tab.id,
    channel: new URL(tab.url).searchParams.get("channel")
  }));
}

/** Live numbers from the open statistics tab(s) of a channel, for the badge on kick.com. */
async function channelCounts(channel) {
  const tabs = (await statisticsTabs()).filter((tab) => tab.channel === channel);
  const answers = await Promise.all(
    tabs.map((tab) => chrome.runtime.sendMessage({ type: "KICKMOD_STATS_STATUS", tabId: tab.id }).catch(() => null))
  );
  const status = answers.find((answer) => answer?.connected) || answers.find(Boolean);
  return status ? { found: true, bans: status.bans, timeouts: status.timeouts } : { found: false };
}

/*
 * Drops widget (content/kick-drops-tracker.js). Kick's campaign list is public; the viewer's own
 * progress is not (it needs the Kick login), so the page side keeps its own watch-time estimate.
 */
const DROPS_URL = "https://web.kick.com/api/v1/drops/campaigns";
const DROPS_TTL_MS = 5 * 60 * 1000;
let dropsCache = { at: 0, list: null };

async function dropCampaigns() {
  if (dropsCache.list && Date.now() - dropsCache.at < DROPS_TTL_MS) {
    return { ok: true, campaigns: dropsCache.list };
  }
  const json = await KickModApi.fetchJson(DROPS_URL);
  if (!Array.isArray(json?.data)) {
    return dropsCache.list ? { ok: true, campaigns: dropsCache.list } : { ok: false };
  }
  const now = Date.now();
  const list = json.data
    .filter((c) => c && typeof c.id === "string" && Date.parse(c.ends_at) > now && c.status !== "expired")
    .map((c) => ({
      id: c.id,
      name: String(c.name || ""),
      startsAt: Date.parse(c.starts_at) || 0,
      endsAt: Date.parse(c.ends_at),
      category: {
        id: Number(c.category?.id) || 0,
        slug: c.category?.slug || "",
        name: c.category?.name || "",
        image: c.category?.image_url || ""
      },
      organization: { name: c.organization?.name || "", logo: c.organization?.logo_url || "" },
      channels: (Array.isArray(c.channels) ? c.channels : []).map((ch) => String(ch?.slug || "").toLowerCase()).filter(Boolean),
      url: c.connect_url || c.url || "",
      rewards: (Array.isArray(c.rewards) ? c.rewards : []).map((r) => ({
        id: String(r?.id || ""),
        name: String(r?.name || ""),
        image: String(r?.image_url || ""),
        minutes: Number(r?.required_units) || 0
      }))
    }));
  dropsCache = { at: now, list };
  return { ok: true, campaigns: list };
}

/*
 * Events widget (content/kick-events-tracker.js): Kick's live events, as its Events page lists them.
 */
const EVENTS_TTL_MS = 3 * 60 * 1000;
const EVENTS_PAGES = 3; // 20 a page
const eventsCache = new Map(); // language -> { at, list }

async function liveEvents(language) {
  const lang = /^[a-z]{2}$/.test(language || "") ? language : "en";
  const cached = eventsCache.get(lang);
  if (cached && Date.now() - cached.at < EVENTS_TTL_MS) {
    return { ok: true, events: cached.list };
  }
  const list = [];
  let cursor = "";
  for (let page = 0; page < EVENTS_PAGES; page += 1) {
    const url = `https://web.kick.com/api/v1/events/browse?status=live&cursor=${encodeURIComponent(cursor)}&display_language=${lang}`;
    const json = await KickModApi.fetchJson(url);
    const events = json?.data?.events;
    if (!Array.isArray(events)) {
      if (page === 0) {
        return cached ? { ok: true, events: cached.list } : { ok: false };
      }
      break;
    }
    list.push(...events);
    cursor = json.data.next_cursor || "";
    if (!cursor) {
      break;
    }
  }
  const mapped = list
    .filter((e) => e && typeof e.id === "string" && typeof e.slug === "string")
    .map((e) => ({
      id: e.id,
      slug: e.slug,
      title: String(e.translated_title || e.title || ""),
      endsAt: Date.parse(e.end_time) || 0,
      viewers: Number(e.view_count) || 0,
      streams: Number(e.num_livestreams) || 0,
      image: e.assets?.thumbnail || e.category?.image_url || "",
      host: e.organiser?.user?.username || "",
      category: { id: Number(e.category?.id ?? e.category_id) || 0, slug: e.category?.slug || "", name: e.category?.name || "" }
    }));
  eventsCache.set(lang, { at: Date.now(), list: mapped });
  return { ok: true, events: mapped };
}

/*
 * Live numbers for a category: viewers from Kick's category data, live streams counted by paging
 * through its public live list (100 a page, at most STATS_PAGES pages; more shows as "1500+").
 */
const STATS_TTL_MS = 3 * 60 * 1000;
const STATS_PAGES = 15;
const statsCache = new Map(); // id -> { at, value } | { at, pending }

async function countCategory(id, slug) {
  let streams = 0;
  let summed = 0;
  let after = "";
  let capped = false;
  for (let page = 0; page < STATS_PAGES; page += 1) {
    const query = `limit=100&sort=viewer_count_desc&category_id=${id}${after ? `&after=${encodeURIComponent(after)}` : ""}`;
    const json = await KickModApi.fetchJson(`https://web.kick.com/api/v1/livestreams?${query}`);
    const list = json?.data?.livestreams;
    if (!Array.isArray(list)) {
      if (page === 0) {
        return null;
      }
      break;
    }
    streams += list.length;
    summed += list.reduce((sum, stream) => sum + (Number(stream?.viewer_count) || 0), 0);
    after = json.data.pagination?.next_cursor || "";
    if (list.length < 100 || !after) {
      break;
    }
    capped = page === STATS_PAGES - 1;
  }
  const category = slug ? await KickModApi.fetchJson(`https://kick.com/api/v1/subcategories/${encodeURIComponent(slug)}`) : null;
  const viewers = Number(category?.viewers);
  return { streams, capped, viewers: Number.isFinite(viewers) && viewers > 0 ? viewers : summed };
}

async function categoryStats(categories) {
  const now = Date.now();
  const wanted = (Array.isArray(categories) ? categories : [])
    .filter((c) => Number.isInteger(c?.id) && c.id > 0)
    .slice(0, 20);
  const entries = await Promise.all(
    wanted.map(async ({ id, slug }) => {
      const cached = statsCache.get(id);
      if (cached && now - cached.at < STATS_TTL_MS) {
        return [id, cached.value ?? (await cached.pending)];
      }
      const pending = countCategory(id, /^[a-z0-9-]{1,80}$/.test(slug || "") ? slug : "").catch(() => null);
      statsCache.set(id, { at: now, pending });
      const value = await pending;
      statsCache.set(id, value ? { at: Date.now(), value } : { at: 0, value: null });
      return [id, value];
    })
  );
  return { ok: true, stats: Object.fromEntries(entries.filter(([, value]) => value)) };
}

/** What a channel is streaming now, from its public page data. */
async function dropsChannel(slug) {
  const key = KickModApi.normalizeSlug(slug);
  if (!KickModApi.isLatinSlug(key)) {
    return { ok: false };
  }
  const data = await KickModApi.fetchJson(`https://kick.com/api/v2/channels/${encodeURIComponent(key)}`);
  if (!data) {
    return { ok: false };
  }
  const stream = data.livestream;
  const category = stream?.categories?.[0] || stream?.category || null;
  return { ok: true, slug: key, live: Boolean(stream?.is_live ?? stream), category: category?.slug || "" };
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  const type = message?.type;

  if (type === "KICKMOD_WELCOME" && sender.id === chrome.runtime.id && sender.frameId === 0 &&
      sender.tab?.active && sender.url?.startsWith("https://kick.com/")) {
    // Two windows may both have a visible Kick tab. Serialize the read and
    // write in the worker, including across simultaneous page loads.
    welcomeQueue = welcomeQueue.then(claimWelcome).catch(() => null);
    welcomeQueue.then(sendResponse);
    return true;
  }

  if (type === "KICKMOD_DROPS_CAMPAIGNS") {
    dropCampaigns().then(sendResponse, () => sendResponse({ ok: false }));
    return true;
  }

  if (type === "KICKMOD_EVENTS_LIST") {
    liveEvents(message.lang).then(sendResponse, () => sendResponse({ ok: false }));
    return true;
  }

  if (type === "KICKMOD_EVENTS_STATS") {
    categoryStats(message.categories).then(sendResponse, () => sendResponse({ ok: false }));
    return true;
  }

  if (type === "KICKMOD_DROPS_CHANNEL") {
    dropsChannel(message.channel).then(sendResponse, () => sendResponse({ ok: false }));
    return true;
  }

  if (type === "KICKMOD_7TV_SETS") {
    KickMod7tv.sets(message.channel).then(sendResponse, () => sendResponse(null));
    return true;
  }

  if (type === "KICKMOD_BADGE_SYNC") {
    badgeSync(message).then(sendResponse);
    return true;
  }

  if (type === "KICKMOD_TYPING_SEND") {
    const { channel, username, typing } = message;
    if (KickModPrivacy.matchesUser(username)) {
      sendResponse({ users: [] });
      return false;
    }
    typingRequest("/typing", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ channel, username, typing })
    }).then(sendResponse);
    return true;
  }

  if (type === "KICKMOD_TYPING_LIST") {
    typingRequest(`/typing?channel=${encodeURIComponent(message.channel)}`).then(sendResponse);
    return true;
  }

  if (type === "KICKMOD_ACTIVITY") {
    countActive();
    return false;
  }

  if (type === "KICKMOD_VALIDATE_CHANNEL") {
    KickModApi.validateChannel(message.channel).then((result) => sendResponse(result));
    return true;
  }

  if (type === "KICKMOD_IS_LIVE") {
    KickModApi.isChannelLive(message.channel).then((live) => sendResponse({ ok: true, live }));
    return true;
  }

  if (type === "KICKMOD_GET_LIVE_INFO") {
    KickModApi.getChannelLiveInfo(message.channel).then((result) => sendResponse(result));
    return true;
  }

  if (type === "KICKMOD_CHANNEL_COUNTS") {
    channelCounts(KickModApi.normalizeSlug(message.channel)).then(sendResponse);
    return true;
  }

  if (type === "KICKMOD_LIST_STATISTICS" && sender.id === chrome.runtime.id) {
    statisticsTabs().then(sendResponse, (error) => {
      console.error("KickMod could not list statistics tabs", error);
      sendResponse([]);
    });
    return true;
  }

  // The settings at one place of them (e.g. "quick-templates"), in a tab: for pages that have no
  // in-page settings window (dashboard.kick.com). Only from KickMod's own scripts, only a plain name.
  if (type === "KICKMOD_OPEN_OPTIONS") {
    const target = typeof message.target === "string" && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(message.target) ? message.target : "home";
    if (sender.id !== chrome.runtime.id) {
      sendResponse({ opened: false });
      return false;
    }
    const base = chrome.runtime.getURL("pages/options.html");
    const url = `${base}#${target}`;
    chrome.tabs.query({}, (tabs) => {
      const existing = tabs.find((tab) => tab?.url?.startsWith(base));
      if (existing?.id) {
        // an open settings tab: brought forward and sent to the place (a hash change, no reload)
        chrome.tabs.update(existing.id, { active: true, url });
        chrome.windows.update(existing.windowId, { focused: true }).catch(() => {});
        sendResponse({ opened: false, tabId: existing.id });
        return;
      }
      chrome.tabs.create({ url }, (tab) => sendResponse({ opened: true, tabId: tab?.id }));
    });
    return true;
  }

  if (type === "KICKMOD_OPEN_STATISTICS") {
    const channel = KickModApi.normalizeSlug(message.channel);
    if (!KickModApi.isLatinSlug(channel)) {
      sendResponse({ opened: false });
      return false;
    }
    const url = chrome.runtime.getURL(`pages/kick-statistics.html?channel=${encodeURIComponent(channel)}`);

    if (channel && openingChannels.has(channel)) {
      sendResponse({ opened: false });
      return false;
    }
    if (channel) {
      openingChannels.add(channel);
    }

    chrome.tabs.query({}, (tabs) => {
      const existing = tabs.find((tab) => {
        if (!tab?.url) {
          return false;
        }
        // exact channel match: "abc" must not reuse the tab for "abcd"
        return (
          tab.url.startsWith(chrome.runtime.getURL("pages/kick-statistics.html")) &&
          new URL(tab.url).searchParams.get("channel") === channel
        );
      });

      if (existing?.id) {
        chrome.tabs.update(existing.id, { active: true });
        chrome.windows.update(existing.windowId, { focused: true }).catch(() => {});
        sendResponse({ opened: false, tabId: existing.id });
        if (channel) {
          openingChannels.delete(channel);
        }
        return;
      }

      chrome.tabs.create({ url }, (tab) => {
        sendResponse({ opened: true, tabId: tab?.id });
        if (channel) {
          openingChannels.delete(channel);
        }
      });
    });

    if (channel) {
      setTimeout(() => openingChannels.delete(channel), 2000);
    }
    return true;
  }

  return false;
});

// Several switches now start off. People who had KickMod before keep what they were seeing: on
// the update, whatever they never saved is written down once with the old default.
const DEFAULTS_KEY = "kickmod:defaultsVersion";
const OLD_DEFAULTS = {
  "kickmod:followCounter": true,
  "kickmod:wheelVolume": true,
  "kickmod:typingIndicator": true,
  "kickmod:hideNewMessages": false
};
const OLD_HIGHLIGHT = { staff: true, broadcaster: true, moderator: true, vip: true, og: true, founder: false, verified: false };
const HIGHLIGHT_KEY = "kickmod:highlight";

async function keepOldDefaults(reason) {
  if (reason !== "install" && reason !== "update") {
    return;
  }
  const legacy = ["kickmod:modLog", "kickmod:keepBanned"];
  const data = await chrome.storage.local.get([DEFAULTS_KEY, HIGHLIGHT_KEY, ...Object.keys(OLD_DEFAULTS),
    ...legacy, "kickmod:modVisibility", "kickmod:hotkeys", WELCOME]);
  const write = {};
  const upgrading = reason === "update" && !(data[DEFAULTS_KEY] >= 3);
  if (!(data[DEFAULTS_KEY] >= 3)) write[DEFAULTS_KEY] = 3;
  if (reason === "install" && !data[WELCOME]) {
    // Store Viewer before the first Kick tab starts, even if setup never opens.
    Object.assign(write, KickModFeatures.profilePreset("viewer"));
    write[WELCOME] = "pending";
  }
  if (reason === "update" && !data[DEFAULTS_KEY]) {
    data["kickmod:modLog"] ??= true;
    Object.entries(OLD_DEFAULTS).forEach(([key, value]) => {
      if (data[key] === undefined) {
        write[key] = value;
      }
    });
    write[HIGHLIGHT_KEY] = { ...OLD_HIGHLIGHT, ...data[HIGHLIGHT_KEY] };
  }
  if (upgrading && data["kickmod:modVisibility"] === undefined) {
    write["kickmod:modVisibility"] = KickModFeatures.legacyVisibility(data);
  }
  const bindings = data["kickmod:hotkeys"];
  if (bindings?.modLog || bindings?.keepBanned) {
    const { modLog, keepBanned, ...rest } = bindings;
    rest.modVisibility ??= modLog || keepBanned;
    write["kickmod:hotkeys"] = rest;
  }
  if (Object.keys(write).length) await chrome.storage.local.set(write);
  if (upgrading) await chrome.storage.local.remove(legacy);
  if (write[WELCOME]) await startOpenTabs();
}

const WELCOME = "kickmod:welcome";
let welcomeQueue = Promise.resolve();

async function claimWelcome() {
  const data = await chrome.storage.local.get([WELCOME, "kickmod:enabled", "kickmod:lang"]);
  if (data[WELCOME] !== "pending" || data["kickmod:enabled"] === false) return null;
  const lang = KickModLang.resolve(data["kickmod:lang"] || chrome.i18n.getUILanguage());
  const locale = lang === "zh" ? "zh_CN" : lang;
  const url = chrome.runtime.getURL(`_locales/${locale}/messages.json`);
  const messages = await fetch(url).then((response) => response.json());
  const text = Object.fromEntries(Object.entries(messages)
    .filter(([key]) => key.startsWith("welcome")).map(([key, item]) => [key, item.message]));
  await chrome.storage.local.set({ [WELCOME]: "shown" });
  return { lang, text };
}

// Declarative scripts don't run retroactively. Start the same top-frame
// modules on already loaded Kick documents, without reloading their streams.
async function startOpenTabs() {
  const tabs = await chrome.tabs.query({ url: "https://kick.com/*" });
  const scripts = chrome.runtime.getManifest().content_scripts.filter((item) => item.matches.includes("https://kick.com/*"));
  // A playing stream can keep tabs.Tab.status at "loading" even after the
  // document is complete. Let the default document_idle injection wait.
  await Promise.allSettled(tabs.filter((tab) => !tab.discarded).map(async (tab) => {
    const [page] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => location.origin === "https://kick.com" && !globalThis.KickModRuntime
    });
    if (!page?.result) return;
    const target = { tabId: tab.id };
    if (page.documentId) target.documentIds = [page.documentId];
    await chrome.scripting.insertCSS({ target, files: scripts.flatMap((item) => item.css || []) });
    for (const world of ["MAIN", "ISOLATED"]) {
      const files = scripts.filter((item) => (item.world || "ISOLATED") === world).flatMap((item) => item.js);
      await chrome.scripting.executeScript({ target, world, files: [...new Set(files)] });
    }
  }));
}

// removed features: their stored values are dropped
const RETIRED_KEYS = ["kickmod:sevenTvRecent", "kickmod:7tvRecentSent"];

chrome.runtime.onInstalled.addListener(({ reason }) => {
  keepOldDefaults(reason).catch(() => {});
  chrome.storage.local.remove(RETIRED_KEYS).catch(() => {});
  chrome.storage.local.get(KickModConstants.LANG_KEY, (data) => {
    if (!data[KickModConstants.LANG_KEY]) {
      const lang = KickModLang.resolve(chrome.i18n.getUILanguage());
      chrome.storage.local.set({ [KickModConstants.LANG_KEY]: lang });
    }
  });
});
