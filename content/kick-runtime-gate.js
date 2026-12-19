/*
 * The popup's master switch ("kickmod:enabled", on unless set to false).
 *
 * Content scripts are declared in the manifest, so the browser always injects them; each one
 * first checks a synchronous flag and returns at once while KickMod is off. chrome.storage is
 * asynchronous and unreachable from page-world scripts, so this script keeps a copy of the
 * switch in the site's localStorage ("kickmod:off" = "1"), which every script can read at once.
 *
 * When the switch changes, the copy is updated and the Kick tab reloads, so every module starts
 * or stays idle from a clean page. If the copy was stale when the page opened (changed while the
 * tab was closed), it is fixed and the page reloads once.
 *
 * This script is never switched off itself: it is what turns KickMod back on.
 */
(() => {
  const KEY = "kickmod:enabled";
  const MIRROR = "kickmod:off";
  const top = window.top === window;

  const alive = () => Boolean(globalThis.chrome?.runtime?.id);

  function mirrored() {
    try {
      return localStorage.getItem(MIRROR) === "1";
    } catch {
      return false;
    }
  }

  /** Write the copy; returns whether it changed. */
  function mirror(off) {
    try {
      if (mirrored() === off) {
        return false;
      }
      if (off) {
        localStorage.setItem(MIRROR, "1");
      } else {
        localStorage.removeItem(MIRROR);
      }
      return true;
    } catch {
      return false; // no storage here: scripts run as usual, nothing to reload for
    }
  }

  if (!alive()) {
    return;
  }

  chrome.storage.local
    .get(KEY)
    .then((data) => {
      if (mirror(data[KEY] === false) && top) {
        location.reload();
      }
    })
    .catch(() => {});

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local" || !changes[KEY] || !alive()) {
      return;
    }
    if (mirror(changes[KEY].newValue === false) && top) {
      location.reload();
    }
  });
})();
