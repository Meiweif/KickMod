/*
 * 7TV emotes inside Kick's "Send a message" box. Runs in the page's world, because Kick's box is a
 * Lexical editor: the editor object is only reachable from the page, and Lexical puts back any
 * change made to its DOM behind its back. So every change is made through Lexical itself.
 *
 * - Pictures: a node transform on plain text nodes splits a 7TV emote name off into a text node
 *   of its own in "token" mode, styled to show the emote's picture instead of its letters. That
 *   happens when the name is followed by a space, or at once when it is typed in full and no
 *   longer emote name starts with it (so "Based" waits while "BasedGod" is possible). Typing
 *   letters right against a picture turns it back into text ("KEKWW" is not an emote).
 * - Suggestions: a card above the box lists the 7TV emotes whose name starts with the word at the
 *   caret (from two letters, any case), then those that contain it (from three). Up/Down to
 *   choose, Tab or a click to put it in, Escape to close. Enter puts it in only once Up/Down
 *   was used: otherwise Enter sends the message as typed, so a plain word like "ok" is never
 *   swapped for an emote that happens to contain it.
 *
 * The letters stay in the box, only hidden, so what Kick sends, what is copied, and what Quick
 * Buttons saves as the draft is exactly the emote's name. Token mode makes Lexical treat a picture
 * as one piece: Backspace or Delete removes it whole. Nothing is fetched but the pictures from 7TV's
 * CDN, without cookies.
 *
 * The emotes come from content/kick-7tv-input.js (the extension's world) as JSON in a
 * "kickmod:7tv-input" event; an empty list switches all of this off and turns every picture in the
 * box back into text.
 */
