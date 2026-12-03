/* global KickMod7tv, KickModApi */

/**
 * 7TV emote sets, public data only: the global set and the set a Kick channel has on 7TV.
 * Kept in memory and in storage for a while; when 7TV cannot be reached, the last copy is used.
 */
const KickMod7tv = (() => {
  const API = "https://7tv.io/v3";
  const PREFIX = "kickmod:7tvSet:";
  const GLOBAL_TTL = 6 * 60 * 60 * 1000;
  const CHANNEL_TTL = 15 * 60 * 1000;
  const RETRY_AFTER = 60 * 1000;
  const TIMEOUT_MS = 15000;
  const MAX_CHANNELS = 20; // stored channel sets; the oldest go first
  const ID = /^[0-9A-Za-z]{10,40}$/;
  const FORMAT = 2; // of a stored set; an older one is asked for again

  const memory = new Map(); // key -> { at, list }
  const loading = new Map(); // key -> promise
  const failedAt = new Map(); // key -> time of the last failure

  const size = (value) => (Number.isFinite(value) && value > 0 && value < 1024 ? value : 32);

  /** 7TV's entries as the little the page needs: name, id, 1x size, zero-width, animated. */
  function compact(entries) {
    return (Array.isArray(entries) ? entries : []).flatMap((entry) => {
      const data = entry?.data;
      const name = entry?.name || data?.name;
      const id = data?.id || entry?.id;
      if (!data || typeof name !== "string" || !name || name.length > 100 || /\s/.test(name) || !ID.test(id)) {
        return [];
      }
      const one = data.host?.files?.find((file) => file.name === "1x.webp");
      const emote = { n: name, i: id, w: size(one?.width), h: size(one?.height) };
      // "zero width": drawn over the emote before it
      if ((entry.flags & 1) === 1 || (data.flags & 256) === 256) {
        emote.z = 1;
      }
      // animated ones also have a still first frame, a tenth of the size
      if (data.animated) {
        emote.a = 1;
      }
      return [emote];
    });
  }

  /** The parsed answer, or null when 7TV has nothing there (404). Throws on any other failure. */
  async function request(url) {
    const response = await fetch(url, { credentials: "omit", signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (response.status === 404) {
      return null;
    }
    if (!response.ok) {
      throw new Error(`7TV answered ${response.status}`);
    }
    return response.json();
  }

  async function prune() {
    const all = await chrome.storage.local.get(null);
    const old = Object.keys(all)
      .filter((key) => key.startsWith(`${PREFIX}channel:`))
      .sort((a, b) => all[b].at - all[a].at)
      .slice(MAX_CHANNELS);
    if (old.length) {
      await chrome.storage.local.remove(old);
    }
  }

  /** { list, failed } from memory, storage or the network, in that order. */
  async function cached(key, ttl, fetchList) {
    let entry = memory.get(key) || (await chrome.storage.local.get(PREFIX + key))[PREFIX + key];
    const fresh = entry?.v === FORMAT && Date.now() - entry.at < ttl;
    if (fresh || Date.now() - (failedAt.get(key) || 0) < RETRY_AFTER) {
      if (entry) {
        memory.set(key, entry);
      }
      return { list: entry?.list || [], failed: !entry };
    }
    try {
      entry = { v: FORMAT, at: Date.now(), list: await fetchList() };
      memory.set(key, entry);
      failedAt.delete(key);
      await chrome.storage.local.set({ [PREFIX + key]: entry });
      if (key.startsWith("channel:")) {
        await prune();
      }
    } catch {
      failedAt.set(key, Date.now());
    }
    return { list: entry?.list || [], failed: !entry };
  }

  /** One request per key at a time, however many tabs ask. */
  function shared(key, ttl, fetchList) {
    if (!loading.has(key)) {
      loading.set(
        key,
        cached(key, ttl, fetchList).finally(() => loading.delete(key))
      );
    }
    return loading.get(key);
  }

  const globalSet = () =>
    shared("global", GLOBAL_TTL, async () => compact((await request(`${API}/emote-sets/global`))?.emotes));

  // 7TV knows a Kick channel by its owner's user id, which Kick's public channel data gives
  const channelSet = (slug) =>
    shared(`channel:${slug}`, CHANNEL_TTL, async () => {
      const channel = await KickModApi.fetchJson(`https://kick.com/api/v2/channels/${encodeURIComponent(slug)}`);
      const userId = Number(channel?.user_id);
      if (!userId) {
        throw new Error("no Kick user id");
      }
      return compact((await request(`${API}/users/kick/${userId}`))?.emote_set?.emotes);
    });

  async function sets(value) {
    const slug = KickModApi.normalizeSlug(value);
    const [global, channel] = await Promise.all([
      globalSet(),
      KickModApi.isLatinSlug(slug) ? channelSet(slug) : { list: [], failed: false }
    ]);
    return { global: global.list, channel: channel.list, failed: { global: global.failed, channel: channel.failed } };
  }

  return { sets };
})();
