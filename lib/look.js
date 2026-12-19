/*
 * KickMod's looks, shared by chat and the popup: nickname colours and effects, badge tiers and the
 * roles whose messages can be highlighted. The matching styles are in look.css.
 */
(() => {
  // plain colours, light enough to read on Kick's dark chat
  const NAME_COLORS = [
    "#7df9c2", "#5cc8ff", "#8ea2ff", "#c08cff", "#ff8fcf",
    "#ff7a85", "#ffa261", "#ffd76a", "#c6e56b", "#e6edf7"
  ];
  // gradients and animations, saved as "fx:<id>"
  const NAME_EFFECTS = [
    { id: "aurora", name: "Aurora" },
    { id: "ember", name: "Ember" },
    { id: "tide", name: "Tide" },
    { id: "orchid", name: "Orchid" },
    { id: "ultraviolet", name: "Ultraviolet" },
    { id: "glacier", name: "Glacier" },
    // a second row: a bright glint runs through each gradient (look.css, "shimmering")
    { id: "solar", name: "Solar" },
    { id: "crimson", name: "Crimson" },
    { id: "nebula", name: "Nebula" }
  ];
  const DEFAULT_NAME_COLOR = "#5cc8ff";

  /** The effect id of a saved value, or null for a plain colour. */
  const effectOf = (value) => NAME_EFFECTS.find((effect) => `fx:${effect.id}` === value)?.id || null;
  const validNameStyle = (value) =>
    typeof value === "string" && (/^#[0-9a-f]{6}$/i.test(value) || effectOf(value) !== null);

  // badge tiers by seconds spent on channel pages; the index is what the badge server stores
  const TIERS = [
    { name: "Scout", seconds: 0 },
    { name: "Hyper", seconds: 24 * 3600 },
    { name: "Mod", seconds: 7 * 24 * 3600 },
    { name: "Godmode", seconds: 30 * 24 * 3600 }
  ];
  const tierFor = (seconds) =>
    TIERS.reduce((found, tier, i) => ((Number(seconds) || 0) >= tier.seconds ? i : found), 0);

  // the badges are drawn by look.css (a transparent vector per tier), so there is no markup
  const BADGE_GLYPH = "";

  // highest first: someone with several roles gets the first one that is switched on.
  // Colours are those of Kick's badges; in chat they are read from the badge itself.
  const ROLES = [
    { id: "staff", name: "Kick Staff", color: "#0fff48", on: false },
    { id: "broadcaster", name: "Broadcaster", color: "#e838d0", on: false },
    { id: "moderator", name: "Moderator", color: "#00aeff", on: false },
    { id: "vip", name: "VIP", color: "#ffaf00", on: false },
    { id: "og", name: "OG", color: "#00fff2", on: false },
    { id: "founder", name: "Founder", color: "#ffaf00", on: false },
    { id: "verified", name: "Verified", color: "#0fff48", on: false }
  ];
  /** Every role's switch, with defaults for whatever was never saved. */
  const highlightSettings = (saved) =>
    Object.fromEntries(ROLES.map((role) => [role.id, typeof saved?.[role.id] === "boolean" ? saved[role.id] : role.on]));

  /** Colours picked in the popup, by role id; a role left out keeps its own colour. */
  const roleColors = (saved) =>
    Object.fromEntries(
      ROLES.filter((role) => /^#[0-9a-f]{6}$/i.test(saved?.[role.id] || "")).map((role) => [role.id, saved[role.id].toLowerCase()])
    );

  globalThis.KickModLook = {
    NAME_COLORS,
    NAME_EFFECTS,
    DEFAULT_NAME_COLOR,
    effectOf,
    validNameStyle,
    TIERS,
    tierFor,
    BADGE_GLYPH,
    ROLES,
    highlightSettings,
    roleColors
  };
})();