KickModPageRuntime.mount(({ listen }) => {
  const EDITOR = '[data-lexical-editor="true"][contenteditable="true"]';
  const WRAPPER = "#chat-input-wrapper";
  const MARK = "--km-7tv"; // in the style of every node made here, with the emote's name
  const HEIGHT = 22; // px, about a Kick emote in the box
  const MAX_RATIO = 4;
  const FIND_MS = 1000;
  const SUGGEST_MIN = 2; // letters typed before names starting with them show
  const CONTAINS_MIN = 3; // letters typed before names merely containing them show too
  const SUGGEST_MAX = 8;
  const CARD_WIDTH = 300;

  let emotes = new Map(); // name -> { i: id, r: width / height, c: a channel emote }
  let names = []; // every name, for the suggestions
  let ambiguous = new Set(); // names another, longer name starts with: they wait for a space
  // Editors can disappear before shutdown when Kick swaps channels.
  const hooked = new Map(); // Lexical editor -> unregister functions

  const cdn = (id, scale) => `https://cdn.7tv.app/emote/${id}/${scale}x.webp`;
  const nameOf = (style) => {
    const found = new RegExp(`${MARK}:\\s*"([^"]*)"`).exec(style || "");
    return found ? found[1].replace(/\\(.)/g, "$1") : null;
  };
  const quote = (text) => text.replace(/["\\]/g, "\\$&");
  const isSpace = (char) => /\s/.test(char);
  const isOurs = (node) => node?.getType?.() === "text" && nameOf(node.getStyle()) !== null;

  /** The node's look: the picture as its background, the letters there but invisible. */
  function styleFor(name, emote) {
    const width = Math.round(HEIGHT * Math.min(MAX_RATIO, Math.max(0.5, emote.r || 1)));
    return [
      `${MARK}: "${quote(name)}"`,
      "display: inline-block",
      `width: ${width}px`,
      `height: ${HEIGHT}px`,
      "margin: 0 2px",
      "vertical-align: middle",
      `background: image-set(url("${cdn(emote.i, 1)}") 1x, url("${cdn(emote.i, 2)}") 2x) center / contain no-repeat`,
      "color: transparent",
      "caret-color: transparent",
      "font-size: 0",
      "line-height: 0",
      "overflow: hidden",
      "white-space: nowrap"
    ].join("; ");
  }

  // ---------- pictures ----------

  /**
   * A finished emote name in this text: a whole word known to 7TV (names are case-sensitive),
   * with a space after it, or at the very end when no longer name starts with it.
   */
  function findToken(text) {
    for (const match of text.matchAll(/\S+/g)) {
      const end = match.index + match[0].length;
      if (!emotes.has(match[0])) {
        continue;
      }
      if ((end < text.length && isSpace(text[end])) || (end === text.length && !ambiguous.has(match[0]))) {
        return { start: match.index, end, name: match[0] };
      }
    }
    return null;
  }

  function toText(node) {
    node.setStyle("");
    node.setMode("normal"); // Lexical then merges it with plain text next to it
  }

  /** A picture with letters typed right against it is no emote any more: back to text. */
  function unglue(node) {
    const text = node.getTextContent();
    const prev = node.getPreviousSibling?.();
    const next = node.getNextSibling?.();
    if (isOurs(prev) && text && !isSpace(text[0])) {
      toText(prev);
    }
    if (isOurs(next) && text && !isSpace(text[text.length - 1])) {
      toText(next);
    }
  }

  /** Runs inside Lexical's update for every plain text node that changed. */
  function transform(node, editor) {
    if (node.getType() !== "text") {
      return; // Kick's own emotes, mentions and other nodes are not ours to touch
    }
    const ours = nameOf(node.getStyle());
    if (ours !== null) {
      // one of ours: still a known emote with its name intact, or back to plain text
      const text = node.getTextContent();
      if (text !== ours || !emotes.has(text)) {
        toText(node);
        return;
      }
      const prev = node.getPreviousSibling?.();
      const next = node.getNextSibling?.();
      const glued = (sibling, at) => sibling?.getType?.() === "text" && !isOurs(sibling) && sibling.getTextContent() && !isSpace(at(sibling.getTextContent()));
      if (glued(prev, (t) => t[t.length - 1]) || glued(next, (t) => t[0])) {
        toText(node);
      }
      return;
    }
    if (node.getMode() !== "normal" || !node.isSimpleText?.()) {
      return;
    }
    unglue(node);
    const text = node.getTextContent();
    const token = findToken(text);
    if (!token) {
      return;
    }
    const offsets = [token.start, token.end].filter((offset) => offset > 0 && offset < text.length);
    const parts = offsets.length ? node.splitText(...offsets) : [node]; // Lexical moves the caret along
    const target = parts.find((part) => part.getTextContent() === token.name);
    if (!target) {
      return;
    }
    target.setMode("token");
    target.setStyle(styleFor(token.name, emotes.get(token.name)));
    // converted as it was typed: the caret goes after the picture, not into its hidden letters
    const selection = editor._pendingEditorState?._selection;
    if (selection?.anchor?.key === target.getKey() && typeof target.selectNext === "function") {
      target.selectNext(0, 0);
    }
    // the parts after it are new nodes: Lexical runs this transform on them too
  }

  /** Every text node in the editor, as seen in its current state. */
  function textNodes(editor) {
    const nodes = [];
    editor.getEditorState()._nodeMap.forEach((node) => {
      if (node.getType?.() === "text") {
        nodes.push(node);
      }
    });
    return nodes;
  }

  /** Look at all the text again: new emotes known, or none any more (switched off). */
  function revisit(editor, clear = false) {
    try {
      editor.update(() => {
        textNodes(editor).forEach((node) => {
          if (!node.isAttached()) {
            return;
          }
          if (isOurs(node) && (clear || !emotes.size)) {
            toText(node);
          } else {
            node.markDirty(); // the transform runs on it again
          }
        });
      });
    } catch {
      /* Kick's editor changed: leave it */
    }
  }

  // ---------- suggestions ----------

  const CARD_STYLE = `
    :host { all: initial; }
    .card {
      position: fixed; z-index: 2147483000; box-sizing: border-box; padding: 4px;
      border: 1px solid #2f3339; border-radius: 10px; background: #191b1f;
      box-shadow: 0 12px 32px rgba(0,0,0,.5);
      font: 500 14px/18px Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #e8eaed;
    }
    .card[hidden] { display: none; }
    .item {
      display: flex; align-items: center; gap: 10px; width: 100%; box-sizing: border-box; margin: 0;
      padding: 5px 8px; border: 1px solid transparent; border-radius: 8px; background: transparent;
      color: inherit; font: inherit; text-align: start; cursor: pointer;
    }
    .item + .item { margin-top: 2px; }
    .item:hover { background: #24272c; }
    .item.active { background: rgba(83,252,24,.12); border-color: rgba(83,252,24,.45); }
    .pic { flex: none; display: grid; place-items: center; width: 32px; height: 28px; }
    .pic img { max-width: 32px; max-height: 28px; object-fit: contain; }
    .name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 700; color: #fff; }
    .tag { flex: none; color: #6f757d; font-size: 11px; font-weight: 600; letter-spacing: .02em; }
  `;

  let card = null; // { host, box }
  let suggest = null; // { editor, root, key, start, word, items: [name], active, moved }
  let dismissed = ""; // "key:start:word" closed with Escape; stays closed until the word changes

  function ensureCard() {
    if (card) {
      return card;
    }
    const host = document.createElement("span");
    host.setAttribute("data-kickmod-7tv-suggest", "");
    const root = host.attachShadow({ mode: "closed" });
    const style = document.createElement("style");
    style.textContent = CARD_STYLE;
    const box = document.createElement("div");
    box.className = "card";
    box.setAttribute("role", "listbox");
    box.hidden = true;
    root.append(style, box);
    // a click on the card must not take the focus (and the caret) away from the box
    box.addEventListener("mousedown", (event) => event.preventDefault());
    card = { host, box };
    return card;
  }

  /** Names containing the word, any case: starting with it first, the channel's own first, shortest first. */
  function matchesFor(word) {
    const lower = word.toLowerCase();
    const starts = [];
    const contains = [];
    for (const name of names) {
      const at = name.toLowerCase().indexOf(lower);
      if (at === 0) {
        starts.push(name);
      } else if (at > 0 && lower.length >= CONTAINS_MIN) {
        contains.push(name);
      }
    }
    const order = (a, b) => (emotes.get(b).c ? 1 : 0) - (emotes.get(a).c ? 1 : 0) || a.length - b.length || a.localeCompare(b);
    return [...starts.sort(order), ...contains.sort(order)].slice(0, SUGGEST_MAX);
  }

  function closeSuggest() {
    suggest = null;
    if (card) {
      card.box.hidden = true;
      card.host.remove();
    }
  }

  function drawSuggest() {
    const { host, box } = ensureCard();
    box.replaceChildren(
      ...suggest.items.map((name, index) => {
        const emote = emotes.get(name);
        const item = document.createElement("button");
        item.type = "button";
        item.className = `item${index === suggest.active ? " active" : ""}`;
        item.setAttribute("role", "option");
        item.setAttribute("aria-selected", String(index === suggest.active));
        const pic = document.createElement("span");
        pic.className = "pic";
        const img = document.createElement("img");
        img.src = cdn(emote.i, 1);
        img.srcset = `${cdn(emote.i, 1)} 1x, ${cdn(emote.i, 2)} 2x`;
        img.alt = "";
        img.decoding = "async";
        pic.append(img);
        const label = document.createElement("span");
        label.className = "name";
        label.textContent = name;
        const tag = document.createElement("span");
        tag.className = "tag";
        tag.textContent = "7TV";
        item.append(pic, label, tag);
        item.addEventListener("click", () => accept(index));
        return item;
      })
    );
    if (!host.isConnected) {
      document.body.appendChild(host);
    }
    box.hidden = false;
    // above the box, at its left edge
    const anchor = (suggest.root.closest(WRAPPER) || suggest.root).getBoundingClientRect();
    const width = Math.min(CARD_WIDTH, Math.max(200, anchor.width));
    box.style.width = `${Math.round(width)}px`;
    box.style.left = `${Math.round(Math.max(8, Math.min(anchor.left, innerWidth - width - 8)))}px`;
    box.style.bottom = `${Math.round(innerHeight - anchor.top + 6)}px`;
    box.querySelector(".active")?.scrollIntoView({ block: "nearest" });
  }

  /** The word being typed at the caret, if suggestions fit it. */
  function wordAtCaret(editorState) {
    const selection = editorState._selection;
    if (!selection?.anchor || typeof selection.isCollapsed !== "function" || !selection.isCollapsed() || selection.anchor.type !== "text") {
      return null;
    }
    const node = editorState._nodeMap.get(selection.anchor.key);
    if (!node || node.getType?.() !== "text" || isOurs(node)) {
      return null;
    }
    const text = node.__text ?? "";
    const offset = selection.anchor.offset;
    if (offset < text.length && !isSpace(text[offset])) {
      return null; // in the middle of a word
    }
    const found = /(^|\s)([^\s@:]+)$/.exec(text.slice(0, offset));
    if (!found || found[2].length < SUGGEST_MIN) {
      return null;
    }
    return { key: selection.anchor.key, start: offset - found[2].length, word: found[2] };
  }

  function onEditorUpdate(editor, root, editorState) {
    if (!emotes.size || document.activeElement !== root) {
      closeSuggest();
      return;
    }
    let at = null;
    try {
      at = editorState.read(() => wordAtCaret(editorState));
    } catch {
      at = null;
    }
    const id = at && `${at.key}:${at.start}:${at.word}`;
    if (!at || id === dismissed) {
      closeSuggest();
      return;
    }
    const items = matchesFor(at.word);
    if (!items.length) {
      closeSuggest();
      return;
    }
    const same = suggest && suggest.word === at.word;
    const keep = same ? suggest.items[suggest.active] : null;
    suggest = { editor, root, ...at, items, active: Math.max(0, items.indexOf(keep)), moved: same && suggest.moved };
    drawSuggest();
  }

  /** Put the chosen emote in place of the word, then a space; the transform makes it a picture. */
  function accept(index) {
    const chosen = suggest?.items[index];
    if (!chosen) {
      return;
    }
    const { editor, key, start, word } = suggest;
    closeSuggest();
    try {
      editor.update(() => {
        const node = editor.getEditorState()._nodeMap.get(key)?.getLatest?.();
        if (!node || !node.isAttached() || node.getTextContent().slice(start, start + word.length) !== word) {
          return;
        }
        const after = node.getTextContent()[start + word.length];
        if (after !== undefined && isSpace(after)) {
          node.spliceText(start, word.length, chosen, true);
          node.select(start + chosen.length + 1, start + chosen.length + 1); // past the space already there
        } else {
          node.spliceText(start, word.length, `${chosen} `, true);
        }
      });
    } catch {
      /* Kick's editor changed: leave it */
    }
  }

  /** Keys for the suggestions, before Kick's editor sees them (Enter would send the message). */
  function onKey(event) {
    if (!suggest || event.isComposing || !suggest.root.contains(event.target)) {
      return;
    }
    const plain = !event.ctrlKey && !event.altKey && !event.metaKey;
    let handled = true;
    if (event.key === "ArrowDown" && plain) {
      suggest.active = (suggest.active + 1) % suggest.items.length;
      suggest.moved = true;
      drawSuggest();
    } else if (event.key === "ArrowUp" && plain) {
      suggest.active = (suggest.active - 1 + suggest.items.length) % suggest.items.length;
      suggest.moved = true;
      drawSuggest();
    } else if ((event.key === "Tab" || (event.key === "Enter" && suggest.moved)) && plain && !event.shiftKey) {
      accept(suggest.active);
    } else if (event.key === "Enter") {
      closeSuggest(); // not chosen from the list: the message goes as typed
      handled = false;
    } else if (event.key === "Escape") {
      dismissed = `${suggest.key}:${suggest.start}:${suggest.word}`;
      closeSuggest();
    } else {
      handled = false;
    }
    if (handled) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  }

  // ---------- Kick's boxes ----------

  function hook(element) {
    const editor = element.__lexicalEditor;
    if (!editor || hooked.has(editor)) {
      return;
    }
    const TextNode = editor._nodes?.get("text")?.klass;
    if (!TextNode || typeof editor.registerNodeTransform !== "function") {
      return;
    }
    const offs = [];
    try {
      offs.push(editor.registerNodeTransform(TextNode, (node) => transform(node, editor)));
      if (typeof editor.registerUpdateListener === "function") {
        offs.push(editor.registerUpdateListener(({ editorState }) => onEditorUpdate(editor, element, editorState)));
      }
      let blurTimer;
      const onBlur = () => {
        clearTimeout(blurTimer);
        blurTimer = setTimeout(() => document.activeElement !== element && suggest?.root === element && closeSuggest(), 120);
      };
      element.addEventListener("blur", onBlur);
      offs.push(() => clearTimeout(blurTimer));
      offs.push(() => element.removeEventListener("blur", onBlur));
      hooked.set(editor, offs);
      revisit(editor);
    } catch {
      offs.forEach((off) => off());
    }
  }

  function unhook(editor) {
    const offs = hooked.get(editor);
    hooked.delete(editor);
    offs.forEach((off) => off());
    revisit(editor, true);
  }

  /** Kick's chat boxes on screen; a channel switch brings a new one. */
  function findEditors() {
    if (suggest && !suggest.root.isConnected) {
      closeSuggest();
    }
    const elements = emotes.size ? [...document.querySelectorAll(EDITOR)] : [];
    for (const editor of hooked.keys()) {
      if (!elements.some((element) => element.__lexicalEditor === editor)) unhook(editor);
    }
    elements.forEach(hook);
  }

  function editors() {
    return [...document.querySelectorAll(EDITOR)].map((element) => element.__lexicalEditor).filter(Boolean);
  }

  listen(document, "kickmod:7tv-input", (event) => {
    let list = [];
    try {
      list = JSON.parse(event.detail);
    } catch {
      return;
    }
    if (!Array.isArray(list)) {
      return;
    }
    emotes = new Map(
      list
        .filter((item) => Array.isArray(item) && typeof item[0] === "string" && /^[0-9A-Za-z]{1,40}$/.test(item[1]))
        .map(([name, id, ratio, channel]) => [name, { i: id, r: Number(ratio) || 1, c: Boolean(channel) }])
    );
    names = [...emotes.keys()];
    // sorted, a name is the start of another one exactly when it is the start of the next one
    const sorted = [...names].sort();
    ambiguous = new Set(sorted.filter((name, index) => sorted[index + 1]?.startsWith(name)));
    if (!emotes.size) {
      closeSuggest();
    }
    findEditors();
    editors().forEach((editor) => hooked.has(editor) && revisit(editor));
  });

  listen(window, "keydown", onKey, true);
  listen(window, "resize", () => suggest && drawSuggest(), { passive: true });
  const timer = setInterval(findEditors, FIND_MS);
  // the extension's side may have been waiting for this script: ask it for the emotes
  document.dispatchEvent(new CustomEvent("kickmod:7tv-input-ask"));

  return () => {
    clearInterval(timer);
    closeSuggest();
    emotes.clear();
    for (const editor of hooked.keys()) unhook(editor);
  };
});
