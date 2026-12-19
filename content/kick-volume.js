/*
 * Shift + mouse wheel over a player changes its volume, with a short "Volume: 65%" note.
 * Runs in every frame, because a dashboard may show the stream in Kick's embedded player.
 */
(() => {
  try {
    if (localStorage.getItem("kickmod:off") === "1") {
      return; // KickMod is switched off in the popup (see kick-runtime-gate.js)
    }
  } catch {
    /* no page storage (sandboxed frame): run as usual */
  }
  const SETTING_KEY = "kickmod:wheelVolume";
  const LANG_KEY = "kickmod:lang";
  const REQUEST = "kickmod:volume-step";
  const REPLY = "kickmod:volume-set";
  const STEP = 5;
  const NOTCH_PX = 50; // a mouse notch is at least this; a touchpad sends many smaller moves
  const MIN_PLAYER_PX = 200; // ignores thumbnails and previews
  const NOTE_MS = 1000;
  const FADE_MS = 250;

  let enabled = false;
  let lang = "en";
  let travelled = 0;
  let target = null; // the video being adjusted
  let note = null;
  let timers = [];

  function videoAt(x, y) {
    return [...document.querySelectorAll("video")].find((video) => {
      const box = video.getBoundingClientRect();
      return box.width >= MIN_PLAYER_PX && x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;
    });
  }

  function showNote(video, percent) {
    timers.forEach(clearTimeout);
    if (!note) {
      note = document.createElement("div");
      note.setAttribute("data-kickmod-volume", "");
      note.setAttribute("role", "status");
      note.dir = "auto";
      note.style.cssText = [
        "position:fixed", "z-index:2147483647", "transform:translateX(-50%)", "pointer-events:none",
        "padding:7px 14px", "border-radius:9999px", "white-space:nowrap",
        'font:600 13px/18px -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif', "font-variant-numeric:tabular-nums",
        "color:#f4f6f8", "background:rgba(27,32,38,0.82)", "border:1px solid rgba(255,255,255,0.12)",
        "box-shadow:0 8px 24px rgba(0,0,0,0.35)", "backdrop-filter:saturate(140%) blur(16px)",
        `transition:opacity ${FADE_MS}ms ease`
      ].join(";");
    }
    // in fullscreen only what is inside the fullscreen element is visible
    const home = document.fullscreenElement || document.body;
    if (note.parentElement !== home) {
      home.appendChild(note);
    }
    const box = video.getBoundingClientRect();
    note.style.left = `${box.left + box.width / 2}px`;
    note.style.top = `${box.top + Math.max(16, box.height * 0.08)}px`;
    note.style.opacity = "1";
    note.textContent = KickModText.get(lang, "volume", { n: percent });
    timers = [
      setTimeout(() => (note.style.opacity = "0"), NOTE_MS),
      setTimeout(() => note.remove(), NOTE_MS + FADE_MS)
    ];
  }

  function onWheel(event) {
    if (!enabled || !event.shiftKey || event.ctrlKey || !globalThis.chrome?.runtime?.id) {
      return;
    }
    const video = videoAt(event.clientX, event.clientY);
    if (!video) {
      return;
    }
    event.preventDefault(); // neither the page nor the player scrolls
    event.stopPropagation();
    // with Shift held the browser may report the wheel as sideways movement
    const delta = event.deltaY || event.deltaX;
    travelled = Math.sign(delta) === Math.sign(travelled) ? travelled + delta : delta;
    if (Math.abs(travelled) < NOTCH_PX) {
      return;
    }
    travelled = 0;
    target = video;
    video.dispatchEvent(new CustomEvent(REQUEST, { detail: delta < 0 ? STEP : -STEP, bubbles: true }));
  }

  document.addEventListener(REPLY, (event) => {
    if (target) {
      showNote(target, event.detail);
    }
  });
  // A non-passive wheel listener makes every scroll on the page wait for the main thread, so it
  // exists only while Shift is held (the only time it acts)
  let listening = false;
  function followShift(event) {
    if (event.shiftKey === listening) {
      return;
    }
    listening = event.shiftKey;
    if (listening) {
      document.addEventListener("wheel", onWheel, { capture: true, passive: false });
    } else {
      document.removeEventListener("wheel", onWheel, { capture: true });
    }
  }
  window.addEventListener("keydown", followShift, true);
  window.addEventListener("keyup", followShift, true);
  window.addEventListener("blur", () => followShift({ shiftKey: false }));

  chrome.storage.local
    .get([SETTING_KEY, LANG_KEY])
    .then((data) => {
      enabled = data[SETTING_KEY] === true;
      lang = KickModText.language(data[LANG_KEY]);
    })
    .catch(() => {});
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local") {
      return;
    }
    if (changes[SETTING_KEY]) {
      enabled = changes[SETTING_KEY].newValue === true;
    }
    if (changes[LANG_KEY]) {
      lang = KickModText.language(changes[LANG_KEY].newValue);
    }
  });
})();
