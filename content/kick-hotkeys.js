/*
 * Hotkeys: a key (or Ctrl / Alt / Shift + key) the popup bound to a switch flips that switch, and a
 * small note in the corner says what it is now. Ignored while typing in a box. Bindings, and the
 * names for the note in the popup's language, are saved by the popup.
 */
KickModRuntime.mount((life) => {
  const { setTimeout, clearTimeout } = life;
  const BIND_KEY = "kickmod:hotkeys"; // { feature id: "Alt+B" }
  const NAMES_KEY = "kickmod:featureNames"; // { feature id: name, in the popup's language }
  const LANG_KEY = "kickmod:lang";
  const NOTE_MS = 1500;
  const FADE_MS = 250;

  let bindings = {};
  let names = {};
  let lang = "en";
  let note = null;
  let timers = [];

  const typingIn = (target) =>
    target instanceof Element && Boolean(target.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"]'));

  function show(text) {
    timers.forEach(clearTimeout);
    if (!note) {
      note = document.createElement("div");
      note.setAttribute("data-kickmod-hotkey", "");
      note.setAttribute("role", "status");
      note.dir = "auto";
      note.style.cssText = [
        "position:fixed", "top:72px", "right:20px", "z-index:2147483647", "pointer-events:none",
        "padding:8px 14px", "border-radius:9999px", "white-space:nowrap", "max-width:min(80vw,420px)",
        "overflow:hidden", "text-overflow:ellipsis",
        'font:600 13px/18px -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif',
        "color:#f4f6f8", "background:rgba(27,32,38,0.82)", "border:1px solid rgba(255,255,255,0.12)",
        "box-shadow:0 8px 24px rgba(0,0,0,0.35)", "backdrop-filter:saturate(140%) blur(16px)",
        `transition:opacity ${FADE_MS}ms ease`
      ].join(";");
    }
    // in fullscreen only what is inside the fullscreen element can be seen
    const home = document.fullscreenElement || document.body;
    if (note.parentElement !== home) {
      home.appendChild(note);
    }
    note.style.opacity = "1";
    note.textContent = text;
    timers = [setTimeout(() => (note.style.opacity = "0"), NOTE_MS), setTimeout(() => note.remove(), NOTE_MS + FADE_MS)];
  }

  async function toggle(id) {
    const feature = KickModFeatures.all().find((item) => item.id === id);
    if (!feature) {
      return;
    }
    const data = await chrome.storage.local.get(KickModFeatures.storageKeys());
    if (!life.active) return;
    const { next, write } = KickModFeatures.flip(feature, data);
    await chrome.storage.local.set(write);
    if (!life.active) return;
    const name = names[id] || (feature.suffix ? `${feature.suffix}` : id);
    show(`${name}: ${KickModText.get(lang, next ? "on" : "off")}`);
  }

  function onKey(event) {
    if (event.repeat || event.isComposing || event.defaultPrevented || !globalThis.chrome?.runtime?.id ||
        event.target?.matches?.("[data-kickmod-welcome]") || typingIn(event.composedPath()[0]) || typingIn(event.target)) {
      return;
    }
    const combo = KickModFeatures.comboOf(event);
    if (!combo || KickModFeatures.playerKeys[combo]) return;
    const id = Object.keys(bindings).find((name) => bindings[name] === combo);
    if (!id) {
      return;
    }
    event.preventDefault();
    event.stopPropagation(); // Kick's own shortcuts do not also act on it
    toggle(id).catch(() => {});
  }

  life.listen(window, "keydown", onKey, true);

  chrome.storage.local
    .get([BIND_KEY, NAMES_KEY, LANG_KEY])
    .then((data) => {
      if (!life.active) return;
      bindings = KickModFeatures.cleanHotkeys(data[BIND_KEY]);
      names = data[NAMES_KEY] || {};
      lang = KickModText.language(data[LANG_KEY]);
    })
    .catch(() => {});
  life.changes((changes, area) => {
    if (area !== "local") {
      return;
    }
    if (changes[BIND_KEY]) {
      bindings = KickModFeatures.cleanHotkeys(changes[BIND_KEY].newValue);
    }
    if (changes[NAMES_KEY]) {
      names = changes[NAMES_KEY].newValue || {};
    }
    if (changes[LANG_KEY]) {
      lang = KickModText.language(changes[LANG_KEY].newValue);
    }
  });

  return () => {
    note?.remove();
  };
});
