/*
 * Runs in the page's own world and changes only the body of Kick's own ban request:
 *  - the hourglass icon always times out for 5 minutes; with another duration set in the popup,
 *    the request that click produces gets that duration;
 *  - a permanent ban sent without a reason gets the popup's default ban reason, and a timeout
 *    (the hourglass's or any other) sent without one gets its default timeout reason.
 * Headers (including the login) pass through untouched and are never read.
 */
(() => {
  // both set by kick-timeout.js
  const SETTING_ATTR = "data-km-quick-timeout";
  const REASON_ATTR = "data-km-ban-reason";
  const TIMEOUT_REASON_ATTR = "data-km-timeout-reason";
  const ROW_OF_ICONS = '[style*="--chatroom-mod-actions-display"]';
  const TIMEOUT_LABELS = new Set(["Timeout the user", "Timeout user", "Дать таймаут пользователю", "Отправить пользователя в тайм-аут"]);
  const KICK_MINUTES = 5;
  const ARMED_MS = 2000;
  const MAX_MINUTES = 10080; // 7 days, Kick's longest timeout
  const BANS_PATH = /^\/api\/v2\/channels\/[^/]+\/bans\/?$/;

  const BAN_HOSTS = new Set(["kick.com", "dashboard.kick.com"]);

  let armed = null; // { minutes, until }

  function chosenMinutes() {
    const value = Number(document.documentElement.getAttribute(SETTING_ATTR));
    return Number.isInteger(value) && value >= 1 && value <= MAX_MINUTES ? value : null;
  }

  function isHourglass(button) {
    const row = button.closest(ROW_OF_ICONS);
    if (!row) {
      return false;
    }
    // by label where we know it; otherwise by position (delete, timeout, ban)
    return TIMEOUT_LABELS.has(button.getAttribute("aria-label")) || row.querySelectorAll(":scope > button")[1] === button;
  }

  document.addEventListener(
    "click",
    (event) => {
      const button = event.target.closest?.("button");
      const minutes = chosenMinutes();
      armed = button && minutes && !button.disabled && isHourglass(button) ? { minutes, until: Date.now() + ARMED_MS } : null;
    },
    true
  );

  /** The parsed body of a ban or timeout about to be sent, or null for any other request. */
  function banBody(input, init) {
    if (String(init?.method).toUpperCase() !== "POST" || typeof init.body !== "string") {
      return null;
    }
    const url = new URL(typeof input === "string" || input instanceof URL ? input : input.url, location.href);
    // the dashboard sends its bans to kick.com, not to its own host
    if (url.protocol !== "https:" || !BAN_HOSTS.has(url.hostname) || !BANS_PATH.test(url.pathname)) {
      return null;
    }
    try {
      const body = JSON.parse(init.body);
      return typeof body?.banned_username === "string" ? body : null;
    } catch {
      return null;
    }
  }

  /** The new body, or null to leave the request alone. */
  function rewrite(input, init) {
    const body = banBody(input, init);
    if (!body) {
      return null;
    }
    if (body.permanent === true) {
      const reason = document.documentElement.getAttribute(REASON_ATTR);
      // a reason typed by the moderator always wins
      if (!reason || String(body.reason ?? "").trim()) {
        return null;
      }
      body.reason = reason;
    } else {
      let changed = false;
      // only the exact timeout the hourglass icon makes gets the popup's duration
      if (armed && Date.now() <= armed.until && body.permanent === false && Number(body.duration) === KICK_MINUTES) {
        body.duration = armed.minutes;
        armed = null; // one click, one request
        changed = true;
      }
      const reason = document.documentElement.getAttribute(TIMEOUT_REASON_ATTR);
      // a reason typed by the moderator always wins
      if (reason && body.permanent !== true && !String(body.reason ?? "").trim()) {
        body.reason = reason;
        changed = true;
      }
      if (!changed) {
        return null;
      }
    }
    return JSON.stringify(body);
  }

  const originalFetch = window.fetch;
  window.fetch = function kickmodFetch(input, init) {
    let options = init;
    try {
      const body = rewrite(input, init);
      if (body !== null) {
        options = { ...init, body };
      }
    } catch {
      /* any doubt: send Kick's request as it is */
    }
    return originalFetch.call(this, input, options);
  };
})();
