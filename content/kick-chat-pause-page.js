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
  const FREEZE = "kickmod:freeze-chat";
  const THAW = "kickmod:thaw-chat";
  const METHODS = ["scrollTo", "scroll", "scrollBy"];
  const BOTTOM_PX = 10; // what Kick itself counts as the bottom
  const LEAVE_MS = 1000; // longest wait for Kick's button to animate away

  let returning = null; // { frame, chat } while Kick's button is leaving after a release
  let scrolledUp = null; // the wheel listener of the current hold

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

  document.addEventListener(
    FREEZE,
    (event) => {
      const chat = event.target;
      const native = Object.getOwnPropertyDescriptor(Element.prototype, "scrollTop");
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
      chat.removeEventListener("wheel", scrolledUp);
      kickPause(chat)?.setIsPaused(false);
      showWhenGone(chat);
    },
    true
  );
})();
