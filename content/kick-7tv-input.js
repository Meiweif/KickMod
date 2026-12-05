/*
 * Hands the 7TV emotes kick-emotes.js has loaded to kick-7tv-input-page.js, which shows them as
 * pictures inside Kick's "Send a message" box. The page's world cannot see this world's objects,
 * so they go over as JSON in a "kickmod:7tv-input" event: [name, id, width / height, from the
 * channel's own set (1) or the global one (0)] for each.
 * An empty list (7TV Emotes switched off, or no channel chat) turns the pictures back into text.
 * Only names and ids cross over; nothing is fetched or stored here.
 */
(() => {
  const ON_KEY = "kickmod:sevenTv";

  let on = true;
  let sent = null; // what the page last got, so an unchanged list is not sent again

  function current() {
    const sets = on ? globalThis.KickModEmotes?.sets?.() : null;
    if (!sets) {
      return [];
    }
    const byName = new Map();
    // the channel's own emotes win over global ones with the same name, as in chat
    const add = (channel) => (emote) => {
      if (!emote.z && emote.n && emote.i) {
        byName.set(emote.n, [emote.n, emote.i, emote.h ? Math.round((emote.w / emote.h) * 100) / 100 : 1, channel]);
      }
    };
    sets.global.forEach(add(0));
    sets.channel.forEach(add(1));
    return [...byName.values()];
  }

  function send(force) {
    const list = JSON.stringify(current());
    if (!force && list === sent) {
      return;
    }
    sent = list;
    document.dispatchEvent(new CustomEvent("kickmod:7tv-input", { detail: list }));
  }

  document.addEventListener("kickmod:7tv-input-ask", () => send(true));
  globalThis.KickModEmotes?.onChange(() => send(false));

  chrome.storage.local
    .get(ON_KEY)
    .then((data) => {
      on = data[ON_KEY] !== false;
      send(true);
    })
    .catch(() => {});
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes[ON_KEY]) {
      on = changes[ON_KEY].newValue !== false;
      send(false);
    }
  });
})();
