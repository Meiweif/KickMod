// Shared route policy for the isolated content scripts. Read the current
// path on every call, including between a history change and the next DOM update.
(() => {
  const system = new Set([
    "kick", "rewards-hub", "rewards", "drops", "events", "browse", "following",
    "categories", "category", "search", "directory", "explore", "discover",
    "video", "videos", "clip", "clips", "live", "streams", "channels",
    "subscriptions", "transactions", "wallet", "payments", "payment", "checkout",
    "purchases", "kicks", "gifts", "inventory", "messages", "notifications",
    "account", "profile", "settings", "dashboard", "creator-dashboard", "moderator",
    "popout", "auth", "oauth", "oauth2", "login", "logout", "register", "signup",
    "sign-up", "sign-in", "forgot-password", "reset-password", "verify-email",
    "about", "help", "support", "terms", "terms-of-service", "privacy", "privacy-policy",
    "community-guidelines", "safety", "legal", "dmca", "cookies", "cookie-policy",
    "jobs", "partners", "advertise", "developers", "download", "embed", "player",
    "api", "assets", "static", "robots.txt", "sitemap.xml", "favicon.ico"
  ]);

  function valid(name) {
    return typeof name === "string" && /^[a-z0-9][a-z0-9_.-]{1,39}$/i.test(name) && !system.has(name.toLowerCase().replace(/_/g, "-"));
  }

  function channel(path = location.pathname, host = location.hostname) {
    const [root = "", child = ""] = path.toLowerCase().split("/").filter(Boolean);
    const nested = root === "popout" || root === "moderator";
    if (host === "dashboard.kick.com" && !nested) return null;
    const name = nested ? child : root;
    return valid(name) ? name : null;
  }

  // The owner's dashboard has no channel in its URL. Only tools that can work
  // without a slug may use it until the signed-in name is known.
  function ownerDashboard() {
    return location.hostname === "dashboard.kick.com" && /^\/stream\/?$/i.test(location.pathname);
  }

  globalThis.KickModRoutes = Object.freeze({ valid, channel, ownerDashboard });

  // Like the hydration probe, MAIN scripts can ask a yes/no question. Browser
  // content script loaders can deduplicate a file included in both worlds.
  document.addEventListener("kickmod:channel-route", (event) => {
    if (ownerDashboard() || channel()) event.preventDefault();
  }, true);
})();
