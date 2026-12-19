/*
 * Runs in the page's own world. A live stream can only be rewound reliably through Kick's rewind
 * recording, which Kick's timeline switches to; this calls that timeline's own handler when
 * kick-player.js asks. It reads the player's position and nothing else.
 */
(() => {
  try {
    if (localStorage.getItem("kickmod:off") === "1") {
      return; // KickMod is switched off in the popup (see kick-runtime-gate.js)
    }
  } catch {
    /* no page storage (sandboxed frame): run as usual */
  }
  const REQUEST = "kickmod:kick-rewind";
  const TIMELINE = '[aria-label="Current video time"], [class~="group/seekbar"]';

  /** The properties of Kick's live timeline, from the React tree behind its element. */
  function timeline() {
    for (const element of document.querySelectorAll(TIMELINE)) {
      const key = Object.keys(element).find((name) => name.startsWith("__reactFiber$"));
      for (let fiber = key && element[key], depth = 0; fiber && depth < 30; fiber = fiber.return, depth += 1) {
        const props = fiber.memoizedProps;
        if (typeof props?.handleSeekbarClick === "function" && Number.isFinite(props.durationInMs)) {
          const kind = fiber.return?.memoizedProps?.currentVideoInformations?.type;
          return !kind || kind === "livestream" ? props : null; // a past broadcast needs no help
        }
      }
    }
    return null;
  }

  // cancelling the event tells the asking script that Kick took the request
  document.addEventListener(REQUEST, (event) => {
    let request;
    try {
      request = JSON.parse(event.detail);
    } catch {
      return;
    }
    const bar = timeline();
    if (!bar) {
      return; // no rewind on this stream
    }
    // "live" is the right end of the timeline; otherwise a spot this many seconds behind it
    const behind = request.live ? 0 : Number(request.behind);
    if (!Number.isFinite(behind) || behind < 0) {
      return;
    }
    bar.handleSeekbarClick(Math.max(0, Math.round(bar.durationInMs - behind * 1000)));
    event.preventDefault();
  });
})();
