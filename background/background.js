// Chrome, Edge and Opera run this as a service worker and load the rest here. Firefox runs it as a
// background page, which has no importScripts: its manifest lists these files itself.
if (typeof importScripts === "function") {
  importScripts(
    "../lib/constants.js",
    "../lib/languages.js",
    "../lib/net-rules.js",
    "../lib/kick-api.js",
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
    if (share) {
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

/** Live numbers from the open statistics tab(s) of a channel, for the badge on kick.com. */
async function channelCounts(channel) {
  const page = chrome.runtime.getURL("pages/kick-statistics.html");
  const tabs = (await chrome.tabs.query({})).filter(
    (tab) => tab.url?.startsWith(page) && new URL(tab.url).searchParams.get("channel") === channel
  );
  const answers = await Promise.all(
    tabs.map((tab) => chrome.runtime.sendMessage({ type: "KICKMOD_STATS_STATUS", tabId: tab.id }).catch(() => null))
  );
  const status = answers.find((answer) => answer?.connected) || answers.find(Boolean);
  return status ? { found: true, bans: status.bans, timeouts: status.timeouts } : { found: false };
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  const type = message?.type;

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
  "kickmod:modLog": true,
  "kickmod:typingIndicator": true,
  "kickmod:hideNewMessages": false
};
const OLD_HIGHLIGHT = { staff: true, broadcaster: true, moderator: true, vip: true, og: true, founder: false, verified: false };
const HIGHLIGHT_KEY = "kickmod:highlight";

async function keepOldDefaults(reason) {
  if (reason !== "install" && reason !== "update") {
    return;
  }
  const data = await chrome.storage.local.get([DEFAULTS_KEY, HIGHLIGHT_KEY, ...Object.keys(OLD_DEFAULTS)]);
  if (data[DEFAULTS_KEY]) {
    return;
  }
  const write = { [DEFAULTS_KEY]: 2 };
  if (reason === "update") {
    Object.entries(OLD_DEFAULTS).forEach(([key, value]) => {
      if (data[key] === undefined) {
        write[key] = value;
      }
    });
    write[HIGHLIGHT_KEY] = { ...OLD_HIGHLIGHT, ...data[HIGHLIGHT_KEY] };
  }
  await chrome.storage.local.set(write);
}

chrome.runtime.onInstalled.addListener(({ reason }) => {
  keepOldDefaults(reason).catch(() => {});
  chrome.storage.local.get(KickModConstants.LANG_KEY, (data) => {
    if (!data[KickModConstants.LANG_KEY]) {
      const lang = KickModLang.resolve(chrome.i18n.getUILanguage());
      chrome.storage.local.set({ [KickModConstants.LANG_KEY]: lang });
    }
  });
});
