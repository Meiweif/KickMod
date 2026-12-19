/*
 * Runs in the page's own world. While kick-chat-pause.js has the chat frozen:
 *  - Kick is told the chat is paused. Unpaused it keeps only its newest 300 messages and deletes
 *    older ones, including, in a fast chat, the very message being held; paused it keeps 1500.
 *    Its "paused for scrolling" button is kept out of sight, since our own label says it already,
 *    unless you scrolled up yourself.
 *  - Kick's attempts to scroll are ignored; correcting them afterwards would show for a frame.
 * The user's wheel and the extension's own corrections are not affected.
 */
(() => {
  try {
    if (localStorage.getItem("kickmod:off") === "1") {
      return; // KickMod is switched off in the popup (see kick-runtime-gate.js)
    }
  } catch {
    /* no page storage (sandboxed frame): run as usual */
  }
  const FREEZE = "kickmod:freeze-chat";
  const THAW = "kickmod:thaw-chat";
  const METHODS = ["scrollTo", "scroll", "scrollBy"];
  const BOTTOM_PX = 10; // what Kick itself counts as the bottom
  const LEAVE_MS = 1000; // longest wait for Kick's button to animate away
  const SETTLE_MS = 200; // how long after a release with nothing new Kick may not scroll

  let returning = null; // { frame, chat } while Kick's button is leaving after a release
  let scrolledUp = null; // the wheel listener of the current hold
  const frozen = new WeakSet(); // lists held by Alt right now: only these may carry our overrides

  /** The pause state of the list and its switch, from the React component that owns them. */
  function kickPause(chat) {
    const key = Object.keys(chat).find((name) => name.startsWith("__reactFiber$"));
    for (let fiber = key && chat[key], depth = 0; fiber && depth < 10; fiber = fiber.return, depth += 1) {
      const props = fiber.memoizedProps;
      if (typeof props?.setIsPaused === "function" && "isPaused" in props) {
        return props;
      }
    }
    return null;
  }

  /** The strip right after the list is where Kick floats its button. */
  function showIndicators(chat, show) {
    const strip = chat.nextElementSibling;
    if (show) {
      strip?.style.removeProperty("visibility");
    } else {
      strip?.style.setProperty("visibility", "hidden", "important");
    }
  }

  function stopReturning() {
    if (returning) {
      cancelAnimationFrame(returning.frame);
      returning = null;
    }
  }

  let held = null; // { top, height, client } of the list when it was frozen
  let endSettling = null;

  /**
   * Un-pausing makes Kick scroll to its newest line. When there is none new, that only moves a list
   * resting a few pixels short of its end, so it is ignored until a message arrives or for a moment.
   */
  function holdWhileSettling(chat, height) {
    const before = Object.getOwnPropertyDescriptor(chat, "scrollTo");
    const end = () => {
      clearTimeout(timer);
      endSettling = null;
      if (Object.getOwnPropertyDescriptor(chat, "scrollTo")?.value !== guard) {
        return;
      }
      if (before) {
        Object.defineProperty(chat, "scrollTo", before);
      } else {
        delete chat.scrollTo;
      }
    };
    const guard = (...args) => {
      if (chat.scrollHeight !== height) {
        end();
        chat.scrollTo(...args);
      }
    };
    Object.defineProperty(chat, "scrollTo", { configurable: true, writable: true, value: guard });
    const timer = setTimeout(end, SETTLE_MS);
    endSettling = end;
  }

  /** Show the strip again only once the button in it has gone, or it would flash on release. */
  function showWhenGone(chat) {
    const since = performance.now();
    const check = () => {
      if (chat.nextElementSibling?.querySelector("button") && performance.now() - since < LEAVE_MS) {
        returning = { chat, frame: requestAnimationFrame(check) };
        return;
      }
      returning = null;
      showIndicators(chat, true);
    };
    returning = { chat, frame: requestAnimationFrame(check) };
  }

  /*
   * Kick's chat is a virtual list (TanStack Virtual): each row is placed with translateY from the
   * height it measured for that row. If a row grows and the new height is not measured (it was seen
   * in moderators' fast chats while scrolling), its text runs over the next rows. After scrolling
   * settles the visible rows are checked; where one overlaps the next, Kick's own list is asked to
   * measure them again, which puts every row back in its place. Nothing is changed otherwise.
   */
  const ROW = "[data-index]";
  const REPAIR_MS = 150;
  const OVERLAP_PX = 2;
  let repairTimer = 0;

  /** Kick's virtualizer instance, from the React hooks of the list or the component around it. */
  function virtualizerOf(chat) {
    const key = Object.keys(chat).find((name) => name.startsWith("__reactFiber$"));
    for (let fiber = key && chat[key], depth = 0; fiber && depth < 6; fiber = fiber.return, depth += 1) {
      for (let hook = fiber.memoizedState, count = 0; hook && count < 60; hook = hook.next, count += 1) {
        const value = hook.memoizedState;
        for (const candidate of [value, value?.current]) {
          if (candidate && typeof candidate.measureElement === "function" && "measurementsCache" in candidate) {
            return candidate;
          }
        }
      }
    }
    return null;
  }

  function overlapping(chat) {
    const rows = [...chat.querySelectorAll(`:scope > * > ${ROW}, :scope > ${ROW}`)];
    if (rows.length < 2) {
      return null;
    }
    const placed = rows
      .map((row) => ({ row, index: Number(row.dataset.index), box: row.getBoundingClientRect() }))
      .sort((a, b) => a.index - b.index);
    for (let i = 1; i < placed.length; i += 1) {
      const above = placed[i - 1];
      const below = placed[i];
      if (below.index === above.index + 1 && above.box.bottom - below.box.top > OVERLAP_PX) {
        return rows;
      }
    }
    return null;
  }

  function repairRows(chat) {
    // our Alt hold ended without its release reaching here: give the list back to Kick
    if (!frozen.has(chat) && Object.prototype.hasOwnProperty.call(chat, "scrollTop")) {
      ["scrollTop", ...METHODS].forEach((name) => delete chat[name]);
    }
    const rows = chat.isConnected && overlapping(chat);
    if (!rows) {
      return;
    }
    const virtualizer = virtualizerOf(chat);
    rows.forEach((row) => virtualizer?.measureElement(row));
  }

  document.addEventListener(
    "scroll",
    (event) => {
      const chat = event.target;
      if (chat instanceof Element && chat.id === "chatroom-messages") {
        clearTimeout(repairTimer);
        repairTimer = setTimeout(() => repairRows(chat), REPAIR_MS);
      }
    },
    { capture: true, passive: true }
  );

  document.addEventListener(
    FREEZE,
    (event) => {
      const chat = event.target;
      const native = Object.getOwnPropertyDescriptor(Element.prototype, "scrollTop");
      endSettling?.();
      held = { top: native.get.call(chat), height: chat.scrollHeight, client: chat.clientHeight };
      // stops a smooth scroll that is still running, from releasing Alt a moment ago
      Element.prototype.scrollTo.call(chat, { top: native.get.call(chat), behavior: "instant" });
      const again = returning?.chat === chat; // Alt again while the last release is finishing
      stopReturning();
      const kick = kickPause(chat);
      // already paused and away from the bottom: you scrolled up yourself, so Kick's button stays
      const byHand = !again && kick?.isPaused && chat.scrollHeight - native.get.call(chat) - chat.clientHeight > BOTTOM_PX;
      showIndicators(chat, Boolean(byHand));
      scrolledUp = (wheel) => wheel.deltaY < 0 && showIndicators(chat, true);
      chat.addEventListener("wheel", scrolledUp, { passive: true });
      kick?.setIsPaused(true);
      frozen.add(chat);
      Object.defineProperty(chat, "scrollTop", {
        configurable: true,
        get() {
          return native.get.call(this);
        },
        set() {}
      });
      METHODS.forEach((name) => {
        Object.defineProperty(chat, name, { configurable: true, writable: true, value() {} });
      });
    },
    true
  );

  // you scrolled up yourself (kick-chat-flow-page.js): Kick's button must be there at once
  document.addEventListener(
    "kickmod:hand-scroll",
    (event) => {
      stopReturning();
      showIndicators(event.target, true);
    },
    true
  );

  document.addEventListener(
    THAW,
    (event) => {
      // removing the own properties uncovers the normal ones again
      ["scrollTop", ...METHODS].forEach((name) => delete event.target[name]);
      const chat = event.target;
      frozen.delete(chat);
      queueMicrotask(() => repairRows(chat));
      chat.removeEventListener("wheel", scrolledUp);
      const still =
        held &&
        held.height - held.top - held.client < BOTTOM_PX &&
        Math.abs(chat.scrollTop - held.top) < 1 &&
        chat.scrollHeight === held.height &&
        chat.clientHeight === held.client;
      if (still) {
        // queued before React's own work, and after the other listeners of this event
        const { height } = held;
        queueMicrotask(() => holdWhileSettling(chat, height));
      }
      kickPause(chat)?.setIsPaused(false);
      showWhenGone(chat);
    },
    true
  );
})();
