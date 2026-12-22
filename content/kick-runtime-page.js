/* MAIN has no extension APIs. The isolated runtime publishes just its on/off
 * state, including in player frames. Never accept commands or settings here. */
(() => {
  const modules = [];
  let session;

  function mount(start) {
    modules.push(start);
    if (session) session.start(start);
  }

  function sync() {
    const active = document.documentElement?.hasAttribute("data-km-active");
    if (Boolean(session) === active) return;
    if (!active) {
      session?.stop();
      session = null;
      return;
    }
    const controller = new AbortController();
    const { signal } = controller;
    const cleanups = [];
    function listen(target, type, fn, options) {
      const opts = typeof options === "boolean" ? { capture: options } : options;
      target?.addEventListener(type, fn, { ...opts, signal });
    }
    session = {
      start(init) {
        try {
          const dispose = init({ listen, signal });
          if (typeof dispose === "function") cleanups.push(dispose);
        } catch (error) { console.error("KickMod page startup", error); }
      },
      stop() {
        controller.abort();
        for (const dispose of cleanups.splice(0).reverse()) {
          try { dispose(); } catch (error) { console.error("KickMod page cleanup", error); }
        }
      }
    };
    modules.forEach(session.start);
  }

  Object.defineProperty(window, "KickModPageRuntime", { value: Object.freeze({ mount }) });
  document.addEventListener("kickmod:runtime", sync);
  sync();
})();
