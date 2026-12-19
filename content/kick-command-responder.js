/*
 * Command Auto-Responder: for a channel's owner and its moderators only. When a viewer's chat
 * message starts with one of the commands saved in the settings (!discord, !tg, !rules…, any
 * case, the whole first word), the saved reply goes into the chat as a Kick reply to that message
 * ("Replying to viewer"), the same as double-clicking the message and typing it would.
 *
 * Who it answers:
 *  - only while KickModChatTools.hasRole() (kick-quick-macros.js) sees that you run the channel
 *    on screen; checked when the command arrives and again just before the reply goes out
 *  - never you yourself (no loops), never a message that was already in the chat when the page
 *    loaded or the feature was switched on, never old rows Kick mounts again while you scroll
 *  - one viewer gets the same command answered at most once per cooldown (5 s at the very least)
 *
 * How it answers: exactly as typing would, through Kick's own chat box (KickModChatTools.send).
 *  - Kick's own reply: the viewer's message gets the double-click Kick reads as "reply" (Kick's
 *    MessageContent onDoubleClick, the same store action as the Reply button in its hover actions),
 *    so Kick's "Replying to <viewer>" bar opens over the box; then only the saved text goes in, and
 *    Kick sends it with the reply attached and closes the bar itself. A bar of ours still open after
 *    that (a send Kick did not take) is closed with its own close button.
 *  - when that message is no longer in the page (a fast chat: Kick's list keeps only the rows near
 *    the bottom), or Kick's bar does not open for it, the reply goes out as "@viewer text" instead
 * Text you are typing is never touched: while the box holds a draft, or Kick's reply bar is open
 * for a reply of your own, the answer waits in a short queue, and is dropped once it is stale.
 * Replies go out at least 2 s apart, so a busy chat never runs into Kick's rate limits. Nothing is
 * fetched and no request is made by KickMod itself.
 */
