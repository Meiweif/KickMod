/*
 * Runs in the page's own world. Changes the player's volume when kick-volume.js asks. Setting the
 * <video> alone does not last: Kick's player puts its own volume back. So the player object behind
 * the video is told, and Kick's volume slider too when it is on screen, so its saved volume follows.
 */
(() => {
  try {
    if (localStorage.getItem("kickmod:off") === "1") {
      return; // KickMod is switched off in the popup (see kick-runtime-gate.js)
    }
  } catch {
    /* no page storage (sandboxed frame): run as usual */
  }
  const REQUEST = "kickmod:volume-step";
  const REPLY = "kickmod:volume-set";
  const SLIDER = '[role="slider"][aria-label="Volume"]';
  const silenced = new WeakSet(); // videos we turned all the way down
  const players = new WeakMap(); // video -> Kick's player object

  const reactKey = (element) => Object.keys(element).find((name) => name.startsWith("__reactFiber$"));

  const drives = (candidate, video) => {
    try {
      return (
        typeof candidate?.setVolume === "function" &&
        typeof candidate.setMuted === "function" &&
        candidate.getHTMLVideoElement?.() === video
      );
    } catch {
      return false;
    }
  };

  /** The player object that plays into this video, found among what React's components hold. */
  function playerFor(video) {
    const known = players.get(video);
    if (known && drives(known, video)) {
      return known;
    }
    let element = video;
    while (element && !reactKey(element)) {
      element = element.parentElement;
    }
    let root = element?.[reactKey(element)];
    while (root?.return) {
      root = root.return;
    }
    root = root?.stateNode?.current || root;
    const stack = root ? [root] : [];
    while (stack.length) {
      const fiber = stack.pop();
      for (let hook = fiber.memoizedState, i = 0; hook && typeof hook === "object" && "next" in hook && i < 80; hook = hook.next, i += 1) {
        const value = hook.memoizedState;
        const found = [value, value?.current].find((candidate) => drives(candidate, video));
        if (found) {
          players.set(video, found);
          return found;
        }
      }
      if (fiber.child) {
        stack.push(fiber.child);
      }
      if (fiber.sibling) {
        stack.push(fiber.sibling);
      }
    }
    return null;
  }

  /** The change handler of the volume slider that belongs to this video, if it is on screen. */
  function slider(video) {
    const box = video.getBoundingClientRect();
    for (const thumb of document.querySelectorAll(SLIDER)) {
      // a page may hold more than one player: the slider must sit under this video
      const bar = thumb.closest(".z-controls")?.getBoundingClientRect();
      if (bar && (bar.right < box.left || bar.left > box.right || bar.top > box.bottom + 80 || bar.bottom < box.top)) {
        continue;
      }
      const key = reactKey(thumb);
      for (let fiber = key && thumb[key], depth = 0; fiber && depth < 60; fiber = fiber.return, depth += 1) {
        const props = fiber.memoizedProps;
        if (typeof props?.onValueChange === "function" && props.max === 100) {
          return props.onValueChange;
        }
      }
    }
    return null;
  }

  document.addEventListener(
    REQUEST,
    (event) => {
      const video = event.target;
      if (!(video instanceof HTMLVideoElement)) {
        return;
      }
      const step = Number(event.detail);
      const player = playerFor(video);
      const target = player || {
        setVolume: (value) => (video.volume = value),
        setMuted: (value) => (video.muted = value)
      };
      const muted = video.muted || video.volume === 0;
      // scrolling down while muted changes nothing
      if (muted && step < 0) {
        document.dispatchEvent(new CustomEvent(REPLY, { detail: 0 }));
        return;
      }
      const from = muted && silenced.has(video) ? 0 : Math.round(video.volume * 100);
      const to = Math.min(100, Math.max(0, from + step));
      if (to > 0) {
        target.setVolume(to / 100);
        target.setMuted(false);
        video.muted = false; // a muted autoplay is held on the element itself
        silenced.delete(video);
      } else {
        target.setMuted(true);
        silenced.add(video);
      }
      slider(video)?.([to]);
      document.dispatchEvent(new CustomEvent(REPLY, { detail: to }));
    },
    true
  );
})();
