/* Manifest scripts register once in their frame. An enabled period owns its
 * listeners and scheduled work. Stop dependents before their providers, then
 * mount a fresh set from the saved preferences when the switch comes back on. */
(() => {
  const KEY = "kickmod:enabled";
  const modules = [];
  let session = null;
  let revision = 0;

  function createSession() {
    const controller = new AbortController();
    const cleanups = [];
    const exports = [];
    const timers = new Set();
    const frames = new Set();
    const { signal } = controller;

    function subscribe(event, listener) {
      if (signal.aborted) return;
      event.addListener(listener);
      cleanups.push(() => event.removeListener(listener));
    }

    function cancelTimer(id) {
      // Timeouts and intervals share a single ID space within a frame.
      if (timers.delete(id)) clearTimeout(id);
    }

    const life = {
      signal,
      get active() { return !signal.aborted; },
      provide(name, value) {
        globalThis[name] = value;
        exports.push(name);
      },
      listen(target, type, listener, options) {
        const opts = typeof options === "boolean" ? { capture: options } : options;
        target?.addEventListener(type, listener, { ...opts, signal });
      },
      changes: (fn) => subscribe(chrome.storage.onChanged, fn),
      messages: (fn) => subscribe(chrome.runtime.onMessage, fn),
      setTimeout(fn, ms, ...args) {
        if (signal.aborted) return 0;
        const id = setTimeout(() => {
          timers.delete(id);
          if (!signal.aborted) fn(...args);
        }, ms);
        timers.add(id);
        return id;
      },
      setInterval(fn, ms, ...args) {
        if (signal.aborted) return 0;
        const id = setInterval(fn, ms, ...args);
        timers.add(id);
        return id;
      },
      clearInterval: cancelTimer,
      clearTimeout: cancelTimer,
      requestAnimationFrame(fn) {
        if (signal.aborted) return 0;
        const id = requestAnimationFrame((time) => {
          frames.delete(id);
          if (!signal.aborted) fn(time);
        });
        frames.add(id);
        return id;
      },
      cancelAnimationFrame(id) {
        if (frames.delete(id)) cancelAnimationFrame(id);
      }
    };

    return {
      start(init) {
        try {
          const dispose = init(life);
          if (typeof dispose === "function") cleanups.push(dispose);
        } catch (error) {
          console.error("KickMod startup", error);
        }
      },
      stop() {
        controller.abort();
        timers.forEach((id) => clearTimeout(id));
        frames.forEach((id) => cancelAnimationFrame(id));
        timers.clear();
        frames.clear();
        // A pending browser request can still own one callback. Drop its
        // references to the other modules as soon as cleanup completes.
        for (const dispose of cleanups.splice(0).reverse()) {
          try { dispose(); } catch (error) { console.error("KickMod cleanup", error); }
        }
        for (const name of exports.splice(0)) delete globalThis[name];
      }
    };
  }

  function apply(enabled) {
    if (enabled === Boolean(session)) return;
    if (!document.documentElement) {
      document.addEventListener("readystatechange", read, { once: true });
      return;
    }
    if (!enabled) {
      session.stop();
      session = null;
    }
    // MAIN-world bridges have no storage access. They stay installed once
    // per document so existing Kick players and sockets can be reused.
    document.documentElement.toggleAttribute("data-km-active", enabled);
    document.dispatchEvent(new Event("kickmod:runtime"));
    if (enabled) {
      session = createSession();
      modules.forEach(session.start);
    }
  }

  globalThis.KickModRuntime = {
    mount(init) {
      modules.push(init);
      session?.start(init);
    }
  };

  function read() {
    const stamp = ++revision;
    chrome.storage.local.get(KEY).then((data) => {
      if (stamp === revision) apply(data[KEY] !== false);
    }).catch(() => {});
  }

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local" || !changes[KEY]) return;
    revision++;
    apply(changes[KEY].newValue !== false);
  });
  window.addEventListener("pageshow", (event) => {
    if (event.persisted && chrome.runtime?.id) read();
  });
  read();
})();
