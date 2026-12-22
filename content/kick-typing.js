/*
 * "name is typing..." for moderators and the channel owner. While one of them writes, their name
 * and the channel (never the text) go to the badge server; the others see it in their empty chat
 * box, where "Send a message" stands. Channel and username come from kick-user-badge.js.
 * With the switch off nothing is sent and nothing is asked for or shown.
 */
KickModRuntime.mount((life) => {
  const { setInterval, clearInterval } = life;
  const SETTING_KEY = "kickmod:typingIndicator"; // the switch: show others, and tell them about you
  const LANG_KEY = "kickmod:lang";
  const INPUT = '[data-testid="chat-input"]';
  // Kick renders these only for people who can moderate the chat
  const MOD_ACTIONS = '#chatroom-messages [style*="--chatroom-mod-actions-display"]';
  const OURS = "data-km-typing";
  const TICK_MS = 500;
  const RESEND_MS = 3000; // under the server's 4 s expiry
  const IDLE_MS = 3500;
  const POLL_MS = 4000; // the server allows 45 requests a minute
  const MAX_NAMES = 3;

  let show = false;
  let lang = "en";
  let others = [];
  let lastText = "";
  let changedAt = 0;
  let sentAt = 0;
  let typingIn = null; // the channel we last reported typing in
  let polledAt = 0;
  let watched = null; // the input box being observed
  const moderated = new Set();

  const alive = () => life.active && Boolean(globalThis.chrome?.runtime?.id);
  const slug = (name) => String(name || "").toLowerCase().replace(/_/g, "-");
  const textOf = (input) => input.textContent.replace(/​/g, "").trim();

  function isModerator(channel) {
    const onDashboard = location.hostname === "dashboard.kick.com";
    if (onDashboard || slug(KickModChat.name()) === channel || document.querySelector(MOD_ACTIONS)) {
      moderated.add(channel);
    }
    return moderated.has(channel);
  }

  const send = (message) => chrome.runtime.sendMessage(message).catch(() => null);

  /** The only place your own typing leaves the browser. */
  function report(channel, typing) {
    if (!show) {
      typingIn = null; // not even a "stopped": the server forgets an old one by itself
      return;
    }
    const username = KickModChat.name();
    if (username && !KickModPrivacy.matchesUser(username)) {
      send({ type: "KICKMOD_TYPING_SEND", channel, username, typing });
    }
    typingIn = typing ? channel : null;
    sentAt = Date.now();
  }

  function watchOwn(input, channel) {
    const text = input ? textOf(input) : "";
    const now = Date.now();
    if (text && text !== lastText && input.contains(document.activeElement)) {
      changedAt = now;
      if (channel && isModerator(channel) && (typingIn !== channel || now - sentAt >= RESEND_MS)) {
        report(channel, true);
      }
    }
    lastText = text;
    // sent, cleared, left or paused: say so at once rather than waiting for the server's timeout
    if (typingIn && (!text || typingIn !== channel || now - changedAt >= IDLE_MS)) {
      report(typingIn, false);
    }
  }

  function line() {
    const names = others.slice(0, MAX_NAMES).join(", ");
    return KickModText.get(lang, others.length > 1 ? "typingMany" : "typingOne", { names });
  }

  /** Our line stands in for Kick's placeholder, which exists only while the box is empty. */
  function render() {
    const input = document.querySelector(INPUT);
    const box = input?.parentElement;
    if (!box) {
      return;
    }
    const placeholder = [...box.children].find((child) => child !== input && !child.hasAttribute(OURS));
    let ours = box.querySelector(`:scope > [${OURS}]`);
    if (!show || !others.length || !placeholder || textOf(input)) {
      ours?.remove();
      placeholder?.style.removeProperty("visibility");
      return;
    }
    if (!ours) {
      ours = document.createElement("div");
      ours.setAttribute(OURS, "");
      ours.setAttribute("aria-live", "polite");
      box.appendChild(ours);
    }
    if (ours.className !== placeholder.className) {
      ours.className = placeholder.className; // Kick's own place, colour and weight
    }
    ours.style.fontSize = placeholder.style.fontSize;
    const text = line();
    if (ours.textContent !== text) {
      ours.textContent = text;
      ours.dir = "auto";
    }
    placeholder.style.visibility = "hidden";
  }

  const observer = new MutationObserver((records) => {
    // ignore our own line changing
    if (records.some((record) => !record.target.parentElement?.closest(`[${OURS}]`) && !record.target.hasAttribute?.(OURS))) {
      render();
    }
  });

  async function poll(channel) {
    polledAt = Date.now();
    const result = await send({ type: "KICKMOD_TYPING_LIST", channel });
    if (!life.active || KickModChat.channel() !== channel || result?.failed) {
      return;
    }
    const own = KickModChat.name().toLowerCase();
    others = (result?.users || []).filter((name) => typeof name === "string" && name.toLowerCase() !== own);
    render();
  }

  function tick() {
    if (!alive()) {
      clearInterval(timer);
      observer.disconnect();
      others = [];
      render();
      return;
    }
    const channel = KickModChat.channel();
    if (!channel) {
      // Home, Browse, ...: no chat of ours; let go of the input box and clear anything shown
      if (watched || others.length || typingIn) {
        observer.disconnect();
        watched = null;
        typingIn = null;
        others = [];
        render();
      }
      return;
    }
    const input = document.querySelector(INPUT);
    const box = input?.parentElement || null;
    if (box !== watched) {
      observer.disconnect();
      watched = box;
      if (box) {
        observer.observe(box, { childList: true, subtree: true, characterData: true });
      }
    }
    watchOwn(input, channel);
    if (show && channel && input && document.visibilityState === "visible" && isModerator(channel)) {
      if (Date.now() - polledAt >= POLL_MS) {
        poll(channel);
      }
    } else if (others.length) {
      others = [];
      render();
    }
  }

  const timer = setInterval(tick, TICK_MS);

  chrome.storage.local
    .get([SETTING_KEY, LANG_KEY])
    .then((data) => {
      if (!life.active) return;
      show = data[SETTING_KEY] === true;
      lang = KickModText.language(data[LANG_KEY]);
    })
    .catch(() => {});
  life.changes((changes, area) => {
    if (area !== "local") {
      return;
    }
    if (changes[SETTING_KEY]) {
      show = changes[SETTING_KEY].newValue === true;
      render();
    }
    if (changes[LANG_KEY]) {
      lang = KickModText.language(changes[LANG_KEY].newValue);
      render();
    }
  });

  return () => {
    observer.disconnect();
    show = false;
    others = [];
    render();
  };
});
