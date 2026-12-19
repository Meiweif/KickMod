/*
 * Ban / timeout counter in the channel metadata row or under the viewer count ("N watching"):
 * Kick's own, or KickMod's where the streamer hid it (kick-viewers.js, "Show hidden viewer
 * count"). With no count on the page it sits under the "Follow" button instead, and where there
 * is no Follow button either (your own channel) in the top bar, left of the KickMod button.
 * The place is worked out again on every change of the page, so the pill moves (never doubles)
 * when the count comes or goes.
 * Numbers come from an open KickMod statistics tab for that channel; with no such
 * tab there is nothing to show, so no badge appears.
 */
(() => {
  try {
    if (localStorage.getItem("kickmod:off") === "1") {
      return; // KickMod is switched off in the popup (see kick-runtime-gate.js)
    }
  } catch {
    /* no page storage (sandboxed frame): run as usual */
  }
  const HOST_ATTR = "data-kickmod-counter";
  const SETTING_KEY = "kickmod:followCounter";
  const LANG_KEY = "kickmod:lang";
  const FOLLOW_SELECTOR = '[data-testid="follow-button"], [data-testid="unfollow-button"]';
  const NATIVE_COUNT = '[data-testid="viewer-count"]';
  const KICKMOD_COUNT = "[data-kickmod-viewers]"; // kick-viewers.js: the count a streamer hid
  const COUNTS_PREFIX = "kickmod:liveCounts:";
  // updates arrive through storage; the poll only notices tabs that opened or closed
  const POLL_MS = 3000;
  // Follow renders after the top bar: wait this long before deciding a page has none
  const NO_FOLLOW_MS = 1500;
  const RESERVED = new Set([
    "browse", "following", "categories", "category", "search", "settings", "dashboard",
    "subscriptions", "transactions", "clips", "videos", "auth", "login", "signup", "wallet",
    "drops", "rewards-hub", "events", "about", "help", "terms-of-service", "privacy-policy", "community-guidelines"
  ]);

  const HIDE_KEY = "kickmod:hide";
  let enabled = false;
  let followHidden = false; // the popup hides Follow: use the top bar at once
  let lang = "en";
  let counts = null; // { channel, bans, timeouts }
  let observer = null;
  let timer = null;
  let frame = 0;
  let asking = false;
  let noFollow = { slug: null, since: 0 };

  const alive = () => Boolean(globalThis.chrome?.runtime?.id);

  function channelSlug() {
    const first = location.pathname.split("/")[1]?.toLowerCase() || "";
    return /^[a-z0-9][a-z0-9_.-]{1,31}$/.test(first) && !RESERVED.has(first) ? first : null;
  }

  function createBadge() {
    const host = document.createElement("span");
    host.setAttribute(HOST_ATTR, "");
    // Kept out of the flow on the header and in the space below channel controls.
    host.style.cssText = "position:absolute;z-index:5;pointer-events:none;";
    const root = host.attachShadow({ mode: "open" });
    const style = document.createElement("style");
    // the look of Kick's own channel buttons (Gift Subs / Subscribe): dark surface, 8px corners, Inter 600
    style.textContent = `
      .pill {
        display: inline-flex; align-items: center; gap: 6px; box-sizing: border-box;
        height: 28px; padding: 0 10px; white-space: nowrap;
        font: 600 13px/16px Inter, system-ui, -apple-system, "Segoe UI", sans-serif;
        font-variant-numeric: tabular-nums; letter-spacing: 0;
        color: #fff; background: rgb(58, 61, 67);
        border: 1px solid rgba(255, 255, 255, 0.06); border-radius: 8px;
        box-shadow: 0 1px 2px rgba(0, 0, 0, 0.25);
      }
      svg { flex: none; width: 14px; height: 14px; fill: none; stroke: #53fc18; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
      .text { display: block; }
    `;
    const pill = document.createElement("span");
    pill.className = "pill";
    pill.setAttribute("role", "status");
    // a gavel: the counts are moderation actions (constant markup)
    pill.innerHTML =
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14.5 12.5-8 8a2.1 2.1 0 1 1-3-3l8-8M16 16l6-6M8 8l6-6M9 7l8 8M21 11l-8-8"/></svg>';
    const label = document.createElement("span");
    label.className = "text";
    label.dir = "auto";
    pill.appendChild(label);
    root.append(style, pill);
    return host;
  }

  function removeBadges() {
    document.querySelectorAll(`[${HOST_ATTR}]`).forEach((host) => host.remove());
  }

  function follows() {
    return channelSlug()
      ? [...document.querySelectorAll(FOLLOW_SELECTOR)].filter((button) => button.getClientRects().length && !button.closest("[inert]"))
      : [];
  }

  /** The viewer count shown under the player: Kick's (with a number in it) or KickMod's. */
  function viewerCount() {
    if (!channelSlug()) {
      return null;
    }
    const shown = (el) => el.getClientRects().length > 0 && !el.closest("#chatroom-messages, [inert]");
    return (
      [...document.querySelectorAll(NATIVE_COUNT)].find((el) => shown(el) && /\d/.test(el.textContent)) ||
      [...document.querySelectorAll(KICKMOD_COUNT)].find(shown) ||
      null
    );
  }

  /** Directly under the count, starting at its left edge (its right edge in a right-to-left page). */
  function underCount(count) {
    const parent = count.parentElement;
    if (getComputedStyle(parent).position === "static") {
      parent.style.position = "relative";
    }
    const rtl = getComputedStyle(parent).direction === "rtl";
    return [
      {
        parent,
        top: `${count.offsetTop + count.offsetHeight + 4}px`,
        left: `${rtl ? count.offsetLeft + count.offsetWidth : count.offsetLeft}px`,
        transform: rtl ? "translateX(-100%)" : "",
        clamp: true
      }
    ];
  }

  /** One badge per placement: { parent, top, left, transform }. */
  function underFollow(buttons) {
    return buttons.map((button) => {
      const parent = button.parentElement;
      if (getComputedStyle(parent).position === "static") {
        parent.style.position = "relative";
      }
      // right edge under the button's right edge, growing to the left
      return {
        parent,
        button,
        top: `${button.offsetTop + button.offsetHeight + 4}px`,
        left: `${button.offsetLeft + button.offsetWidth}px`,
        transform: "translateX(-100%)"
      };
    });
  }

  function inTopBar() {
    return (globalThis.KickModTopBar?.anchors() || []).flatMap((anchor) => {
      const parent = anchor.closest("header");
      if (!parent) return [];
      const box = anchor.getBoundingClientRect();
      const bar = parent.getBoundingClientRect();
      return {
        parent,
        top: `${Math.round(box.top - bar.top + box.height / 2)}px`,
        left: `${Math.round(box.left - bar.left - 8)}px`,
        transform: "translate(-100%, -50%)",
        header: true
      };
    });
  }

  /**
   * Whatever Kick shows under the buttons (the viewer count) must stay readable: with fewer buttons
   * (no "Gift Subs" when logged out) the pill grows leftwards over it, so move it below that text.
   */
  function clearOfText(host, button) {
    const area = button.parentElement?.parentElement?.parentElement || button.parentElement;
    if (!area) {
      return;
    }
    const below = button.getBoundingClientRect().bottom - 2;
    // anything that draws text: an element with words of its own (Kick's "N watching" keeps the
    // word beside a nested number) or another KickMod element, whose words are in its shadow root
    // (the session stats use a closed shadow root: known by their data-kickmod-* attribute)
    const drawsText = (el) =>
      Boolean(el.shadowRoot) ||
      el.getAttributeNames().some((name) => name.startsWith("data-kickmod-") && name !== HOST_ATTR) ||
      [...el.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && node.textContent.trim());
    const blockers = [...area.querySelectorAll("*")]
      .filter((el) => el !== host && !host.contains(el) && !el.contains(host) && drawsText(el))
      .map((el) => el.getBoundingClientRect())
      .filter((box) => box.width && box.height && box.top >= below && box.height < 60);
    for (let pass = 0; pass < 4; pass += 1) {
      const mine = host.getBoundingClientRect();
      const hit = blockers.find(
        (box) => box.left < mine.right && box.right > mine.left && box.top < mine.bottom && box.bottom > mine.top
      );
      if (!hit) {
        return;
      }
      host.style.top = `${parseFloat(host.style.top) + (hit.bottom + 4 - mine.top)}px`;
    }
  }

  /** A pill wider than the count row would stick out past its far edge: slide it back in. */
  function keepInside(host, parent) {
    const mine = host.getBoundingClientRect();
    const area = parent.getBoundingClientRect();
    const shift = mine.right > area.right ? area.right - mine.right : mine.left < area.left ? area.left - mine.left : 0;
    if (shift) {
      host.style.left = `${parseFloat(host.style.left) + shift}px`;
    }
  }

  function places() {
    const count = viewerCount();
    // Both the new follower line and Follow's display:contents wrapper clip
    // a badge positioned below them. Use the wrapping metadata row instead.
    const row = globalThis.KickModChannel?.metadataEnd()?.parentElement;
    if (row && (count || (!followHidden && follows().length))) {
      noFollow = { slug: null, since: 0 };
      return [{ parent: row, inline: true }];
    }
    if (count) {
      noFollow = { slug: null, since: 0 };
      return underCount(count);
    }
    if (followHidden) {
      return inTopBar();
    }
    const buttons = follows();
    if (buttons.length) {
      noFollow = { slug: null, since: 0 };
      return underFollow(buttons);
    }
    const slug = channelSlug();
    if (noFollow.slug !== slug) {
      noFollow = { slug, since: Date.now() };
      setTimeout(scheduleDraw, NO_FOLLOW_MS + 50);
    }
    return Date.now() - noFollow.since >= NO_FOLLOW_MS ? inTopBar() : [];
  }

  function draw() {
    frame = 0;
    const slug = channelSlug();
    if (!slug) {
      noFollow = { slug: null, since: 0 };
    }
    // decide the placement even before numbers arrive, so the wait starts at page load
    const targets = slug && enabled ? places() : [];
    if (!counts || counts.channel !== slug) {
      removeBadges();
      return;
    }
    document.querySelectorAll(`[${HOST_ATTR}]`).forEach((host) => {
      if (!targets.some((target) => target.parent === host.parentElement)) {
        host.remove();
      }
    });
    const text = KickModText.get(lang, "counts", { b: counts.bans, m: counts.timeouts });
    targets.forEach(({ parent, button, top, left, transform, clamp, header, inline }) => {
      let host = parent.querySelector(`:scope > [${HOST_ATTR}]`);
      if (!host) {
        host = createBadge();
        parent.appendChild(host);
      }
      const label = host.shadowRoot.querySelector(".text");
      if (label.textContent !== text) {
        label.textContent = text;
      }
      if (inline) {
        host.style.position = "static";
        return;
      }
      if (host.style.top !== top || host.style.left !== left || host.style.transform !== transform) {
        Object.assign(host.style, { top, left, transform });
      }
      if (button) {
        clearOfText(host, button);
      }
      if (clamp) {
        keepInside(host, parent);
      }
      if (header) {
        const pill = host.getBoundingClientRect();
        const blocked = [...parent.querySelectorAll("nav, a, button, input, p")].some((el) => {
          const box = el.getBoundingClientRect();
          return box.width && box.left < pill.right && box.right > pill.left;
        });
        if (blocked || pill.left < 0) {
          host.style.left = parent.clientWidth / 2 + "px";
          host.style.top = parent.clientHeight + "px";
          host.style.transform = "translateX(-50%)";
        }
      }
    });
  }

  function scheduleDraw() {
    if (!frame) {
      frame = requestAnimationFrame(draw);
    }
  }

  async function poll() {
    if (!alive()) {
      shutdown();
      return;
    }
    const channel = channelSlug();
    if (!enabled || asking || document.visibilityState !== "visible" || !channel) {
      scheduleDraw();
      return;
    }
    asking = true;
    try {
      const res = await chrome.runtime.sendMessage({ type: "KICKMOD_CHANNEL_COUNTS", channel });
      counts = res?.found ? { channel, bans: res.bans, timeouts: res.timeouts } : null;
    } catch {
      counts = null;
    } finally {
      asking = false;
    }
    scheduleDraw();
  }

  function shutdown() {
    observer?.disconnect();
    clearInterval(timer);
    cancelAnimationFrame(frame);
    removeBadges();
  }

  function onPageChange() {
    // a new channel (in-site navigation): ask at once instead of waiting for the next tick
    const channel = channelSlug();
    if (!channel) {
      // Home, Browse, ...: one last draw takes our badge away, then nothing to keep in place
      if (counts) {
        counts = null;
        scheduleDraw();
      }
      return;
    }
    if (channel && counts?.channel !== channel && !onPageChange.asked?.has(channel)) {
      onPageChange.asked = new Set([channel]);
      poll();
    }
    scheduleDraw();
  }

  const hidesFollow = (value) => Boolean(value?.follow || value?.actions);

  async function start() {
    try {
      const data = await chrome.storage.local.get([SETTING_KEY, LANG_KEY, HIDE_KEY]);
      enabled = data[SETTING_KEY] === true;
      followHidden = hidesFollow(data[HIDE_KEY]);
      lang = KickModText.language(data[LANG_KEY]);
    } catch {
      /* keep the defaults */
    }
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== "local") {
        return;
      }
      const slug = channelSlug();
      const live = slug && changes[COUNTS_PREFIX + slug];
      if (live) {
        if (live.newValue) {
          counts = { channel: slug, bans: live.newValue.bans, timeouts: live.newValue.timeouts };
          draw(); // directly, not on the next frame
        } else {
          poll();
        }
      }
      if (changes[HIDE_KEY]) {
        followHidden = hidesFollow(changes[HIDE_KEY].newValue);
        noFollow = { slug: null, since: 0 };
        draw();
      }
      if (changes[SETTING_KEY]) {
        enabled = changes[SETTING_KEY].newValue === true;
        scheduleDraw();
        poll();
      }
      if (changes[LANG_KEY]) {
        lang = KickModText.language(changes[LANG_KEY].newValue);
        scheduleDraw();
      }
    });
    observer = new MutationObserver(onPageChange);
    observer.observe(document.documentElement, { childList: true, subtree: true });
    window.addEventListener("resize", scheduleDraw);
    document.addEventListener("visibilitychange", poll);
    timer = setInterval(poll, POLL_MS);
    poll();
  }

  start();
})();
