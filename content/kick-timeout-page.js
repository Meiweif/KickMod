/*
 * Runs in the page's own world and changes only the body of Kick's own ban request:
 *  - the hourglass icon always times out for 5 minutes; with another duration set in the popup,
 *    the request that click produces gets that duration;
 *  - a permanent ban sent without a reason gets the popup's default ban reason, and a timeout
 *    (the hourglass's or any other) sent without one gets its default timeout reason;
 *  - while a bulk ban run has a reason of its own (kick-bulk-mod.js), the ban of the one name it
 *    is sending gets that reason instead, over the default; every other ban is left as above.
 * Headers (including the login) pass through untouched and are never read.
 *
 * It also reports what became of every ban and unban Kick's page sends (status code and Kick's
 * "message" only) as a "kickmod:ban-result" event: the bulk ban / unban tool (kick-bulk-mod.js)
 * sends Kick's own /ban and /unban chat commands and counts a user as done only on Kick's answer.
 */
KickModPageRuntime.mount(({ listen, signal }) => {
  // both set by kick-timeout.js
  const SETTING_ATTR = "data-km-quick-timeout";
  const REASON_ATTR = "data-km-ban-reason";
  const TIMEOUT_REASON_ATTR = "data-km-timeout-reason";
  // set by kick-bulk-mod.js only while it sends "/ban <user>": that user's ban gets this reason
  const BULK_REASON_ATTR = "data-km-bulk-reason";
  const BULK_USER_ATTR = "data-km-bulk-user";
  const ROW_OF_ICONS = '[style*="--chatroom-mod-actions-display"]';
  const TIMEOUT_LABELS = new Set(["Timeout the user", "Timeout user", "Дать таймаут пользователю", "Отправить пользователя в тайм-аут"]);
  const KICK_MINUTES = 5;
  const ARMED_MS = 2000;
  const MAX_MINUTES = 10080; // 7 days, Kick's longest timeout
  const BANS_PATH = /^\/api\/v2\/channels\/[^/]+\/bans\/?$/;
  const UNBAN_PATH = /^\/api\/v2\/channels\/([^/]+)\/bans\/([^/?#]+)\/?$/;
  const RESULT_EVENT = "kickmod:ban-result";

  const BAN_HOSTS = new Set(["kick.com", "dashboard.kick.com"]);

  let armed = null; // { minutes, until } for an ordinary hourglass click
  const pendingSteps = new Map();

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

  listen(document,
    "click",
    (event) => {
      const button = event.target.closest?.("button");
      armed = null;
      if (!button || button.disabled || !isHourglass(button)) return;
      // Kick may issue the request after the pointer's own click has fired.
      // Keep that one-shot override separate from ordinary hourglass clicks.
      const step = Number(button.dataset.kmMinutes);
      const target = button.dataset.kmTarget;
      if (target && Number.isInteger(step) && step >= 1 && step <= MAX_MINUTES) {
        const request = { minutes: step, path: location.pathname, until: Date.now() + ARMED_MS };
        clearTimeout(pendingSteps.get(target)?.timer);
        pendingSteps.set(target, request);
        request.timer = setTimeout(() => {
          if (pendingSteps.get(target) === request) pendingSteps.delete(target);
        }, ARMED_MS);
      } else {
        const minutes = chosenMinutes();
        if (minutes) armed = { minutes, until: Date.now() + ARMED_MS };
      }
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
      const root = document.documentElement;
      const bulkReason = root.getAttribute(BULK_REASON_ATTR);
      const bulkUser = root.getAttribute(BULK_USER_ATTR);
      // the bulk run's own reason wins over the default, for the name it is banning right now
      if (bulkReason && bulkUser && body.banned_username.toLowerCase() === bulkUser) {
        if (body.reason === bulkReason) {
          return null;
        }
        body.reason = bulkReason.slice(0, 100);
        return JSON.stringify(body);
      }
      const reason = root.getAttribute(REASON_ATTR);
      // a reason typed by the moderator always wins
      if (!reason || String(body.reason ?? "").trim()) {
        return null;
      }
      body.reason = reason;
    } else {
      let changed = false;
      // only the exact timeout the hourglass icon makes gets the popup's duration
      if (body.permanent === false && Number(body.duration) === KICK_MINUTES) {
        const target = body.banned_username.toLowerCase();
        const step = pendingSteps.get(target);
        if (step && step.path === location.pathname && Date.now() <= step.until) {
          body.duration = step.minutes;
          clearTimeout(step.timer);
          pendingSteps.delete(target);
          changed = true;
        } else if (armed && Date.now() <= armed.until) {
          body.duration = armed.minutes;
          armed = null;
          changed = true;
        }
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

  /** { op, channel, user, permanent } for a ban or unban request, or null for anything else. */
  function banRequest(input, init, body) {
    const method = String(init?.method || input?.method || "GET").toUpperCase();
    const url = new URL(typeof input === "string" || input instanceof URL ? input : input.url, location.href);
    if (url.protocol !== "https:" || !BAN_HOSTS.has(url.hostname)) {
      return null;
    }
    if (method === "POST" && BANS_PATH.test(url.pathname)) {
      const sent = body ?? banBody(input, init);
      const channel = decodeURIComponent(url.pathname.split("/")[4] || "");
      return sent ? { op: "ban", channel, user: sent.banned_username, permanent: sent.permanent === true } : null;
    }
    const match = method === "DELETE" && UNBAN_PATH.exec(url.pathname);
    return match ? { op: "unban", channel: decodeURIComponent(match[1]), user: decodeURIComponent(match[2]), permanent: true } : null;
  }

  function report(request, status, message) {
    if (signal.aborted) return;
    const detail = JSON.stringify({ ...request, status, ok: status >= 200 && status < 300, message: String(message || "").slice(0, 300), at: Date.now() });
    document.dispatchEvent(new CustomEvent(RESULT_EVENT, { detail }));
  }

  const originalFetch = window.fetch;
  function kickmodFetch(input, init) {
    if (signal.aborted) return originalFetch.apply(this, arguments);
    let options = init;
    let request = null;
    try {
      const body = rewrite(input, init);
      if (body !== null) {
        options = { ...init, body };
      }
      request = banRequest(input, options, body !== null ? JSON.parse(body) : undefined);
    } catch {
      /* any doubt: send Kick's request as it is */
    }
    const pending = originalFetch.call(this, input, options);
    if (request) {
      // read on the side from a copy: Kick gets its answer untouched and without waiting
      pending
        .then((response) =>
          response
            .clone()
            .json()
            .catch(() => null)
            .then((json) => report(request, response.status, json?.message || json?.error || ""))
        )
        .catch(() => report(request, 0, "network error"));
    }
    return pending;
  }
  window.fetch = kickmodFetch;

  return () => {
    pendingSteps.forEach((step) => clearTimeout(step.timer));
    pendingSteps.clear();
    if (window.fetch === kickmodFetch) window.fetch = originalFetch;
  };
});
