/* global KickModNetRules */

/**
 * Kick's realtime servers answer 403 unless the request says it comes from kick.com.
 * These rules rewrite Origin and Referer for the extension's OWN requests only
 * (initiatorDomains), so ordinary browsing and other sites are never touched.
 */
const KickModNetRules = (() => {
  const REALTIME_SOCKET_RULE_ID = 1;
  const REALTIME_API_RULE_ID = 2;
  const NO_COOKIES_RULE_ID = 3;

  function buildRules() {
    const action = {
      type: "modifyHeaders",
      requestHeaders: [
        { header: "origin", operation: "set", value: "https://kick.com" },
        { header: "referer", operation: "set", value: "https://kick.com/" }
      ]
    };
    // the host of the extension's own address: the extension id in Chrome, Edge and Opera, but a
    // per-install random UUID in Firefox (moz-extension://<uuid>/), where runtime.id is not that host
    const initiatorDomains = [new URL(chrome.runtime.getURL("")).hostname];

    return [
      {
        // public data only: never send the user's Kick cookies with the extension's requests
        id: NO_COOKIES_RULE_ID,
        priority: 1,
        action: { type: "modifyHeaders", requestHeaders: [{ header: "cookie", operation: "remove" }] },
        condition: {
          requestDomains: ["kick.com"],
          initiatorDomains,
          resourceTypes: ["xmlhttprequest", "websocket", "image", "media", "sub_frame", "other"]
        }
      },
      {
        id: REALTIME_SOCKET_RULE_ID,
        priority: 1,
        action,
        condition: {
          requestDomains: ["platform.kick.com"],
          initiatorDomains,
          resourceTypes: ["websocket", "xmlhttprequest"]
        }
      },
      {
        // realtime server lookup and connection token
        id: REALTIME_API_RULE_ID,
        priority: 1,
        action,
        condition: {
          urlFilter: "||web.kick.com/api/v1/realtime/",
          initiatorDomains,
          resourceTypes: ["xmlhttprequest"]
        }
      }
    ];
  }

  async function install() {
    const rules = buildRules();
    try {
      await chrome.declarativeNetRequest.updateSessionRules({
        removeRuleIds: rules.map((rule) => rule.id),
        addRules: rules
      });
      return true;
    } catch (error) {
      console.warn(`[KickMod] could not install header rules: ${error?.message || error}`);
      return false;
    }
  }

  let ready = null;

  return {
    /** Await before opening a connection; a failed install is retried next time. */
    ensure() {
      if (!ready) {
        ready = install().then((ok) => {
          if (!ok) {
            ready = null;
          }
          return ok;
        });
      }
      return ready;
    }
  };
})();
