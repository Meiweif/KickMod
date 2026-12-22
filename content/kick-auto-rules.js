/*
 * Accepts a channel's chat rules for you. Kick shows them in a panel over the chat input
 * (#chat-rules-panel) with one button, "Accept rules", until you press it; this presses it as
 * soon as the panel appears, and keeps the panel invisible meanwhile so it never flashes.
 * Kick remembers the choice itself, exactly as if you had clicked. If the panel is still there
 * after a few tries, it is shown again, so you can always accept it yourself.
 */
KickModRuntime.mount((life) => {
  const { setTimeout, clearTimeout } = life;
  const KEY = "kickmod:autoRules";
  const PANEL = "chat-rules-panel";
  const FLAG = "data-km-auto-rules"; // on <html>: the stylesheet hides the panel
  const SHOW = "data-km-rules-show"; // on a panel we gave up on
  const TRIES = 3;
  const RETRY_MS = 400;
  const STYLE = `html[${FLAG}] #${PANEL}:not([${SHOW}]) { visibility: hidden !important; }`;

  let on = false;
  let observer = null;
  let tries = new WeakMap(); // panel -> clicks so far
  let pending = null;

  const alive = () => life.active && Boolean(globalThis.chrome?.runtime?.id);

  function addStyle() {
    if (document.getElementById("kickmod-auto-rules-style")) {
      return;
    }
    const style = document.createElement("style");
    style.id = "kickmod-auto-rules-style";
    style.textContent = STYLE;
    (document.head || document.documentElement).appendChild(style);
  }

  /** The panel's own button: the last enabled one, the "Accept rules" button. */
  function acceptButton(panel) {
    const buttons = [...panel.querySelectorAll("button")].filter((button) => !button.disabled);
    return buttons[buttons.length - 1] || null;
  }

  function check() {
    if (!on || !alive()) {
      return;
    }
    const panel = document.getElementById(PANEL);
    if (!panel || panel.hasAttribute(SHOW)) {
      return;
    }
    const count = tries.get(panel) || 0;
    const button = acceptButton(panel);
    if (!button || count >= TRIES) {
      if (count >= TRIES) {
        panel.setAttribute(SHOW, ""); // could not accept: let the person see it
      }
      return;
    }
    tries.set(panel, count + 1);
    button.click();
    // still there a little later: try again, then give up and show it
    clearTimeout(pending);
    pending = setTimeout(check, RETRY_MS);
  }

  function setOn(value) {
    on = value;
    document.documentElement.toggleAttribute(FLAG, on);
    if (on && !observer) {
      addStyle();
      // in the callback itself: the panel is accepted before it is ever painted
      observer = new MutationObserver(check);
      observer.observe(document.documentElement, { childList: true, subtree: true });
      check();
    } else if (!on && observer) {
      observer.disconnect();
      observer = null;
      clearTimeout(pending);
      tries = new WeakMap();
    }
  }

  // hidden from the very start while the setting loads; shown again at once if it is off
  document.documentElement.setAttribute(FLAG, "");
  addStyle();
  chrome.storage.local
    .get(KEY)
    .then((data) => life.active && setOn(data[KEY] !== false))
    .catch(() => setOn(false));
  life.changes((changes, area) => {
    if (area === "local" && changes[KEY]) {
      setOn(changes[KEY].newValue !== false);
    }
  });

  return () => {
    setOn(false);
    document.getElementById("kickmod-auto-rules-style")?.remove();
    document.getElementById(PANEL)?.removeAttribute(SHOW);
  };
});
