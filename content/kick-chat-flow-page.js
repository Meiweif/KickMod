/*
 * Runs in the page's own world. Whenever you scroll the chat up yourself, Kick is told to pause,
 * so its "paused for scrolling" button is there to bring you back, however you scrolled and
 * whatever the switch below says.
 *
 * "Smoothness - by chat speed": messages still appear at once; only the scroll that follows them
 * glides, gently when the chat is slow and faster the more is coming in, never more than three
 * quarters of the chat's height behind.
 *
 * With "Hide 'N new messages' button" on, the chat also keeps flowing
 * under the pointer. Kick would otherwise hold it back two ways: the pointer entering the box
 * around the message list queues new messages ("N new messages"), and any scroll event on the list
 * while the pointer is over it, even Kick's own, can pause it. The first handler is switched off
 * and the second only hears about scrolling you did. React looks its handlers up on the element at
 * each event, so only that lookup is changed, and switching the option off restores Kick at once.
 */
(() => {
  const FLAG = "data-km-hide-newmessages"; // set on <html> by kick-declutter.js
  const SMOOTH = "data-km-smooth"; // the glide level 1-10, set while the option is on
  // how long a single new line takes to settle (to 90%), by level
  const GLIDE_MS = [0, 100, 150, 200, 250, 310, 380, 460, 550, 660, 780];
  const SETTLE = 2.3; // time constants to reach 90%
  const BUSY_PX_S = 150; // inflow at which the glide is twice as quick
  const LAG_SHARE = 0.75; // the most the chat may trail its newest line, of its own height
  const nativeScrollTop = Object.getOwnPropertyDescriptor(Element.prototype, "scrollTop");
  const nativeScrollTo = Element.prototype.scrollTo;
  const CHAT = "chatroom-messages";
  const BOTTOM_PX = 10; // what Kick itself counts as the bottom
  const INTENT_MS = 1000; // how long a wheel turn or key press explains the scrolling after it
  const SCROLL_KEYS = new Set(["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "]);
  const UP_KEYS = new Set(["ArrowUp", "PageUp", "Home"]);

  const patched = new WeakMap(); // element -> its current React props
  const MAX_UP = 4; // how far above the list its hover box may be
  let intentAt = -Infinity;
  let upAt = -Infinity; // the last wheel turn or key press upwards
  let dragging = false; // the scrollbar, a finger or the middle button is held
  let altPaused = false; // our own Alt pause: Kick is paused and must stay so until released
  let wasOn = false;
  let handPaused = false; // you scrolled up and the chat is held until you reach the bottom or press Kick's button
  let frame = 0;
  let active = false; // on a channel, popout or stream / moderator dashboard page: nowhere else is touched

  // first path segments on kick.com that are not channels (Home has a chat of its own)
  const NOT_CHANNELS = new Set([
    "browse", "following", "categories", "category", "search", "settings", "dashboard",
    "subscriptions", "transactions", "clips", "videos", "auth", "login", "signup", "wallet",
    "drops", "events", "about", "help", "terms-of-service", "privacy-policy", "community-guidelines"
  ]);
  function routeOk() {
    const [first = "", second] = location.pathname.split("/").filter(Boolean);
    if (location.hostname === "dashboard.kick.com") {
      return (first === "stream" && !second) || (first === "moderator" && Boolean(second));
    }
    return first !== "" && !NOT_CHANNELS.has(first.toLowerCase());
  }

  // Kick's "Thread" drawer re-uses the chat list, id and all, and can come first on the page:
  // its list sits right under a titled panel, the chat's own does not
  const isThreadList = (list) =>
    Boolean(list.parentElement?.classList.contains("flex-1") && list.parentElement.parentElement?.querySelector(":scope > div > h2"));
  const chatLists = () => [...document.querySelectorAll(`[id="${CHAT}"]`)];
  const mainChat = () => (active ? chatLists().find((list) => !isThreadList(list)) || null : null);

  const on = () => document.documentElement.hasAttribute(FLAG);
  const inChat = (target) => target instanceof Node && Boolean(mainChat()?.contains(target));
  const atBottom = (chat) => chat.scrollHeight - chat.scrollTop - chat.clientHeight < BOTTOM_PX;
  const userScrolled = () => dragging || performance.now() - intentAt < INTENT_MS;
  const nothing = () => {};
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const level = () => (!active || reduceMotion.matches ? 0 : Number(document.documentElement.getAttribute(SMOOTH)) || 0);

  // ---------- the glide ----------
  const GLIDING = Symbol("kickmod glide");
  let glide = null; // { chat, pos, target, last, raf, arrivals: [[time, px]] }

  function stopGlide() {
    if (glide) {
      cancelAnimationFrame(glide.raf);
      glide = null;
    }
  }

  function glideStep(now) {
    const g = glide;
    if (!g) {
      return;
    }
    if (!g.chat.isConnected || altPaused || !level()) {
      stopGlide();
      return;
    }
    const actual = nativeScrollTop.get.call(g.chat);
    if (actual > g.pos + 1) {
      g.pos = actual; // the wheel's own momentum got ahead: follow it, never pull back
    }
    const dt = Math.min(64, Math.max(0, now - g.last)) / 1000; // seconds
    g.last = now;
    while (g.arrivals.length && g.arrivals[0][0] < now - 2000) {
      g.arrivals.shift();
    }
    const inflow = g.arrivals.reduce((sum, [, px]) => sum + px, 0) / 2; // px of new lines per second
    const tau = GLIDE_MS[level()] / 1000 / SETTLE / (1 + inflow / BUSY_PX_S);
    const cap = g.chat.clientHeight * LAG_SHARE;
    let lag = g.target - g.pos;
    if (lag > cap) {
      g.pos = g.target - cap; // far behind: catch up at once to the limit
      lag = cap;
    }
    g.pos += lag * (1 - Math.exp(-dt / tau)); // eases in towards the place; never past it, never back
    if (g.target - g.pos < 0.5) {
      g.pos = g.target;
    }
    const ratio = devicePixelRatio || 1;
    nativeScrollTop.set.call(g.chat, Math.round(g.pos * ratio) / ratio); // whole screen pixels: crisp text
    if (g.pos >= g.target) {
      glide = null;
    } else {
      g.raf = requestAnimationFrame(glideStep);
    }
  }

  function glideTo(chat, target) {
    const now = performance.now();
    if (!glide || glide.chat !== chat) {
      stopGlide();
      glide = { chat, pos: nativeScrollTop.get.call(chat), target, last: now, raf: 0, arrivals: [] };
    }
    if (target > glide.target || !glide.arrivals.length) {
      glide.arrivals.push([now, Math.max(0, target - Math.max(glide.target, glide.pos - 1))]);
      glide.target = Math.max(glide.target, target);
    }
    if (!glide.raf) {
      glide.raf = requestAnimationFrame(glideStep);
    }
  }

  /** What Kick calls to keep the list on its newest line: here it glides. Everything else is Kick's. */
  function glidingScrollTo(chat, args) {
    const top = typeof args[0] === "object" ? args[0]?.top : args[1];
    const now = nativeScrollTop.get.call(chat);
    const follows =
      level() &&
      !altPaused &&
      typeof top === "number" &&
      top > now + 0.5 &&
      // Kick's own follow-the-newest call names its behavior; the list's size corrections do not
      ["auto", "smooth"].includes(args[0]?.behavior) &&
      top - now <= chat.clientHeight; // a long way (resuming after a pause) is not a glide
    if (follows) {
      // paused by hand, but Kick's React state may not have caught up yet: its follow-the-newest call would glide the list back down against the hand
      if (handPaused) {
        stopGlide();
        return;
      }
      glideTo(chat, top);
      return;
    }
    stopGlide();
    nativeScrollTo.apply(chat, args); // exactly as called: one more argument would change the overload
  }

  function syncGlide(chat) {
    const own = Object.getOwnPropertyDescriptor(chat, "scrollTo")?.value;
    const mine = Boolean(own?.[GLIDING]);
    if (level() && !altPaused && !own) {
      // bound to this list, not to whatever `this` a caller happens to use
      const scrollTo = (...args) => glidingScrollTo(chat, args);
      scrollTo[GLIDING] = true;
      Object.defineProperty(chat, "scrollTo", { configurable: true, writable: true, value: scrollTo });
    } else if (!level() && mine) {
      delete chat.scrollTo;
      stopGlide();
    }
  }

  /** Your own move up or a held scrollbar / finger. Not a glide that trails the newest line. */
  const towardsHistory = () => dragging || performance.now() - upAt < INTENT_MS;

  /**
   * The list: which scroll events Kick gets to hear. None during the Alt pause, and no "at the
   * bottom" while you are on your way up (a touchpad's first step is still within Kick's bottom):
   * either would make Kick un-pause. With the switch on, none that you did not cause.
   */
  const listProps = (chat, props) => ({
    ...props,
    onScroll(event) {
      // reaching the bottom is always passed on: it is how a paused chat resumes
      const bottom = atBottom(chat);
      const leaving = bottom && performance.now() - upAt < INTENT_MS;
      // while it glides the chat trails its newest line, which Kick would take for scrolling up
      const gliding = Boolean(glide) && !userScrolled();
      // held by hand: Kick hears nothing until the bottom, or it lets go on a partial move down
      // and the button flickers away and back
      if (!altPaused && !leaving && !gliding && (!on() || userScrolled() || bottom) && (bottom || !handPaused) && (bottom || !level() || towardsHistory())) {
        if (bottom) {
          handPaused = false;
        }
        props.onScroll?.(event);
      }
    }
  });

  /** The box around it: entering no longer starts queueing; leaving still releases. */
  const boxProps = (box, props) => ({ ...props, onMouseEnter: nothing });

  const propsKey = (element) => Object.keys(element).find((name) => name.startsWith("__reactProps$"));

  function patch(element, change, applies) {
    const key = propsKey(element);
    if (!key || patched.has(element)) {
      return;
    }
    patched.set(element, element[key]);
    Object.defineProperty(element, key, {
      configurable: true,
      enumerable: true,
      get() {
        const props = patched.get(element);
        return props && applies() ? change(element, props) : props;
      },
      // React stores new props here on every render
      set(props) {
        patched.set(element, props);
      }
    });
  }

  /** The element around the list that Kick watches the pointer on. */
  function hoverBox(chat) {
    for (let element = chat.parentElement, up = 0; element && up < MAX_UP; element = element.parentElement, up += 1) {
      const props = patched.get(element) || element[propsKey(element)];
      if (props && "onMouseEnter" in props && "onMouseLeave" in props) {
        return element;
      }
    }
    return null;
  }

  function update() {
    frame = 0;
    const chat = mainChat();
    const box = chat && hoverBox(chat);
    if (chat) {
      patch(chat, listProps, () => active);
      syncGlide(chat);
    }
    if (box) {
      patch(box, boxProps, () => active && on());
    }
    const enabled = on();
    if (enabled && !wasOn && box) {
      // switched on with the chat already held: let go of what was queued
      patched.get(box)?.onMouseLeave?.();
    }
    wasOn = enabled && Boolean(box);
  }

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

  let lastTop = 0;
  let clickedChat = false; // keys then scroll the chat even though the focus stays on the page

  function pauseByHand(chat) {
    if (!altPaused && chat.scrollHeight - chat.clientHeight > BOTTOM_PX) {
      handPaused = true;
      kickPause(chat)?.setIsPaused(true);
      chat.dispatchEvent(new Event("kickmod:hand-scroll", { bubbles: true }));
    }
  }

  const resumeAtBottom = (chat) => {
    if (atBottom(chat)) {
      handPaused = false;
    }
    if (!altPaused && atBottom(chat) && kickPause(chat)?.isPaused) {
      kickPause(chat).setIsPaused(false);
    }
  };

  /**
   * Your own scrolling: up and away from the bottom pauses, back down to it resumes. Kick only
   * notices this itself while the pointer or a finger is on the list.
   */
  function onAnyScroll(event) {
    const chat = event.target;
    if (chat !== mainChat()) {
      return;
    }
    const top = chat.scrollTop;
    const up = top < lastTop;
    const down = top > lastTop + 0.5; // a scroll event that moved nothing is not a move down
    lastTop = top;
    if (altPaused || !userScrolled()) {
      return;
    }
    if (up && !atBottom(chat)) {
      pauseByHand(chat);
    } else if (down && performance.now() - upAt >= INTENT_MS) {
      // only a real move down, and never within the gesture that just paused: the first tick of a
      // smooth wheel scroll is still inside the bottom threshold and must not resume
      resumeAtBottom(chat);
    }
  }
  document.addEventListener("scroll", onAnyScroll, true);

  /** Is this wheel turn or key press a move up the chat? */
  const upward = (event) =>
    event.type === "wheel"
      ? event.deltaY < 0 && !event.ctrlKey && !event.shiftKey
      : UP_KEYS.has(event.key) || (event.key === " " && event.shiftKey);

  const intend = (event) => {
    if (!active) {
      return;
    }
    if (glide && inChat(event.target)) {
      stopGlide(); // your hand takes over at once
    }
    const byKeys = event.type === "keydown" && event.target === document.body && clickedChat;
    if (byKeys || inChat(event.target)) {
      intentAt = performance.now();
      // pause on the gesture itself: in a fast chat Kick's own scrolling can undo it before it shows
      if (event.type !== "touchmove" && upward(event)) {
        upAt = intentAt;
        pauseByHand(mainChat());
      } else {
        upAt = -Infinity; // turned back down
      }
    }
  };
  document.addEventListener("wheel", intend, { capture: true, passive: true });
  document.addEventListener("touchmove", intend, { capture: true, passive: true });
  document.addEventListener("keydown", (event) => SCROLL_KEYS.has(event.key) && intend(event), true);
  document.addEventListener(
    "pointerdown",
    (event) => {
      if (!active) {
        return;
      }
      const chat = mainChat();
      clickedChat = inChat(event.target);
      if (!clickedChat) {
        handPaused = false; // Kick's own button, or anything else outside the list
      }
      lastTop = chat?.scrollTop ?? 0;
      // the list's own scrollbar, or middle-button scrolling: a click on a message is neither
      const onScrollbar = event.target === chat && (event.offsetX >= chat.clientWidth || event.offsetX < 0);
      if (inChat(event.target) && (onScrollbar || event.button === 1 || event.pointerType === "touch")) {
        dragging = true;
        stopGlide();
        // holding the scrollbar pauses at once, or new messages pull it out from under the pointer
        if (onScrollbar) {
          pauseByHand(chat);
        }
      }
    },
    true
  );
  const release = () => {
    if (dragging) {
      dragging = false;
      intentAt = performance.now();
      const chat = mainChat();
      if (chat) {
        resumeAtBottom(chat); // let go at the bottom: nothing to stay paused for
      }
    }
  };
  window.addEventListener("pointerup", release, true);
  window.addEventListener("pointercancel", release, true);
  window.addEventListener("blur", release);
  document.addEventListener(
    "kickmod:freeze-chat",
    () => {
      altPaused = true;
      stopGlide();
    },
    true
  );
  document.addEventListener(
    "kickmod:thaw-chat",
    (event) => {
      altPaused = false;
      syncGlide(event.target); // the Alt pause took our scroll function away with its own
    },
    true
  );

  const observer = new MutationObserver(() => {
    if (!frame) {
      frame = requestAnimationFrame(update);
    }
  });

  /** Watch the page only while it is a chat route; on leaving, hand everything back to Kick. */
  function route() {
    const next = routeOk();
    if (next === active) {
      return;
    }
    active = next;
    if (active) {
      observer.observe(document, { childList: true, subtree: true, attributes: true, attributeFilter: [FLAG, SMOOTH] });
      frame = frame || requestAnimationFrame(update);
    } else {
      observer.disconnect();
      cancelAnimationFrame(frame);
      frame = 0;
      stopGlide();
      wasOn = false;
      chatLists().forEach(syncGlide); // level() is 0 now: our scrollTo goes; the patched props pass through
    }
  }

  ["pushState", "replaceState"].forEach((name) => {
    const original = history[name];
    history[name] = function (...args) {
      const result = original.apply(this, args);
      route();
      return result;
    };
  });
  window.addEventListener("popstate", route);
  globalThis.navigation?.addEventListener("navigatesuccess", route);
  route();
})();