(() => {
  try {
    if (localStorage.getItem("kickmod:off") === "1") {
      return; // KickMod is switched off in the popup (see kick-runtime-gate.js)
    }
  } catch {
    /* no page storage (sandboxed frame): run as usual */
  }
  if (window.top !== window || globalThis.__kickmodCmdResponder) {
    return;
  }
  globalThis.__kickmodCmdResponder = true;

  const Features = globalThis.KickModFeatures;
  const ON_KEY = "kickmod:cmdResponder";
  const RULES_KEY = Features?.CMD_RULES_KEY || "kickmod:cmdRules";
  const COOLDOWN_KEY = Features?.CMD_COOLDOWN_KEY || "kickmod:cmdCooldown";
  const MIN_COOLDOWN_S = 5;
  const LIST = "#chatroom-messages";
  // the sender names kick-chat-highlights.js reads; system notices have bare buttons
  const NAME_BUTTON = "button.font-bold[data-prevent-expand], button.font-bold[title]";
  const SYSTEM_NOTICE = ".bg-surface-bg-highest";
  const ROW = "[data-index]";
  const FRESH_ROWS = 12; // a new message is drawn at the bottom: only a row among the newest can be one
  const SCROLL_QUIET_MS = 900; // rows mounted this soon after you scroll the chat are history
  const SEND_GAP_MS = 2000; // between two replies, whatever else happens
  const RETRY_MS = 1500; // the box holds a draft (or a send failed): look again this much later
  const STALE_MS = 30000; // a reply that could not go out by then is dropped
  const QUEUE_MAX = 5; // replies waiting at once; more in a flood are dropped
  const MESSAGE_MAX = 500; // Kick's limit for one chat message
  const WATCH_MS = 1000;
  const REPLY_OPEN_MS = 800; // Kick's reply bar shows up at once; not there by then, it never will
  const REPLY_CLOSE_MS = 1200; // after a send Kick closes its bar (an exit animation of ~0.3 s)
  const BANNER_DEPTH = 4; // the bar sits next to the box's frame: a few levels up from the editor
  const GAP = "  ";
  const MARK = "​"; // Kick refuses a message equal to the one before: an invisible change

  let enabled = false;
  let rules = new Map(); // trigger (lower case) -> reply
  let cooldownMs = 15000;
  let list = null;
  let observer = null;
  let known = new WeakSet(); // message rows already looked at
  let primed = false; // the rows on screen when watching starts are history
  let scrolledAt = 0;
  let channel = null; // the channel being watched
  const lastReply = new Map(); // "viewer\ntrigger" -> when it was answered
  const queue = []; // [{ user, trigger, response, button, line, at, channel }]
  let sending = false;
  let lastSentAt = 0;
  let lastLine = "";
  let pumpTimer = 0;

  const alive = () => Boolean(globalThis.chrome?.runtime?.id);
  const tools = () => globalThis.KickModChatTools || null;
  const ownName = () => String(globalThis.KickModChat?.name?.() || "").trim().toLowerCase();
  // never under 5 s, whatever the storage holds: Math.max(5, Number(value) || 5)
  const cleanCooldown = (value) =>
    Math.max(MIN_COOLDOWN_S, Features?.cleanCmdCooldown ? Features.cleanCmdCooldown(value) : value == null ? 15 : Number(value) || MIN_COOLDOWN_S);

  function setRules(value) {
    const clean = Features?.cleanCmdRules ? Features.cleanCmdRules(value, false) : [];
    rules = new Map();
    clean.forEach((rule) => {
      if (!rules.has(rule.trigger)) {
        rules.set(rule.trigger, rule.response.trim());
      }
    });
  }

  /** Only you as the channel's owner or one of its moderators, with the feature on and rules saved. */
  function allowed() {
    const chat = tools();
    return alive() && enabled && rules.size > 0 && Boolean(chat?.hasRole());
  }

  // ---------- reading the chat ----------

  /** The message text: everything after the sender's name on its line. */
  function messageText(button, line) {
    const range = document.createRange();
    range.setStartAfter(button);
    range.setEnd(line, line.childNodes.length);
    return range.toString().replace(/^\s*:\s*/, "").trim();
  }

  /** The command at the start of a message, when it is one of ours. */
  function commandOf(text) {
    const first = String(text || "").trim().split(/\s+/)[0]?.toLowerCase() || "";
    return first && rules.has(first) ? first : null;
  }

  function scan() {
    if (!list) {
      return;
    }
    const own = ownName();
    const buttons = [...list.querySelectorAll(NAME_BUTTON)].filter((button) => !button.closest(SYSTEM_NOTICE));
    const scrolling = Date.now() - scrolledAt < SCROLL_QUIET_MS;
    const ready = primed && !scrolling && allowed();
    buttons.forEach((button, index) => {
      const line = button.closest(".break-words, .wrap-break-word");
      if (!line) {
        return;
      }
      const message = button.closest(ROW) || line;
      if (known.has(message)) {
        return;
      }
      known.add(message);
      if (!ready || index < buttons.length - FRESH_ROWS) {
        return; // history: on screen before, or brought back by scrolling
      }
      const sender = button.textContent.trim().replace(/^@/, "");
      if (!sender || (own && sender.toLowerCase() === own)) {
        return; // never answer yourself
      }
      const trigger = commandOf(messageText(button, line));
      if (trigger) {
        answer(sender, trigger, button, line);
      }
    });
    primed = true;
  }

  // ---------- answering ----------

  function answer(sender, trigger, button, line) {
    const key = `${sender.toLowerCase()}\n${trigger}`;
    const now = Date.now();
    if (now - (lastReply.get(key) || 0) < cooldownMs) {
      return; // this viewer had this answer moments ago
    }
    if (queue.length >= QUEUE_MAX) {
      return; // a flood: Kick would rate-limit us anyway
    }
    lastReply.set(key, now);
    if (lastReply.size > 2000) {
      // forget the oldest half: a long stream with many viewers stays small
      [...lastReply.keys()].slice(0, 1000).forEach((old) => lastReply.delete(old));
    }
    queue.push({ user: sender, trigger, response: rules.get(trigger), button, line, at: now, channel: tools()?.currentChannel() || null });
    pumpSoon(0);
  }

  // ---------- Kick's own reply ----------

  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const nameOf = (button) => (button.getAttribute("title") || button.textContent || "").trim().replace(/^@/, "").toLowerCase();

  /**
   * Kick's "Replying to <viewer>" bar over the chat box, or null. It is drawn just before the box's
   * frame (#chat-input-wrapper) and holds a copy of the message being answered, sender's name and all.
   * Looked for only near the editor, never up to the chat list: names there are messages, not a bar.
   */
  function replyBanner(editor) {
    let branch = editor;
    for (let node = editor?.parentElement, depth = 0; node && depth < BANNER_DEPTH; node = node.parentElement, depth += 1) {
      if (node.querySelector(LIST)) {
        break;
      }
      for (const child of node.children) {
        if (child === branch) {
          break; // the bar comes before the box, never after it
        }
        if (child.querySelector(NAME_BUTTON)) {
          return child;
        }
      }
      branch = node;
    }
    return null;
  }

  /** Who the bar replies to: the sender in its copy of the message (in a reply card, the last name). */
  function bannerUser(banner) {
    const names = banner ? [...banner.querySelectorAll(NAME_BUTTON)] : [];
    return names.length ? nameOf(names[names.length - 1]) : "";
  }

  /** The bar's own close button (Kick's "Close", the last button that is not a name). */
  function closeBanner(banner) {
    const close = [...banner.querySelectorAll("button")].filter((button) => !button.matches(NAME_BUTTON)).pop();
    close?.click();
  }

  /** The message's text, the element Kick listens to for the double-click; null once the row is gone. */
  function contentOf(item) {
    const { button, line } = item;
    if (!button.isConnected || !line.isConnected || !line.contains(button) || button.closest(SYSTEM_NOTICE)) {
      return null; // scrolled away: Kick's list unmounts all but the newest rows
    }
    // the row may since show another message: it must still be this viewer's command
    if (nameOf(button) !== item.user.toLowerCase() || commandOf(messageText(button, line)) !== item.trigger) {
      return null;
    }
    const after = (element) => Boolean(button.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING);
    return (
      [...line.children].find((child) => child.matches("span.font-normal") && after(child)) ||
      [...line.children].find((child) => child.tagName === "SPAN" && child.getAttribute("aria-hidden") !== "true" && after(child) && !child.contains(button)) ||
      null
    );
  }

  /** Open Kick's reply to the item's message. The bar, once it is open for that viewer; else null. */
  async function openReply(item) {
    const content = contentOf(item);
    if (!content) {
      return null;
    }
    content.dispatchEvent(new MouseEvent("dblclick", { bubbles: true, cancelable: true, view: window, detail: 2 }));
    const user = item.user.toLowerCase();
    const until = Date.now() + REPLY_OPEN_MS;
    while (Date.now() < until) {
      const banner = replyBanner(tools()?.editor?.());
      if (banner) {
        if (bannerUser(banner) === user) {
          return banner;
        }
        closeBanner(banner); // open for someone else: not ours to send under
        return null;
      }
      await wait(30);
    }
    return null;
  }

  /** After a send: Kick closes its bar itself. One of ours still open (Kick did not take the line) is closed. */
  async function settleReply(user) {
    const until = Date.now() + REPLY_CLOSE_MS;
    let banner = replyBanner(tools()?.editor?.());
    while (banner && Date.now() < until) {
      await wait(50);
      banner = replyBanner(tools()?.editor?.());
    }
    if (banner && bannerUser(banner) === user.toLowerCase()) {
      closeBanner(banner);
    }
  }

  function pumpSoon(ms) {
    clearTimeout(pumpTimer);
    pumpTimer = setTimeout(pump, Math.max(0, ms));
  }

  /** The line Kick gets: changed invisibly when it equals the one sent just before. */
  function lineFor(text) {
    if (text !== lastLine.replace(/\s+​+$/, "")) {
      return text;
    }
    const tail = `${GAP}${MARK.repeat(((lastLine.match(/​/g) || []).length % 20) + 1)}`;
    return text.slice(0, MESSAGE_MAX - tail.length) + tail;
  }

  async function pump() {
    if (sending) {
      return;
    }
    // stale replies, and replies meant for another channel, never go out
    const now = Date.now();
    const here = tools()?.currentChannel() || null;
    while (queue.length && (now - queue[0].at > STALE_MS || queue[0].channel !== here)) {
      queue.shift();
    }
    if (!queue.length) {
      return;
    }
    if (!allowed()) {
      queue.length = 0; // switched off, or not your channel to run any more
      return;
    }
    const gap = lastSentAt + SEND_GAP_MS - now;
    if (gap > 0) {
      pumpSoon(gap);
      return;
    }
    const chat = tools();
    const draft = chat.draft();
    if (draft === null || draft || replyBanner(chat.editor?.())) {
      // no box right now, you are typing, or you are replying to someone: wait, never overwrite
      pumpSoon(RETRY_MS);
      return;
    }
    sending = true;
    const item = queue[0];
    const focus = document.activeElement && document.activeElement !== document.body ? document.activeElement : null;
    let banner = null;
    try {
      banner = await openReply(item);
      // Kick attaches the reply itself; without it, the viewer is named so the answer still reaches them
      const text = (banner ? item.response : `@${item.user} ${item.response}`).slice(0, MESSAGE_MAX).trim();
      const line = lineFor(text);
      const result = await chat.send(line, { focus });
      if (result === "sent") {
        queue.shift();
        lastLine = line;
        lastSentAt = Date.now();
      } else if (result === "failed") {
        queue.shift(); // Kick did not take it: no second try, no repeats in chat
        lastSentAt = Date.now();
      }
      // "draft" / "nochat": it stays queued until the box is free or the reply is stale
    } catch {
      queue.shift();
    } finally {
      if (banner) {
        await settleReply(item.user).catch(() => {}); // the bar never stays for your next message
      }
      sending = false;
    }
    if (queue.length) {
      pumpSoon(Math.max(SEND_GAP_MS, RETRY_MS));
    }
  }

  // ---------- watching ----------

  const onUserScroll = () => {
    scrolledAt = Date.now();
  };

  function unwatch() {
    observer?.disconnect();
    observer = null;
    ["wheel", "touchmove", "keydown", "pointerdown"].forEach((type) => list?.removeEventListener(type, onUserScroll, true));
    list = null;
    primed = false;
    known = new WeakSet();
  }

  /** Watch only the chat list, and only while there is something to answer; follow Kick swapping it. */
  function watch() {
    if (!alive()) {
      unwatch();
      clearInterval(watchTimer);
      return;
    }
    const here = tools()?.currentChannel() || null;
    const next = enabled && rules.size ? document.querySelector(LIST) : null;
    if (next === list && here === channel) {
      return;
    }
    unwatch();
    channel = here;
    queue.length = 0;
    if (!next) {
      return;
    }
    list = next;
    ["wheel", "touchmove", "keydown", "pointerdown"].forEach((type) => list.addEventListener(type, onUserScroll, { capture: true, passive: true }));
    observer = new MutationObserver(scan);
    observer.observe(list, { childList: true, subtree: true });
    scan(); // everything already there is history
  }

  function apply(data) {
    const was = enabled && rules.size > 0;
    if (ON_KEY in data) {
      enabled = data[ON_KEY] === true;
    }
    if (RULES_KEY in data) {
      setRules(data[RULES_KEY]);
    }
    if (COOLDOWN_KEY in data) {
      cooldownMs = cleanCooldown(data[COOLDOWN_KEY]) * 1000;
    }
    if (was !== (enabled && rules.size > 0)) {
      unwatch(); // switched on: what is in the chat now is history
      queue.length = 0;
    }
    watch();
  }

  const watchTimer = setInterval(watch, WATCH_MS);

  chrome.storage.local
    .get([ON_KEY, RULES_KEY, COOLDOWN_KEY])
    .then((data) => apply({ [ON_KEY]: data[ON_KEY], [RULES_KEY]: data[RULES_KEY], [COOLDOWN_KEY]: data[COOLDOWN_KEY] }))
    .catch(() => {});

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local" || !alive()) {
      return;
    }
    const update = {};
    [ON_KEY, RULES_KEY, COOLDOWN_KEY].forEach((key) => {
      if (changes[key]) {
        update[key] = changes[key].newValue;
      }
    });
    if (Object.keys(update).length) {
      apply(update);
    }
  });

  // for KickMod's own tests: the matching, nothing else
  globalThis.__kickmodCmdMatch = (text) => commandOf(text);
})();
