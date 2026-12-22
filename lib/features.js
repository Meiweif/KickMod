/*
 * Every switch KickMod has, in one list: the popup shows a hotkey row for each, and the page
 * script flips them. A feature is one stored value, either a key of its own or one entry in an
 * object of flags (the Hide list, the highlighted roles).
 */
(() => {
  const HIDE_KEY = "kickmod:hide";
  const HIGHLIGHT_KEY = "kickmod:highlight";

  // Kick's elements that can be hidden, by group, as the popup's Hide list shows them
  const HIDE_GROUPS = {
    actions: ["follow", "giftSubs", "subscribe"],
    chatIcons: ["channelPoints", "kicks", "drops"],
    notices: ["followersOnly", "slowMode", "connecting"],
    pinned: ["pinnedBanner"],
    home: ["liveStats", "categoryRows"],
    modIcons: ["pinIcon", "deleteIcon"],
    sidebar: ["similarChannels", "recommended"],
    chatWidgets: ["prediction", "kicksBanner", "gifterBoard"],
    chatInput: ["quickEmotes"]
  };

  // label: the popup's text key; the stored value is `key`, or `key[path]` when there is a path
  const MAIN = [
    { id: "header", key: "kickmod:headerButton", on: true, label: "headerToggle" },
    { id: "counter", key: "kickmod:followCounter", on: false, label: "counterToggle" },
    { id: "player", key: "kickmod:playerControls", on: true, label: "playerToggle" },
    { id: "catchUpLive", key: "kickmod:catchUpLive", on: false, label: "catchUpLive" },
    { id: "adblock", key: "kickmod:adblock", on: false, label: "adblockToggle" },
    { id: "wheelVolume", key: "kickmod:wheelVolume", on: false, label: "wheelVolume" },
    { id: "volumeBoost", key: "kickmod:volumeBoost", on: true, label: "volumeBoost" },
    { id: "compressor", key: "kickmod:audioCompressor", on: false, label: "compressorToggle" },
    { id: "vodDownload", key: "kickmod:vodDownload", on: true, label: "vodToggle" },
    { id: "hiddenViewers", key: "kickmod:hiddenViewers", on: true, label: "hiddenViewers" },
    { id: "altPause", key: "kickmod:altPause", on: true, label: "altPause" },
    { id: "smooth", key: "kickmod:smooth", on: false, label: "smooth" },
    { id: "hideNew", key: "kickmod:hideNewMessages", on: true, label: "hideNew" },
    { id: "modVisibility", key: "kickmod:modVisibility", on: true, label: "modVisibility" },
    { id: "dimDeleted", key: "kickmod:dimDeleted", on: false, label: "dimDeleted" },
    { id: "sendKeep", key: "kickmod:sendKeep", on: false, label: "sendKeep" },
    { id: "repeatMessage", key: "kickmod:repeatMessage", on: false, label: "repeatMessage" },
    { id: "typing", key: "kickmod:typingIndicator", on: false, label: "typing" },
    { id: "bulkMod", key: "kickmod:bulkMod", on: false, label: "bulkModToggle" },
    { id: "cmdResponder", key: "kickmod:cmdResponder", on: false, label: "cmdResponderToggle" },
    { id: "quickButtons", key: "kickmod:quickButtons", on: false, label: "quickButtonsToggle" },
    { id: "chatHighlights", key: "kickmod:chatHighlights", on: true, label: "kwToggle" },
    { id: "autoRules", key: "kickmod:autoRules", on: true, label: "autoRulesToggle" },
    { id: "rewardsTimer", key: "kickmod:rewardsTimer", on: true, label: "rewardsToggle" },
    { id: "dropsTracker", key: "kickmod:dropsTracker", on: true, label: "dropsToggle" },
    { id: "eventsTracker", key: "kickmod:eventsTracker", on: true, label: "eventsToggle" },
    { id: "chatSearch", key: "kickmod:chatSearch", on: true, label: "chatSearchToggle" },
    { id: "charCounter", key: "kickmod:charCounter", on: true, label: "charCounterToggle" },
    { id: "sessionStats", key: "kickmod:sessionStats", on: true, label: "sessionStatsToggle" },
    { id: "followSort", key: "kickmod:followSort", on: true, label: "followSortToggle" },
    { id: "followPins", key: "kickmod:followPins", on: true, label: "followPinsToggle" },
    { id: "sevenTv", key: "kickmod:sevenTv", on: true, label: "sevenTv" },
    { id: "nameColor", key: "kickmod:nameColorOn", on: false, label: "nameColorToggle" },
    { id: "showOwn", key: "kickmod:badgeShowOwn", on: true, label: "showOwn", old: "kickmod:userBadge" },
    { id: "showOthers", key: "kickmod:badgeShowOthers", on: true, label: "showOthers", old: "kickmod:userBadge" }
  ].map((feature) => ({ ...feature, group: "main" }));

  const roles = () =>
    KickModLook.ROLES.map((role) => ({
      id: `role:${role.id}`,
      key: HIGHLIGHT_KEY,
      path: role.id,
      on: role.on,
      label: "highlightTitle",
      suffix: role.name,
      group: "roles"
    }));

  const hides = () =>
    Object.entries(HIDE_GROUPS).flatMap(([group, items]) =>
      items.map((item) => ({ id: `hide:${item}`, key: HIDE_KEY, path: item, on: false, label: `hide_${item}`, group: "hide", of: group }))
    );

  // Quick Buttons: the presets the chat header's button sends, [{ id, title, message, count }]
  const QUICK_PRESETS_KEY = "kickmod:quickPresets";
  const QUICK_LIMITS = { presets: 30, title: 40, message: 500, count: 10 };

  const isPreset = (item) =>
    Boolean(item) && typeof item === "object" && typeof item.title === "string" && typeof item.message === "string";

  /** Stored presets, made safe to use. Unless keepEmpty, presets with nothing to send are left out. */
  function cleanPresets(value, keepEmpty) {
    if (!Array.isArray(value)) {
      return [];
    }
    const seen = new Set();
    return value
      .filter(isPreset)
      .map((item, index) => {
        let id = typeof item.id === "string" && item.id && item.id.length <= 64 ? item.id : `p${index}-${Date.now().toString(36)}`;
        if (seen.has(id)) {
          id = `${id}-${index}`;
        }
        seen.add(id);
        const count = Number(item.count);
        return {
          id,
          title: item.title.slice(0, QUICK_LIMITS.title),
          message: item.message.slice(0, QUICK_LIMITS.message),
          count: Number.isInteger(count) ? Math.min(QUICK_LIMITS.count, Math.max(1, count)) : 1
        };
      })
      .filter((item) => keepEmpty || item.message.trim())
      .slice(0, QUICK_LIMITS.presets);
  }

  // Command Auto-Responder: [{ id, trigger, response }] and the per-user cooldown in seconds
  const CMD_RULES_KEY = "kickmod:cmdRules";
  const CMD_COOLDOWN_KEY = "kickmod:cmdCooldown";
  const CMD_LIMITS = { rules: 30, trigger: 32, response: 500, cooldownMin: 5, cooldownDefault: 15 };

  /** A trigger as it is matched: one word, no spaces, any case ("!Discord" → "!discord"). */
  const cleanTrigger = (value) => String(value ?? "").trim().split(/\s+/)[0].slice(0, CMD_LIMITS.trigger).toLowerCase();

  /** Seconds between two replies to the same viewer for the same command: never under 5, 15 when unset. */
  function cleanCmdCooldown(value) {
    if (value === undefined || value === null || String(value).trim() === "") {
      return CMD_LIMITS.cooldownDefault;
    }
    return Math.min(Number.MAX_SAFE_INTEGER, Math.max(CMD_LIMITS.cooldownMin, Math.floor(Number(value)) || CMD_LIMITS.cooldownMin));
  }

  const isCmdRule = (item) => Boolean(item) && typeof item === "object" && typeof item.trigger === "string" && typeof item.response === "string";

  /** Stored rules, made safe to use. Unless keepEmpty, rules missing a trigger or a reply are left out. */
  function cleanCmdRules(value, keepEmpty) {
    if (!Array.isArray(value)) {
      return [];
    }
    const seen = new Set();
    return value
      .filter(isCmdRule)
      .map((item, index) => {
        let id = typeof item.id === "string" && item.id && item.id.length <= 64 ? item.id : `c${index}-${Date.now().toString(36)}`;
        if (seen.has(id)) {
          id = `${id}-${index}`;
        }
        seen.add(id);
        return {
          id,
          trigger: keepEmpty ? item.trigger.replace(/\s+/g, "").slice(0, CMD_LIMITS.trigger) : cleanTrigger(item.trigger),
          response: item.response.replace(/[\r\n]+/g, " ").slice(0, CMD_LIMITS.response)
        };
      })
      .filter((item) => keepEmpty || (item.trigger && item.response.trim()))
      .slice(0, CMD_LIMITS.rules);
  }

  const validCmdRules = (value) => Array.isArray(value) && value.length <= CMD_LIMITS.rules && value.every(isCmdRule);

  const validPresets = (value) => Array.isArray(value) && value.length <= QUICK_LIMITS.presets && value.every(isPreset);

  const all = () => [...MAIN, ...roles(), ...hides()];
  const storageKeys = () => [...new Set(all().flatMap((feature) => [feature.key, feature.old].filter(Boolean)))];

  // First-run profiles are complete snapshots. A new switch stays off until
  // explicitly included here, even if its fallback for existing users is on.
  function profilePreset(role) {
    const moderator = role === "moderator";
    const enabled = new Set([
      "header", "followSort", "sevenTv", "wheelVolume", "compressor", "player", "altPause",
      "role:staff", "role:broadcaster", "role:moderator", "role:vip", "role:og", "role:founder", "role:verified",
      ...(moderator ? ["hideNew", "hide:deleteIcon", "quickButtons"] : ["modVisibility"])
    ]);
    const values = {
      // These sub-options have no individual hotkey in all().
      "kickmod:sevenTvInput": !moderator,
      "kickmod:hlColorOn": false,
      "kickmod:hlSound": false,
      "kickmod:followSortMode": "desc",
      "kickmod:modStyle": "standard",
      "kickmod:quickTimeout": moderator ? 10 : null
    };
    for (const { id, key, path } of all()) {
      if (path) (values[key] ??= {})[path] = enabled.has(id);
      else values[key] = enabled.has(id);
    }
    return values;
  }

  // A split preference is only possible on upgrade or when reading an old
  // backup. Keep its exact behaviour until the first unified switch change.
  function legacyVisibility(data) {
    const actions = data["kickmod:modLog"] === true;
    const messages = data["kickmod:keepBanned"] !== false;
    return actions === messages ? actions : actions ? "actions" : "messages";
  }

  /** Whether a feature is on, given what the storage holds. */
  function read(feature, data) {
    if (feature.path) {
      const flags = data[feature.key];
      return typeof flags?.[feature.path] === "boolean" ? flags[feature.path] : feature.on;
    }
    const value = data[feature.key];
    if (feature.id === "modVisibility") return (value ?? true) === true;
    if (typeof value === "boolean") {
      return value;
    }
    // 1.10's single badge switch stands in until the two newer ones are set
    return feature.old ? data[feature.old] !== false : feature.on;
  }

  /** What to write to flip a feature, and the state it will have. */
  function flip(feature, data) {
    const next = !read(feature, data);
    if (feature.path) {
      return { next, write: { [feature.key]: { ...(data[feature.key] || {}), [feature.path]: next } } };
    }
    return { next, write: { [feature.key]: next } };
  }

  /** "Alt+B": the key is named by its place on the keyboard, so another layout still works. */
  function comboOf(event) {
    const code = event.code || "";
    const key = /^Key[A-Z]$/.test(code) ? code.slice(3) : /^Digit\d$/.test(code) ? code.slice(5) : code || event.key;
    if (!key || /^(Control|Shift|Alt|Meta)(Left|Right)?$/.test(key) || key === "Dead" || key === "Unidentified") {
      return null; // a modifier on its own
    }
    return [event.ctrlKey && "Ctrl", event.altKey && "Alt", event.shiftKey && "Shift", event.metaKey && "Meta", key]
      .filter(Boolean)
      .join("+");
  }

  const validCombo = (value) => typeof value === "string" && /^(Ctrl\+)?(Alt\+)?(Shift\+)?(Meta\+)?[A-Za-z0-9]{1,20}$/.test(value);

  // These unmodified keys belong to Kick's player. Modified chords remain
  // independent, e.g. Alt+M can still toggle an extension feature.
  const playerKeys = Object.freeze({
    Space: "hkPlayback", K: "hkPlayback", M: "hkMute", F: "hkFullscreen",
    T: "hkTheatre", C: "hkClip", ArrowLeft: "hkBack", ArrowRight: "hkForward"
  });

  function cleanHotkeys(bindings) {
    const { modLog, keepBanned, ...current } = bindings || {};
    const previous = modLog || keepBanned;
    if (previous) current.modVisibility ??= previous;
    const known = new Set(all().map((feature) => feature.id));
    // Keep old player-key assignments visible in settings for reassignment.
    // They never run on Kick or override a native shortcut.
    const used = new Set();
    return Object.fromEntries(Object.entries(current).filter(([id, combo]) => {
      if (!known.has(id) || !validCombo(combo) || used.has(combo)) return false;
      used.add(combo);
      return true;
    }));
  }

  const liveDelays = Object.freeze(["auto", "2", "3", "4", "5"]);
  const sliderLimit = 5;
  const sliderDefaults = Object.freeze([1, 5, 10, 30, 60]);
  // Older backups contain up to ten ascending durations. Keep the shortest five.
  const readableSteps = (steps) => Array.isArray(steps) && steps.length > 0 && steps.length <= 10 &&
    steps.every((m, i) => Number.isInteger(m) && m >= 1 && m <= 10080 && (!i || steps[i - 1] < m));
  const validSteps = (steps) => readableSteps(steps) && steps.length <= sliderLimit;
  const cleanSteps = (steps) => readableSteps(steps) ? steps.slice(0, sliderLimit) : sliderDefaults;

  globalThis.KickModFeatures = {
    liveDelays, sliderLimit, sliderDefaults, validSteps, readableSteps, cleanSteps,
    legacyVisibility,
    HIDE_GROUPS,
    QUICK_PRESETS_KEY,
    QUICK_LIMITS,
    cleanPresets,
    validPresets,
    CMD_RULES_KEY,
    CMD_COOLDOWN_KEY,
    CMD_LIMITS,
    cleanTrigger,
    cleanCmdCooldown,
    cleanCmdRules,
    validCmdRules,
    all,
    profilePreset,
    storageKeys,
    read,
    flip,
    playerKeys,
    cleanHotkeys,
    comboOf,
    validCombo
  };
})();
