/*
 * Highlights chat messages that contain one of your keywords or come from one of your highlighted
 * users, outlined the way "Highlight Messages by Role" outlines them (kick-chat-highlights.css),
 * and can play a short tone (lib/sounds.js) when such a message arrives. Reads only the chat as
 * Kick has drawn it; nothing is sent anywhere.
 *
 * Keywords match whole words, any case; a "*" stands for any letters ("mod*" also finds
 * "moderator"). Your own messages are never highlighted.
 *
 * The outline and the tone are separate switches: either can be on without the other. The tone
 * plays for every matching message that arrives, also the same words sent again and again. Kick
 * keys each chat row (the element with data-index) by its message id, so a row element seen once
 * is that message: redrawing it, or Kick rewriting its text, never plays the tone twice. Rows
 * mounted while you scroll the chat are old messages coming back into view, not new ones.
 */
KickModRuntime.mount((life) => {
  const { setTimeout, setInterval, clearInterval } = life;
  const KEYS = {
    on: "kickmod:chatHighlights",
    keywords: "kickmod:hlKeywords",
    users: "kickmod:hlUsers",
    color: "kickmod:hlColor",
    colorOn: "kickmod:hlColorOn",
    sound: "kickmod:hlSound",
    tone: "kickmod:hlTone",
    volume: "kickmod:hlVolume"
  };
  const DEFAULTS = { on: true, keywords: "", users: "", color: "#00d17a", colorOn: true, sound: false, tone: "chime", volume: 60 };
  const LIST = "#chatroom-messages";
  // the same sender names kick-user-badge.js decorates; system notices have bare buttons
  const NAME_BUTTON = `${LIST} button.font-bold[data-prevent-expand], ${LIST} button.font-bold[title]`;
  const SYSTEM_NOTICE = ".bg-surface-bg-highest";
  const ROW = "[data-index]";
  const MARK = "data-km-kw";
  const FRESH_ROWS = 12; // a new message is drawn at the bottom: only a row among the newest can be one
  const SCROLL_QUIET_MS = 900; // rows mounted this soon after you scroll the chat are history
  const TONE_GAP_MS = 180; // tones for messages arriving together play one after another, not on top
  const TONE_QUEUE_MS = 1500; // in a flood, tones further behind than this are dropped
  const WORD = "\\p{L}\\p{N}_";

  let settings = { ...DEFAULTS };
  let keywordTest = null; // RegExp, or null with no keywords
  let users = new Set();
  let observer = null;
  let list = null;
  let listTimer = null;
  let primed = false; // the rows on screen when watching starts are history: no tone for them
  let known = new WeakSet(); // message rows already looked at
  let scrolledAt = 0;
  let toneAt = 0; // when the last queued tone plays

  const alive = () => life.active && Boolean(globalThis.chrome?.runtime?.id);
  const split = (text) =>
    String(text || "")
      .split(",")
      .map((part) => part.trim().toLowerCase())
      .filter(Boolean);

  function compile() {
    const words = split(settings.keywords).slice(0, 100);
    if (!words.length) {
      keywordTest = null;
    } else {
      const parts = words.map((word) =>
        word
          .split("*")
          .map((piece) => piece.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+"))
          .join(`[${WORD}]*`)
      );
      keywordTest = new RegExp(`(^|[^${WORD}])(?:${parts.join("|")})(?=$|[^${WORD}])`, "iu");
    }
    users = new Set(split(settings.users).map((name) => name.replace(/^@/, "")));
  }

  const active = () => settings.on && (keywordTest || users.size);

  /** The message text: everything after the sender's name on its line. */
  function messageText(button, line) {
    const range = document.createRange();
    range.setStartAfter(button);
    range.setEnd(line, line.childNodes.length);
    return range.toString().replace(/^\s*:\s*/, "").trim();
  }

  /** The element that gets the outline: a reply's whole card, otherwise the message line. */
  function rowOf(button) {
    const line = button.closest(".break-words, .wrap-break-word");
    const card = line?.parentElement;
    const reply = Boolean(card?.classList.contains("flex-col") && card.querySelector(":scope > button") && card.closest(LIST));
    return line ? { line, row: reply ? card : line } : null;
  }

  function clearAll() {
    document.querySelectorAll(`[${MARK}]`).forEach((row) => {
      row.removeAttribute(MARK);
      row.style.removeProperty("--km-kw");
    });
  }

  /** One tone per matching message; several at once play in a short row. */
  function alert(count) {
    if (!settings.sound) {
      return;
    }
    for (let i = 0; i < count; i += 1) {
      const now = Date.now();
      const at = Math.max(now, toneAt + TONE_GAP_MS);
      if (at - now > TONE_QUEUE_MS) {
        return; // a flood: the queue is full enough
      }
      toneAt = at;
      setTimeout(() => KickModSounds.play(settings.tone, settings.volume / 100), at - now);
    }
  }

  function scan() {
    if (!active() || (!KickModRoutes.ownerDashboard() && !KickModRoutes.channel())) {
      clearAll();
      return;
    }
    const own = (globalThis.KickModChat?.name?.() || "").toLowerCase();
    const buttons = [...document.querySelectorAll(NAME_BUTTON)].filter((button) => !button.closest(SYSTEM_NOTICE));
    const marked = new Set();
    const scrolling = Date.now() - scrolledAt < SCROLL_QUIET_MS;
    let fresh = 0;
    buttons.forEach((button, index) => {
      const found = rowOf(button);
      if (!found) {
        return;
      }
      // the message itself: Kick's keyed row, or the line where there is none
      const message = button.closest(ROW) || found.row;
      const isNew = !known.has(message);
      known.add(message);
      const sender = button.textContent.trim().toLowerCase();
      if (own && sender === own) {
        return; // your own messages are never highlighted
      }
      const hit = users.has(sender) || Boolean(keywordTest?.test(messageText(button, found.line)));
      if (!hit) {
        return;
      }
      if (isNew && primed && !scrolling && index >= buttons.length - FRESH_ROWS) {
        fresh += 1;
      }
      if (!settings.colorOn) {
        return; // sound only
      }
      marked.add(found.row);
      if (found.row.getAttribute(MARK) !== "1" || found.row.style.getPropertyValue("--km-kw") !== settings.color) {
        found.row.setAttribute(MARK, "1");
        found.row.style.setProperty("--km-kw", settings.color);
      }
    });
    document.querySelectorAll(`[${MARK}]`).forEach((row) => {
      if (!marked.has(row)) {
        row.removeAttribute(MARK);
        row.style.removeProperty("--km-kw");
      }
    });
    primed = true;
    if (fresh) {
      alert(fresh);
    }
  }

  // scrolling by hand mounts old rows again: they are not new messages. Kick's own scroll to the
  // newest message comes after its rows are added, and by no wheel, touch or key.
  const onUserScroll = () => {
    scrolledAt = Date.now();
  };

  /** Watch only the chat list; follow it when Kick swaps it out (another channel, a popout). */
  function watch() {
    if (!alive()) {
      stop();
      return;
    }
    const next = active() ? document.querySelector(LIST) : null;
    if (next === list) {
      return;
    }
    observer?.disconnect();
    ["wheel", "touchmove", "keydown", "pointerdown"].forEach((type) => list?.removeEventListener(type, onUserScroll, true));
    list = next;
    primed = false;
    known = new WeakSet();
    if (!list) {
      observer = null;
      clearAll();
      return;
    }
    ["wheel", "touchmove", "keydown", "pointerdown"].forEach((type) => list.addEventListener(type, onUserScroll, { capture: true, passive: true }));
    // in the callback itself, so a highlighted message never shows without its outline first
    observer = new MutationObserver(scan);
    observer.observe(list, { childList: true, subtree: true, characterData: true });
    scan();
  }

  function stop() {
    observer?.disconnect();
    observer = null;
    ["wheel", "touchmove", "keydown", "pointerdown"].forEach((type) => list?.removeEventListener(type, onUserScroll, true));
    list = null;
    clearInterval(listTimer);
  }

  async function load() {
    const data = await chrome.storage.local.get(Object.values(KEYS));
    const pick = (name, valid) => (valid(data[KEYS[name]]) ? data[KEYS[name]] : DEFAULTS[name]);
    settings = {
      on: pick("on", (v) => typeof v === "boolean"),
      keywords: pick("keywords", (v) => typeof v === "string"),
      users: pick("users", (v) => typeof v === "string"),
      color: pick("color", (v) => /^#[0-9a-f]{6}$/i.test(v || "")),
      colorOn: pick("colorOn", (v) => typeof v === "boolean"),
      sound: pick("sound", (v) => typeof v === "boolean"),
      tone: pick("tone", (v) => KickModSounds.TONES.includes(v)),
      volume: pick("volume", (v) => Number.isInteger(v) && v >= 0 && v <= 100)
    };
    compile();
  }

  function refresh() {
    load()
      .then(() => {
        if (!life.active) return;
        watch();
        if (list) {
          scan();
        }
      })
      .catch(() => {});
  }

  life.changes((changes, area) => {
    if (area === "local" && Object.values(KEYS).some((key) => changes[key])) {
      refresh();
    }
  });
  KickModSounds.unlockOnGesture(life.signal);
  listTimer = setInterval(watch, 1000);
  refresh();

  return () => {
    stop();
    clearAll();
  };
});
