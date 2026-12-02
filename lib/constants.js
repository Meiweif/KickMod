/* global KickModConstants */
const KickModConstants = {
  REALTIME_API: "https://web.kick.com/api/v1/realtime",
  LANG_KEY: "kickmod:lang",
  // presence server for the "K" chat badge, typing indicator and name colours
  // (another host also needs an entry in the manifest's host_permissions)
  BADGE_SERVER_URL: "https://api.kickmod.dev",
  PERMANENT_BAN_THRESHOLD_SEC: 10 * 365 * 24 * 3600,
  PROFILE_CACHE_TTL_MS: 10 * 60 * 1000
};

if (typeof module !== "undefined") {
  module.exports = KickModConstants;
}
