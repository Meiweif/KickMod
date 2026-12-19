/*
 * 7TV emotes in chat. Only where there is a channel chat (never on Home, Browse, ...): the sets are
 * asked from the background there, and emote names in messages become pictures.
 *
 * Kick's own text node is never removed or replaced, only emptied, with our line placed after it:
 * React still owns its node, and switching off puts the text back. Each picture takes a box of a
 * fixed size, the same as a Kick emote's, so a row never changes height when it loads.
 */
(() => {
  try {
    if (localStorage.getItem("kickmod:off") === "1") {
      return; // KickMod is switched off in the popup (see kick-runtime-gate.js)
    }
  } catch {
    /* no page storage (sandboxed frame): run as usual */
  }
  const KEY = "kickmod:sevenTv";
  const CHAT = "#chatroom-messages";
  const CONTENT = `${CHAT} [data-index] span.font-normal`; // a message's text, not its sender or "(Deleted)"
  const LINE = "km-7tv";
  const BOX = "km-emote";
  // already drawn by the 7TV extension
  const FOREIGN = '.seventv-emote, .seventv-chat-emote, .seventv-emote-box, [class*="seventv-message"]';
  const CHECK_MS = 1000;
  const REFRESH_MS = 15 * 60 * 1000;
  const RETRY_MS = 60 * 1000;
  const WARM_AT_ONCE = 8; // thumbnails fetched ahead at the same time
  const FIRST_SCREENS = 80; // channel emotes warmed before the global ones

  let enabled = false;
  let channel = null; // the channel whose chat is being served, or null: dormant
  let path = "";
  let sets = null; // { global, channel, failed }
  let byName = new Map();
  let askedAt = 0;
  let observer = null;
  let frame = 0;
  let tip = null;
  const listeners = new Set(); // for the picker: told when anything it shows may have changed
  const emptied = new WeakMap(); // Kick's text node -> our line
  const lines = new WeakMap(); // our line -> { node, text }
  const warmed = new Map(); // thumbnail address -> its picture, kept so the browser keeps it
  let warming = 0; // the current warm-up; a newer one, or leaving the channel, ends it

  const notify = () => listeners.forEach((listener) => listener());

  const url = (emote, scale, still) => `https://cdn.7tv.app/emote/${emote.i}/${scale}x${still ? "_static" : ""}.webp`;
  const density = () => (devicePixelRatio > 1 ? 2 : 1);
  // the picker's picture: an animated emote's first frame, any other one as it is
  const thumb = (emote) => url(emote, density(), Boolean(emote.a));
  const animation = (emote) => url(emote, density());

  /** Fetch the picker's pictures ahead of time, so it opens with them already there. */
  function warm(list) {
    const run = ++warming;
    if (navigator.connection?.saveData) {
      return;
    }
    const queue = list.map(thumb).filter((address) => !warmed.has(address));
    let next = 0;
    const one = () => {
      if (run !== warming || next >= queue.length) {
        return;
      }
      const address = queue[next++];
      const picture = new Image();
      picture.fetchPriority = "low"; // the chat and the stream come first
      picture.onload = () => {
        warmed.set(address, picture);
        one();
      };
      picture.onerror = one;
      picture.src = address;
    };
    const begin = () => {
      for (let i = 0; i < WARM_AT_ONCE; i += 1) {
        one();
      }
    };
    if (globalThis.requestIdleCallback) {
      requestIdleCallback(begin, { timeout: 3000 });
    } else {
      setTimeout(begin, 500);
    }
  }

  function image(emote) {
    const picture = document.createElement("img");
    picture.src = url(emote, 1);
    picture.srcset = `${url(emote, 1)} 1x, ${url(emote, 2)} 2x`;
    picture.alt = emote.n;
    picture.draggable = false;
    picture.decoding = "async";
    return picture;
  }

  function box(emote) {
    const element = document.createElement("span");
    element.className = BOX;
    element.dataset.name = emote.n;
    element.style.setProperty("--km-ratio", String(Math.min(4, emote.w / emote.h)));
    element.appendChild(image(emote));
    return element;
  }

  function restore(line) {
    const original = lines.get(line);
    if (original) {
      emptied.delete(original.node);
      if (original.node.isConnected && original.node.nodeValue === "") {
        original.node.nodeValue = original.text;
      }
    }
    line.remove();
  }

  function renderText(node) {
    const parts = node.nodeValue.split(/(\s+)/);
    if (!parts.some((part) => byName.has(part))) {
      return;
    }
    const line = document.createElement("span");
    line.className = LINE;
    let last = null; // the emote a zero-width one can sit on
    let gap = null; // the space after it
    parts.forEach((part) => {
      const emote = byName.get(part);
      if (emote?.z && last) {
        gap?.remove();
        gap = null;
        const over = image(emote);
        over.className = "km-emote-over";
        over.alt = ` ${emote.n}`; // keeps the names apart when copied
        last.appendChild(over);
        last.dataset.name += ` ${emote.n}`;
      } else if (emote) {
        last = box(emote);
        gap = null;
        line.appendChild(last);
      } else if (part) {
        const text = document.createTextNode(part);
        line.appendChild(text);
        if (/^\s+$/.test(part)) {
          gap = text;
        } else {
          last = null;
        }
      }
    });
    lines.set(line, { node, text: node.nodeValue });
    emptied.set(node, line);
    node.nodeValue = "";
    node.after(line);
  }

  function renderContent(content) {
    const row = content.closest("[data-index]");
    if (row?.querySelector(FOREIGN)) {
      content.querySelectorAll(`:scope > .${LINE}`).forEach(restore);
      return;
    }
    [...content.childNodes].forEach((node) => {
      if (node.nodeType === Node.TEXT_NODE && !emptied.has(node)) {
        renderText(node);
      }
    });
  }

  function renderWithin(element) {
    if (element.matches(CONTENT)) {
      renderContent(element);
      return;
    }
    element.querySelectorAll("span.font-normal").forEach((content) => content.matches(CONTENT) && renderContent(content));
  }

  // straight from the observer, so a new message never shows as text first
  function onMutations(records) {
    if (location.pathname !== path) {
      check();
      return;
    }
    records.forEach((record) => {
      const target = record.target;
      if (record.type === "characterData") {
        const line = emptied.get(target);
        if (line && target.nodeValue !== "") {
          emptied.delete(target); // Kick rewrote the message: start over from its new text
          line.remove();
          renderContent(target.parentElement);
        }
        return;
      }
      record.removedNodes.forEach((node) => {
        const line = node.nodeType === Node.TEXT_NODE && emptied.get(node);
        if (line && !node.isConnected) {
          emptied.delete(node);
          line.remove();
        }
      });
      record.addedNodes.forEach((node) => {
        if (node.nodeType === Node.ELEMENT_NODE && node.className !== LINE) {
          renderWithin(node);
          if (node.matches(FOREIGN)) {
            node.closest("[data-index]")?.querySelectorAll(`.${LINE}`).forEach(restore);
          }
        } else if (node.nodeType === Node.TEXT_NODE && target.matches?.(CONTENT)) {
          renderContent(target);
        }
      });
    });
    if (!frame && listeners.size) {
      frame = requestAnimationFrame(() => {
        frame = 0;
        notify();
      });
    }
  }

  // ---------- the name bubble, shared with the picker ----------
  function hideTip() {
    tip?.remove();
  }

  function showTip(anchor, text) {
    if (!tip) {
      tip = document.createElement("div");
      tip.className = "kickmod-tip km-emote-tip";
      tip.setAttribute("role", "tooltip");
    }
    tip.textContent = text;
    (document.fullscreenElement || document.body).appendChild(tip);
    const rect = anchor.getBoundingClientRect();
    const middle = rect.left + rect.width / 2;
    const left = Math.max(4, Math.min(middle - tip.offsetWidth / 2, innerWidth - tip.offsetWidth - 4));
    const below = rect.top < tip.offsetHeight + 10;
    tip.toggleAttribute("data-below", below);
    tip.style.left = `${left}px`;
    tip.style.top = `${below ? rect.bottom + 7 : rect.top - tip.offsetHeight - 7}px`;
    tip.style.setProperty("--km-arrow", `${middle - left}px`);
  }

  function onPointerOver(event) {
    const emote = event.target.closest?.(`${CHAT} .${BOX}`);
    if (emote) {
      showTip(emote, emote.dataset.name);
    } else if (!event.target.closest?.(".km-7tv-panel")) {
      hideTip();
    }
  }

  // ---------- on and off ----------
  function apply(result) {
    sets = result;
    byName = new Map([...result.global, ...result.channel].map((emote) => [emote.n, emote])); // the channel's win
    document.querySelectorAll(`.${LINE}`).forEach(restore);
    document.querySelectorAll(CONTENT).forEach(renderContent);
    notify();
    // what the picker shows first, then what one click of its rail reaches, then the rest
    warm([...result.channel.slice(0, FIRST_SCREENS), ...result.global, ...result.channel.slice(FIRST_SCREENS)]);
  }

  async function load() {
    const asked = channel;
    askedAt = Date.now();
    let result = null;
    try {
      result = await chrome.runtime.sendMessage({ type: "KICKMOD_7TV_SETS", channel: asked });
    } catch {
      /* the extension was reloaded or the worker is gone */
    }
    if (channel !== asked) {
      return;
    }
    const next = result || { global: [], channel: [], failed: { global: true, channel: true } };
    // a periodic refresh that changes nothing leaves the chat alone
    if (JSON.stringify(next) !== JSON.stringify(sets)) {
      apply(next);
    }
  }

  function start(next) {
    channel = next;
    path = location.pathname;
    observer = new MutationObserver(onMutations);
    observer.observe(document.documentElement, { childList: true, subtree: true, characterData: true });
    document.addEventListener("pointerover", onPointerOver, true);
    notify();
    load();
  }

  function stop() {
    observer?.disconnect();
    observer = null;
    cancelAnimationFrame(frame);
    frame = 0;
    document.removeEventListener("pointerover", onPointerOver, true);
    hideTip();
    document.querySelectorAll(`.${LINE}`).forEach(restore);
    warming += 1;
    warmed.clear();
    channel = null;
    sets = null;
    byName = new Map();
    notify();
  }

  function check() {
    const next =
      enabled && globalThis.chrome?.runtime?.id && location.pathname !== "/" && document.getElementById("chatroom-messages")
        ? KickModChat.channel()
        : null;
    if (next !== channel || (next && location.pathname !== path)) {
      if (channel) {
        stop();
      }
      if (next) {
        start(next);
      }
      return;
    }
    if (channel) {
      const failed = !sets || sets.failed.global || sets.failed.channel;
      if (Date.now() - askedAt >= (failed ? RETRY_MS : REFRESH_MS)) {
        load();
      }
      notify();
    }
  }

  // for kick-emote-picker.js
  globalThis.KickModEmotes = {
    channel: () => channel,
    sets: () => sets,
    find: (name) => byName.get(name),
    onChange: (listener) => listeners.add(listener),
    image,
    thumb,
    animation,
    warmed: (address) => warmed.has(address),
    showTip,
    hideTip
  };

  chrome.storage.local
    .get(KEY)
    .then((data) => {
      enabled = data[KEY] !== false;
      check();
      // check() itself stops the emotes once the extension is gone; the timer then stops too
      const checkTimer = setInterval(() => {
        check();
        if (!globalThis.chrome?.runtime?.id) {
          clearInterval(checkTimer);
        }
      }, CHECK_MS);
      globalThis.navigation?.addEventListener("navigatesuccess", check);
      window.addEventListener("popstate", check);
    })
    .catch(() => {});
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes[KEY]) {
      enabled = changes[KEY].newValue !== false;
      check();
    }
  });
})();
