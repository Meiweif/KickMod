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
    { id: "wheelVolume", key: "kickmod:wheelVolume", on: false, label: "wheelVolume" },
    { id: "altPause", key: "kickmod:altPause", on: true, label: "altPause" },
    { id: "smooth", key: "kickmod:smooth", on: false, label: "smooth" },
    { id: "hideNew", key: "kickmod:hideNewMessages", on: true, label: "hideNew" },
    { id: "modLog", key: "kickmod:modLog", on: false, label: "modLog" },
    { id: "typing", key: "kickmod:typingIndicator", on: false, label: "typing" },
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

  const all = () => [...MAIN, ...roles(), ...hides()];
  const storageKeys = () => [...new Set(all().flatMap((feature) => [feature.key, feature.old].filter(Boolean)))];

  /** Whether a feature is on, given what the storage holds. */
  function read(feature, data) {
    if (feature.path) {
      const flags = data[feature.key];
      return typeof flags?.[feature.path] === "boolean" ? flags[feature.path] : feature.on;
    }
    const value = data[feature.key];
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

  globalThis.KickModFeatures = { HIDE_GROUPS, all, storageKeys, read, flip, comboOf, validCombo };
})();
