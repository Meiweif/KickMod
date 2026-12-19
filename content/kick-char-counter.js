/*
 * Character counter for Kick's "Send a message" box: a small "N / 500" just above the box's
 * right edge while you write (the box focused or holding text). Muted at ordinary lengths, amber
 * from 450, red at 500. Typing, pasting or dropping text past 500 is stopped at the limit: a paste
 * that does not fit goes in cut to the room left, and the counter flashes red.
 *
 * What is counted is what Kick sends: the box's text (7TV emote names stay in it as letters, see
 * kick-7tv-input-page.js) and each of Kick's own emotes as its "[emote:id:name]" code. Characters
 * are counted as Kick's server counts them, one per Unicode code point (an emoji is one).
 *
 * The counter is a fixed overlay of its own (Shadow DOM, at the end of <body>), placed over Kick's page:
 * nothing is put inside Kick's React tree, so its hydration and its editor are never disturbed.
 * Kick's box is a Lexical editor, which undoes edits made to its DOM; so the limit is kept by
 * cancelling the input event before Lexical sees it and, for a paste, inserting the part that fits
 * the way typing would (insertText), which Lexical takes as its own.
 */
(() => {
  try {
    if (localStorage.getItem("kickmod:off") === "1") {
      return; // KickMod is switched off in the popup (see kick-runtime-gate.js)
    }
  } catch {
    /* no page storage (sandboxed frame): run as usual */
  }
  if (window.top !== window || globalThis.__kickmodCharCounter) {
    return;
  }
  globalThis.__kickmodCharCounter = true;

  const ON_KEY = "kickmod:charCounter";
  const LANG_KEY = "kickmod:lang";
  const LIMIT = 500;
  const WARN_AT = 450;
  const EDITOR = '[data-lexical-editor="true"][contenteditable="true"]';
  const HOST_ATTR = "data-kickmod-char-counter";
  const FLASH_MS = 650;
  const COLORS = { calm: "#8b9199", warn: "#f5b83d", full: "#ff4d4f" };
  const TEXT = {
    en: "{n} of {max} characters",
    ru: "{n} из {max} символов",
    tr: "{n} / {max} karakter",
    zh: "{n} / {max} 个字符",
    ja: "{n} / {max} 文字",
    es: "{n} de {max} caracteres",
    ar: "{n} من {max} حرفًا",
    pl: "{n} z {max} znaków"
  };

  let enabled = true;
  let lang = "en";
  let host = null;
  let label = null;
  let editor = null; // the box the counter shows for
  let flashTimer = 0;
  let frame = 0;

  const alive = () => Boolean(globalThis.chrome?.runtime?.id);
  const resolveLang = (code) => {
    if (globalThis.KickModLang?.resolve) {
      return globalThis.KickModLang.resolve(code);
    }
    const short = String(code || "").toLowerCase().slice(0, 2);
    return TEXT[short] ? short : "en";
  };
  const codePoints = (text) => [...String(text || "")].length;
  const sliceCodePoints = (text, n) => [...String(text || "")].slice(0, Math.max(0, n)).join("");
  const editorOf = (target) => (target instanceof Element ? target.closest(EDITOR) : target?.parentElement?.closest?.(EDITOR)) || null;
  const shown = (element) => {
    const box = element.getBoundingClientRect();
    return box.width > 0 && box.height > 0;
  };

  // ---------- what Kick will send ----------

  /** Kick's own emote in the box: its "[emote:id:name]" code, as Kick sends it; else null. */
  function emoteCode(element) {
    if (element.tagName !== "IMG" && !element.dataset?.emoteId) {
      return null;
    }
    const id = element.dataset.emoteId || element.getAttribute("data-emote-id") || /\/emotes\/(\d+)/.exec(element.getAttribute("src") || "")?.[1];
    const name = element.dataset.emoteName || element.getAttribute("data-emote-name") || element.getAttribute("alt") || "";
    return id ? `[emote:${id}:${name}]` : null;
  }

  /** The box's text as Kick sends it: letters as they are, Kick's emotes as their codes. */
  function textOf(box, range) {
    let out = "";
    const walk = (node) => {
      if (range && !range.intersectsNode(node)) {
        return;
      }
      if (node.nodeType === Node.TEXT_NODE) {
        let text = node.data;
        if (range) {
          const start = node === range.startContainer ? range.startOffset : 0;
          const end = node === range.endContainer ? range.endOffset : text.length;
          text = text.slice(start, end);
        }
        out += text.replace(/﻿/g, "");
        return;
      }
      if (node.nodeType !== Node.ELEMENT_NODE) {
        return;
      }
      const code = emoteCode(node);
      if (code) {
        out += code;
        return;
      }
      if (node.tagName === "P" && out && node.previousElementSibling) {
        out += "\n"; // a second line of the box
      }
      node.childNodes.forEach(walk);
    };
    box.childNodes.forEach(walk);
    return out;
  }

  const countOf = (box) => codePoints(textOf(box));

  /** How many characters the selection inside the box covers (they are replaced by what comes in). */
  function selectedCount(box) {
    const selection = getSelection();
    if (!selection?.rangeCount) {
      return 0;
    }
    const range = selection.getRangeAt(0);
    if (range.collapsed || !box.contains(range.commonAncestorContainer)) {
      return 0;
    }
    return codePoints(textOf(box, range));
  }

  // ---------- the counter ----------

  function build() {
    host = document.createElement("span");
    host.setAttribute(HOST_ATTR, "");
    const root = host.attachShadow({ mode: "closed" });
    const style = document.createElement("style");
    style.textContent = `
      :host { all: initial; position: fixed; z-index: 2147482000; pointer-events: none; }
      .n {
        display: block; padding: 1px 6px; border-radius: 6px; background: rgba(17,19,22,.82);
        color: ${COLORS.calm}; font: 600 11px/16px Inter, "Inter Fallback", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        font-variant-numeric: tabular-nums; letter-spacing: .01em; white-space: nowrap;
        transition: color .2s ease, background-color .2s ease;
      }
      .n.warn { color: ${COLORS.warn}; }
      .n.full { color: ${COLORS.full}; }
      .n.flash { color: #fff; background: ${COLORS.full}; }
      @media (prefers-reduced-motion: reduce) { .n { transition: none; } }
    `;
    label = document.createElement("span");
    label.className = "n";
    label.dir = "ltr";
    label.setAttribute("role", "status");
    root.append(style, label);
  }

  function hide() {
    host?.remove();
  }

  /** Redraw on the next frame: one read of the box and one write, however many events came. */
  function update() {
    if (!frame) {
      frame = requestAnimationFrame(draw);
    }
  }

  function draw() {
    frame = 0;
    if (!enabled || !alive() || !editor || !editor.isConnected || !shown(editor)) {
      hide();
      return;
    }
    const count = countOf(editor);
    if (!count && document.activeElement !== editor) {
      hide(); // an empty box you are not in: nothing to count
      return;
    }
    if (!host) {
      build();
    }
    if (!host.isConnected) {
      document.body.appendChild(host);
    }
    label.textContent = `${count} / ${LIMIT}`;
    const words = (TEXT[lang] || TEXT.en).replace("{n}", count).replace("{max}", LIMIT);
    label.setAttribute("aria-label", words);
    host.title = words;
    label.classList.toggle("warn", count >= WARN_AT && count < LIMIT);
    label.classList.toggle("full", count >= LIMIT);
    // just above the box's frame, at its inline end (left in a right-to-left page)
    const frameBox = (editor.closest("#chat-input-wrapper") || editor.parentElement || editor).getBoundingClientRect();
    const rtl = getComputedStyle(editor).direction === "rtl";
    const width = host.offsetWidth;
    const left = rtl ? frameBox.left + 6 : frameBox.right - width - 6;
    host.style.left = `${Math.round(Math.max(4, Math.min(left, innerWidth - width - 4)))}px`;
    host.style.top = `${Math.round(Math.max(4, frameBox.top - host.offsetHeight - 4))}px`;
  }

  function flash() {
    update();
    requestAnimationFrame(() => {
      if (!label) {
        return;
      }
      label.classList.add("flash");
      clearTimeout(flashTimer);
      flashTimer = setTimeout(() => label?.classList.remove("flash"), FLASH_MS);
    });
  }

  // ---------- keeping to 500 ----------

  /** Put `text` in at the caret, as typing would; Lexical takes it as its own input. */
  function insert(text) {
    if (text) {
      document.execCommand("insertText", false, text);
    }
  }

  /** The room left for new text where the caret is (a selection is replaced, so it counts as room). */
  const roomIn = (box) => LIMIT - (countOf(box) - selectedCount(box));

  function onBeforeInput(event) {
    const box = editorOf(event.target);
    if (!enabled || !box || event.isComposing || !String(event.inputType || "").startsWith("insert")) {
      return;
    }
    if (event.inputType === "insertParagraph" || event.inputType === "insertLineBreak" || event.inputType === "insertCompositionText") {
      return; // Enter sends; an IME's text is counted once it is in
    }
    const incoming = event.data ?? event.dataTransfer?.getData("text/plain") ?? "";
    if (!incoming) {
      return;
    }
    const room = roomIn(box);
    if (codePoints(incoming) <= room) {
      return;
    }
    // past 500: Lexical never sees this input, and the browser does not apply it either
    event.preventDefault();
    event.stopImmediatePropagation();
    if (room > 0 && event.inputType !== "insertText") {
      insert(sliceCodePoints(incoming.replace(/[\r\n]+/g, " "), room)); // a paste or a drop: the part that fits
    } else if (room > 0 && codePoints(incoming) > 1) {
      insert(sliceCodePoints(incoming, room)); // autocorrect or a typed run of letters
    }
    flash();
  }

  /** Lexical takes pastes from the paste event itself: cut one that does not fit before it does. */
  function onPaste(event) {
    const box = editorOf(event.target);
    if (!enabled || !box) {
      return;
    }
    const text = event.clipboardData?.getData("text/plain") || "";
    if (!text) {
      return; // a picture or a file: Kick's own business
    }
    const room = roomIn(box);
    if (codePoints(text) <= room) {
      return;
    }
    event.preventDefault();
    event.stopImmediatePropagation();
    if (room > 0) {
      insert(sliceCodePoints(text.replace(/[\r\n]+/g, " "), room));
    }
    flash();
  }

  function onFocus(event) {
    const box = editorOf(event.target);
    if (box) {
      editor = box;
    }
    update();
  }

  function onInput(event) {
    const box = editorOf(event.target);
    if (box) {
      editor = box;
      update();
    }
  }

  function wire() {
    // capture on window: before Lexical's own listeners on the box
    addEventListener("beforeinput", onBeforeInput, true);
    addEventListener("paste", onPaste, true);
    document.addEventListener("focusin", onFocus, true);
    document.addEventListener("focusout", () => setTimeout(update, 0), true);
    document.addEventListener("input", onInput, true);
    document.addEventListener("selectionchange", () => editor && update());
    addEventListener("resize", update, { passive: true });
    addEventListener("scroll", update, { capture: true, passive: true });
    // text put in by Kick or by other tools (an emote picked, a reply's @name, Quick Buttons)
    setInterval(() => {
      if (!alive()) {
        hide();
        return;
      }
      if (!editor?.isConnected) {
        editor = [...document.querySelectorAll(`#chat-input-wrapper ${EDITOR}`)].find(shown) || null;
      }
      update();
    }, 500);
  }

  chrome.storage.local
    .get([ON_KEY, LANG_KEY])
    .then((data) => {
      enabled = data[ON_KEY] !== false;
      lang = resolveLang(data[LANG_KEY] || navigator.language);
      wire();
      update();
    })
    .catch(() => {});

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local" || !alive()) {
      return;
    }
    if (changes[ON_KEY]) {
      enabled = changes[ON_KEY].newValue !== false;
      update();
    }
    if (changes[LANG_KEY]) {
      lang = resolveLang(changes[LANG_KEY].newValue || navigator.language);
      update();
    }
  });
})();
