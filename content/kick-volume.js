/*
 * Shift + mouse wheel over a player changes its volume, with a short "Volume: 65%" note.
 * Runs in every frame, because a dashboard may show the stream in Kick's embedded player.
 */
KickModRuntime.mount((life) => {
  const { setTimeout, clearTimeout, setInterval, clearInterval } = life;
  const SETTING_KEY = "kickmod:wheelVolume";
  const LANG_KEY = "kickmod:lang";
  const BOOST_KEY = "kickmod:volumeBoost";
  const REQUEST = "kickmod:volume-native";
  const audio = globalThis.KickModAudio;
  const silenced = new WeakSet();
  const boosted = new Map(); // Only players currently above unity.
  let allowBoost = true;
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
  let meter;
  let label;
  let cleanupTimer = 0;

  function videoAt(x, y) {
    return [...document.querySelectorAll("video")].find((video) => {
      const box = video.getBoundingClientRect();
      return box.width >= MIN_PLAYER_PX && x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;
    });
  }

  function armHide() {
    timers.forEach(clearTimeout);
    if (!note || meter.matches(":hover, :focus-visible")) return;
    timers = [
      setTimeout(() => {
        meter.style.pointerEvents = "none";
        note.style.opacity = "0";
      }, NOTE_MS),
      setTimeout(() => note.remove(), NOTE_MS + FADE_MS)
    ];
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
        "padding:8px 14px", "border-radius:12px", "white-space:nowrap",
        "display:grid", "justify-items:center", "gap:4px",
        'font:600 13px/18px -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif', "font-variant-numeric:tabular-nums",
        "color:#f4f6f8", "background:rgba(27,32,38,0.82)", "border:1px solid rgba(255,255,255,0.12)",
        "box-shadow:0 8px 24px rgba(0,0,0,0.35)", "backdrop-filter:saturate(140%) blur(16px)",
        `transition:opacity ${FADE_MS}ms ease,color 150ms ease`
      ].join(";");
      label = document.createElement("span");
      meter = document.createElement("input");
      meter.type = "range";
      meter.min = "0";
      meter.step = "1";
      meter.dir = "ltr";
      meter.style.cssText = "width:148px;margin:0;height:16px;cursor:pointer;pointer-events:auto;color:inherit;accent-color:currentColor";
      meter.addEventListener("input", () => adjust(target, meter.valueAsNumber));
      meter.addEventListener("pointerenter", () => timers.forEach(clearTimeout));
      meter.addEventListener("pointerleave", armHide);
      meter.addEventListener("blur", armHide);
      meter.addEventListener("keydown", (e) => {
        if (e.key === "Escape") meter.blur();
        e.stopPropagation();
      });
      // Keep the control out of the player's click-to-pause handler.
      for (const type of ["click", "dblclick", "pointerdown", "pointerup"]) {
        meter.addEventListener(type, (e) => e.stopPropagation());
      }
      meter.addEventListener("pointerup", () => meter.blur());
      note.append(label, meter);
    }
    // in fullscreen only what is inside the fullscreen element is visible
    const home = document.fullscreenElement || document.body;
    if (note.parentElement !== home) {
      home.appendChild(note);
    }
    const box = video.getBoundingClientRect();
    note.style.left = `${box.left + box.width / 2}px`;
    note.style.top = `${box.top + Math.max(16, box.height * 0.08)}px`;
    meter.style.pointerEvents = "auto";
    note.style.opacity = "1";
    label.textContent = KickModText.get(lang, "volume", { n: percent });
    note.style.color = percent > 100 ? (percent >= 150 ? "#f97316" : "#f59e0b") : "#53fc18";
    meter.setAttribute("aria-label", label.textContent);
    meter.max = allowBoost && audio.readable(video) ? "200" : "100";
    meter.value = String(percent);
    armHide();
  }

  function resetBoost(video) {
    if (!boosted.delete(video)) return;
    audio.boost(video, 100);
    if (!boosted.size) {
      clearInterval(cleanupTimer);
      cleanupTimer = 0;
    }
  }

  function adjust(video, requested) {
    if (!enabled || !video?.isConnected || !globalThis.chrome?.runtime?.id) return;
    const value = Math.max(0, Math.min(allowBoost ? 200 : 100, requested));
    const level = value > 100 ? audio.boost(video, value) : value;
    if (level > 100) {
      boosted.set(video, level);
      cleanupTimer ||= setInterval(() => {
        for (const player of boosted.keys()) {
          if (!player.isConnected || !globalThis.chrome?.runtime?.id) resetBoost(player);
        }
      }, 2000);
    } else {
      resetBoost(video);
    }
    const native = Math.min(level, 100);
    if (native === 0) silenced.add(video);
    else silenced.delete(video);
    if (native / 100 !== video.volume || video.muted !== (native === 0)) {
      video.dispatchEvent(new CustomEvent(REQUEST, { detail: native, bubbles: true }));
    }
    showNote(video, level);
  }

  // Kick's own slider, mute button or a source switch takes back control.
  life.listen(document, "volumechange", ({ target: video }) => {
    if (!video.muted && video.volume > 0) silenced.delete(video);
    if (video.muted || video.volume < 1) {
      resetBoost(video);
      if (video === target && note?.isConnected) showNote(video, video.muted ? 0 : Math.round(video.volume * 100));
    }
  }, true);
  life.listen(document, "emptied", (e) => resetBoost(e.target), true);
  function resetAll() {
    boosted.forEach((_, video) => resetBoost(video));
    if (target && note?.isConnected) {
      if (enabled && target.isConnected) showNote(target, target.muted ? 0 : Math.round(target.volume * 100));
      else note.remove();
    }
  }
  life.listen(window, "pagehide", resetAll);
  life.listen(document, "pointerdown", (event) => {
    if (note?.isConnected && !note.contains(event.target)) note.remove();
  }, true);
  globalThis.KickModPageState?.onChange((blocked) => { if (blocked) resetAll(); });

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
    const muted = video.muted || video.volume === 0;
    if (muted && delta > 0) {
      showNote(video, 0);
      return;
    }
    const from = muted && silenced.has(video) ? 0 : boosted.get(video) ?? Math.round(video.volume * 100);
    adjust(video, from + (delta < 0 ? STEP : -STEP));
  }
  // A non-passive wheel listener makes every scroll on the page wait for the main thread, so it
  // exists only while Shift is held (the only time it acts)
  let listening = false;
  function followShift(event) {
    if (event.shiftKey === listening) {
      return;
    }
    listening = event.shiftKey;
    if (listening) {
      // Wheel events alone may not unlock audio. Prepare on the Shift gesture.
      if (enabled && allowBoost && event.isTrusted && [...document.querySelectorAll("video")].some(audio.readable)) {
        audio.prepare();
      }
      life.listen(document, "wheel", onWheel, { capture: true, passive: false });
    } else {
      document.removeEventListener("wheel", onWheel, { capture: true });
    }
  }
  life.listen(window, "keydown", followShift, true);
  life.listen(window, "keyup", followShift, true);
  life.listen(window, "blur", () => followShift({ shiftKey: false }));

  chrome.storage.local
    .get([SETTING_KEY, BOOST_KEY, LANG_KEY])
    .then((data) => {
      if (!life.active) return;
      enabled = data[SETTING_KEY] === true;
      allowBoost = data[BOOST_KEY] !== false;
      lang = KickModText.language(data[LANG_KEY]);
    })
    .catch(() => {});
  life.changes((changes, area) => {
    if (area !== "local") {
      return;
    }
    if (changes[SETTING_KEY]) {
      enabled = changes[SETTING_KEY].newValue === true;
      if (!enabled) resetAll();
    }
    if (changes[BOOST_KEY]) {
      allowBoost = changes[BOOST_KEY].newValue !== false;
      if (!allowBoost) resetAll();
      else if (target && note?.isConnected) meter.max = audio.readable(target) ? "200" : "100";
    }
    if (changes[LANG_KEY]) {
      lang = KickModText.language(changes[LANG_KEY].newValue);
    }
  });

  return () => {
    enabled = false;
    resetAll();
    note?.remove();
  };
});
