/* Hands the popup's quick-timeout duration and default ban and timeout reasons to kick-timeout-page.js through attributes. */
(() => {
  try {
    if (localStorage.getItem("kickmod:off") === "1") {
      return; // KickMod is switched off in the popup (see kick-runtime-gate.js)
    }
  } catch {
    /* no page storage (sandboxed frame): run as usual */
  }
  const SETTINGS = {
    "kickmod:quickTimeout": {
      attr: "data-km-quick-timeout",
      // null: Kick's own duration
      read: (minutes) => (Number.isInteger(minutes) && minutes >= 1 ? String(minutes) : null)
    },
    "kickmod:banReason": {
      attr: "data-km-ban-reason",
      // null: Kick's request stays as it is
      read: (reason) => (typeof reason === "string" && reason.trim() ? reason.trim() : null)
    },
    "kickmod:timeoutReason": {
      attr: "data-km-timeout-reason",
      read: (reason) => (typeof reason === "string" && reason.trim() ? reason.trim() : null)
    }
  };
  const KEYS = Object.keys(SETTINGS);

  function apply(key, value) {
    const { attr, read } = SETTINGS[key];
    const text = read(value);
    if (text === null) {
      document.documentElement.removeAttribute(attr);
    } else {
      document.documentElement.setAttribute(attr, text);
    }
  }

  chrome.storage.local
    .get(KEYS)
    .then((data) => KEYS.forEach((key) => apply(key, data[key])))
    .catch(() => {});
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local") {
      KEYS.filter((key) => changes[key]).forEach((key) => apply(key, changes[key].newValue));
    }
  });
})();
