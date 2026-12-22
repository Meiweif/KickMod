/* Two opt-in, user-initiated actions on Kick's Lexical editor. Keep the
 * editor state (including native emotes and mentions) only until Kick clears
 * the input. Kick's own send button / Enter handler always performs the send. */
KickModPageRuntime.mount(({ listen, signal }) => {
  const INPUT = '#chat-input-wrapper [data-lexical-editor="true"][contenteditable="true"]';
  const SEND = "#send-message-button";
  const KEEP = "data-km-send-keep";
  const REPEAT = "data-km-repeat-message";
  const enabled = (name) => document.documentElement.hasAttribute(name);
  const pending = new Map();
  let previous = new WeakMap();

  // Dashboard layouts may have multiple independent chat panes.
  function nearby(source, selector) {
    for (let parent = source.parentElement; parent && parent !== document.body; parent = parent.parentElement) {
      const match = parent.querySelectorAll(selector);
      if (match.length) return match.length === 1 ? match[0] : null;
    }
    return null;
  }

  function textOf(editor) {
    const state = editor.getEditorState();
    return state.read(() => state._nodeMap.get("root").getTextContent());
  }

  function prepare(input, keep) {
    const editor = input.__lexicalEditor;
    const repeat = enabled(REPEAT);
    if ((!repeat && !keep) || !editor?.getEditorState || !editor.setEditorState ||
        editor.isComposing?.() || editor.isEditable?.() === false) return;
    if (pending.has(input)) pending.get(input)();
    const snapshot = editor.getEditorState();
    const text = textOf(editor);
    const message = text.trim();
    if (!message || message.startsWith("/")) return;

    const path = location.pathname;
    const last = previous.get(input);
    let suffix = "";
    if (repeat && last?.path === path && last.message === message && text.length <= 498) {
      suffix = last.suffix === " \u200b" ? " \u034f" : " \u200b";
      editor.update(() => {
        snapshot._nodeMap.get("root").selectEnd().insertText(suffix);
      }, { discrete: true });
    }

    // Treat a clear as the hand-off. A blocked send leaves the draft alone.
    // Never replace a new keystroke or transfer a draft to another room.
    let timer, cleanup;
    let expected = text + suffix;
    const observer = new MutationObserver(() => check(false));
    function stop() {
      observer.disconnect();
      input.removeEventListener("beforeinput", onEdit, true);
      clearTimeout(timer);
      clearTimeout(cleanup);
      pending.delete(input);
    }
    // A user clearing their own draft after a rejected send is not a send.
    function onEdit(event) {
      if (event.isTrusted && event.inputType !== "insertParagraph" && event.inputType !== "insertLineBreak") stop();
    }
    function check(expired, strip = false) {
      if (!input.isConnected || input.__lexicalEditor !== editor || location.pathname !== path) return stop();
      const current = textOf(editor);
      if (current === expected) {
        if (expired) stop();
        if ((expired || strip) && expected !== text) {
          expected = text;
          editor.setEditorState(snapshot);
        }
        return;
      }
      stop();
      if (!current) {
        if (repeat && enabled(REPEAT)) previous.set(input, { path, message, suffix });
        if (keep && enabled(KEEP) && !signal.aborted) editor.setEditorState(snapshot);
      }
    }
    observer.observe(input, { childList: true, subtree: true, characterData: true });
    input.addEventListener("beforeinput", onEdit, true);
    // Let Kick read the decorated draft during the send event. If the editor
    // stays populated, restore it before the next edit and watch for a late clear.
    if (suffix) cleanup = setTimeout(() => check(false, true), 0);
    pending.set(input, () => check(true));
    timer = setTimeout(() => check(true), 800);
  }

  listen(document, "keydown", (event) => {
    if (!event.isTrusted || event.defaultPrevented || event.isComposing || event.key !== "Enter" ||
        event.altKey || event.shiftKey || event.metaKey) return;
    const keep = event.ctrlKey && enabled(KEEP);
    if (!keep && (event.ctrlKey || !enabled(REPEAT))) return;
    const input = event.target.closest?.(INPUT);
    if (!input) return;
    if (keep && event.repeat) {
      event.preventDefault();
      event.stopImmediatePropagation();
      return;
    }
    const button = keep && nearby(input, SEND);
    if (button && (button.disabled || button.getAttribute("aria-disabled") === "true")) return;
    try {
      prepare(input, keep);
    } catch {
      return; // a changed editor API must leave Kick's handler intact
    }
    if (!keep || !pending.has(input)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (button) button.click();
    else input.dispatchEvent(new KeyboardEvent("keydown", {
      key: "Enter", code: "Enter", keyCode: 13, bubbles: true, cancelable: true, composed: true
    }));
  }, true);

  listen(document, "click", (event) => {
    if (!event.isTrusted || event.defaultPrevented || !enabled(REPEAT)) return;
    const button = event.target.closest?.(SEND);
    if (!button || button.disabled || button.getAttribute("aria-disabled") === "true") return;
    const input = nearby(button, INPUT);
    if (input) {
      try { prepare(input, false); } catch { /* preserve native submission */ }
    }
  }, true);

  const reset = () => {
    pending.forEach((finish) => finish());
    previous = new WeakMap();
  };
  const flags = new MutationObserver((changes) => {
    if (changes.some((change) => change.attributeName === REPEAT)) reset();
    else pending.forEach((finish) => finish());
  });
  flags.observe(document.documentElement, { attributes: true, attributeFilter: [REPEAT, KEEP] });
  listen(window, "popstate", reset);
  if (window.navigation) listen(window.navigation, "navigatesuccess", reset);
  return () => {
    flags.disconnect();
    reset();
  };
});
