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
    { id: "glacier", name: "Glacier" }
  ];
  const DEFAULT_NAME_COLOR = "#5cc8ff";

  /** The effect id of a saved value, or null for a plain colour. */
  const effectOf = (value) => NAME_EFFECTS.find((effect) => `fx:${effect.id}` === value)?.id || null;
  const validNameStyle = (value) =>
    typeof value === "string" && (/^#[0-9a-f]{6}$/i.test(value) || effectOf(value) !== null);

  // badge tiers by hours spent on channel pages
  const TIERS = [
    { name: "Spark", hours: 0 },
    { name: "Pulse", hours: 5 },
    { name: "Orbit", hours: 25 },
    { name: "Nova", hours: 100 }
  ];
  const tierFor = (seconds) =>
    TIERS.reduce((found, tier, i) => ((Number(seconds) || 0) / 3600 >= tier.hours ? i : found), 0);

  // constant markup: the "K"; look.css colours it and its tile per tier
  const BADGE_GLYPH =
    '<svg viewBox="0 0 18 18" aria-hidden="true">' +
    '<path d="M5 4h2.8v3.6L11 4h3.3l-4.2 4.7 4.4 5.3h-3.4l-3.3-4.2v4.2H5z"/></svg>';

  // highest first: someone with several roles gets the first one that is switched on.
  // Colours are those of Kick's badges; in chat they are read from the badge itself.
  const ROLES = [
    { id: "staff", name: "Kick Staff", color: "#0fff48", on: true },
    { id: "broadcaster", name: "Broadcaster", color: "#e838d0", on: true },
    { id: "moderator", name: "Moderator", color: "#00aeff", on: true },
    { id: "vip", name: "VIP", color: "#ffaf00", on: true },
    { id: "og", name: "OG", color: "#00fff2", on: true },
    { id: "founder", name: "Founder", color: "#ffaf00", on: false },
    { id: "verified", name: "Verified", color: "#0fff48", on: false }
  ];
  /** Every role's switch, with defaults for whatever was never saved. */
  const highlightSettings = (saved) =>
    Object.fromEntries(ROLES.map((role) => [role.id, typeof saved?.[role.id] === "boolean" ? saved[role.id] : role.on]));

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
    highlightSettings
  };
})();
