/*
 * Lets the statistics page read this tab's chat. kick-modlog-page.js (in the page's world) notes
 * which chats this tab's sockets carry and passes on the events of the ones that are wanted;
 * this script answers the statistics page's question "do you have this chat?", which also asks for
 * that chat's events for a few seconds, and forwards them. Nothing is sent unless asked.
 */
(() => {
  try {
    if (localStorage.getItem("kickmod:off") === "1") {
      return; // KickMod is switched off in the popup (see kick-runtime-gate.js)
    }
  } catch {
    /* no page storage (sandboxed frame): run as usual */
  }
  const WANTED = "data-km-relay";
  const ROOMS = "data-km-socket-rooms";
  const WANT_MS = 12000; // a request lasts this long; the statistics page repeats it every few seconds
  const FRESH_MS = 60000; // a socket that has been silent longer is taken for gone (Kick pings every 25 s)

  const wanted = new Map(); // chat id -> until when
  const root = document.documentElement;

  const alive = () => Boolean(globalThis.chrome?.runtime?.id);

  function publish() {
    const now = Date.now();
    wanted.forEach((until, id) => {
      if (until < now) {
        wanted.delete(id);
      }
    });
    const value = [...wanted.keys()].join(",");
    if (value) {
      root.setAttribute(WANTED, value);
    } else {
      root.removeAttribute(WANTED);
    }
  }

  function carries(id) {
    try {
      const spoke = JSON.parse(root.getAttribute(ROOMS) || "{}")[id];
      return Boolean(spoke) && Date.now() - spoke < FRESH_MS;
    } catch {
      return false;
    }
  }

  chrome.runtime.onMessage.addListener((message, _sender, reply) => {
    if (message?.type !== "KICKMOD_RELAY_WANT" || !/^\d+$/.test(String(message.chatroom))) {
      return false;
    }
    const id = String(message.chatroom);
    const has = carries(id);
    if (has) {
      wanted.set(id, Date.now() + WANT_MS);
      publish();
    }
    reply({ has });
    return false;
  });

  document.addEventListener("kickmod:relay", (event) => {
    if (!alive()) {
      return;
    }
    try {
      chrome.runtime.sendMessage({ type: "KICKMOD_RELAY_EVENT", ...JSON.parse(event.detail) }).catch(() => {});
    } catch {
      /* the extension was reloaded */
    }
  });

  // let a finished request lapse; stops for good once the extension is reloaded or updated
  const lapseTimer = setInterval(() => (alive() ? publish() : clearInterval(lapseTimer)), 3000);
})();
