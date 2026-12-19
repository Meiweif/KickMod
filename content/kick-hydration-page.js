/*
 * Runs in the page's own world. Tells content scripts whether React has finished hydrating a part
 * of Kick's server markup. A node added inside React's tree (the top bar, say) before React has
 * hydrated it is React error #418, and React then throws the server markup away and renders the
 * whole page again. Content scripts cannot see React's properties on the page's elements, so they
 * fire "kickmod:hydration-ask" at an element; cancelling the event answers that the element and
 * its parent are hydrated and committed. It reads React's tree and changes nothing.
 */
(() => {
  try {
    if (localStorage.getItem("kickmod:off") === "1") {
      return; // KickMod is switched off in the popup (see kick-runtime-gate.js)
    }
  } catch {
    /* no page storage (sandboxed frame): run as usual */
  }
  const ASK = "kickmod:hydration-ask";

  /** Whether this fiber belongs to the tree React has committed (not one still being rendered). */
  function inCurrentTree(fiber) {
    let top = fiber;
    for (let depth = 0; top?.return && depth < 2000; depth += 1) {
      top = top.return;
    }
    return top?.tag === 3 && top.stateNode?.current === top; // 3: the root
  }

  /** React has hydrated this element and committed it (an element it has not reached has no fiber). */
  function hydrated(element) {
    const key = element && Object.keys(element).find((name) => name.startsWith("__reactFiber$"));
    const fiber = key && element[key];
    return Boolean(fiber && (inCurrentTree(fiber) || (fiber.alternate && inCurrentTree(fiber.alternate))));
  }

  // capture: the asking event does not bubble, so the page's own handlers never see it
  document.addEventListener(
    ASK,
    (event) => {
      const element = event.target;
      if (element instanceof Element && hydrated(element) && hydrated(element.parentElement)) {
        event.preventDefault();
      }
    },
    true
  );
})();
