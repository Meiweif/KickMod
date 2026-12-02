/*
 * Ban / timeout counter under the "Follow" button on a channel page. Where there is no Follow
 * button (your own channel) it sits in the top bar, left of the KickMod button.
 * Numbers come from an open KickMod statistics tab for that channel; with no such
 * tab there is nothing to show, so no badge appears.
 */
(() => {
  const HOST_ATTR = "data-kickmod-counter";
  const SETTING_KEY = "kickmod:followCounter";
  const LANG_KEY = "kickmod:lang";
  const FOLLOW_SELECTOR = '[data-testid="follow-button"], [data-testid="unfollow-button"]';
  const COUNTS_PREFIX = "kickmod:liveCounts:";
  // updates arrive through storage; the poll only notices tabs that opened or closed
  const POLL_MS = 3000;
  // Follow renders after the top bar: wait this long before deciding a page has none
  const NO_FOLLOW_MS = 1500;
  const RESERVED = new Set([
    "browse", "following", "categories", "category", "search", "settings", "dashboard",
    "subscriptions", "transactions", "clips", "videos", "auth", "login", "signup", "wallet",
    "drops", "events", "about", "help", "terms-of-service", "privacy-policy", "community-guidelines"
  ]);

  const HIDE_KEY = "kickmod:hide";
  let enabled = true;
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
    // out of the flow: nothing on Kick's page moves when the badge appears
    host.style.cssText = "position:absolute;z-index:5;pointer-events:none;";
    const root = host.attachShadow({ mode: "open" });
    const style = document.createElement("style");
    style.textContent = `
      span {
        display: block; white-space: nowrap; padding: 2px 10px;
        font: 600 11px/16px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; font-variant-numeric: tabular-nums;
        color: #f4f6f8; background: #1b2026;
        border: 1px solid rgba(83,252,24,0.30); border-radius: 9999px;
      }
    `;
    const label = document.createElement("span");
    label.setAttribute("role", "status");
    label.dir = "auto";
    root.append(style, label);
    return host;
  }

  function removeBadges() {
    document.querySelectorAll(`[${HOST_ATTR}]`).forEach((host) => host.remove());
  }

  function follows() {
    return channelSlug()
      ? [...document.querySelectorAll(FOLLOW_SELECTOR)].filter((button) => button.getClientRects().length)
      : [];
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
    return (globalThis.KickModTopBar?.anchors() || []).map((anchor) => {
      const parent = anchor.closest("nav");
      if (getComputedStyle(parent).position === "static") {
        parent.style.position = "relative";
      }
      const box = anchor.getBoundingClientRect();
      const bar = parent.getBoundingClientRect();
      return {
        parent,
        top: `${Math.round(box.top - bar.top + box.height / 2)}px`,
        left: `${Math.round(box.left - bar.left - 8)}px`,
        transform: "translate(-100%, -50%)"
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
    const blockers = [...area.querySelectorAll("*")]
      .filter((el) => !el.children.length && el.textContent.trim() && !host.contains(el) && !el.contains(host))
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

  function places() {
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
    targets.forEach(({ parent, button, top, left, transform }) => {
      let host = parent.querySelector(`:scope > [${HOST_ATTR}]`);
      if (!host) {
        host = createBadge();
        parent.appendChild(host);
      }
      const label = host.shadowRoot.querySelector("span");
      if (label.textContent !== text) {
        label.textContent = text;
      }
      if (host.style.top !== top || host.style.left !== left || host.style.transform !== transform) {
        Object.assign(host.style, { top, left, transform });
      }
      if (button) {
        clearOfText(host, button);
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
      enabled = data[SETTING_KEY] !== false;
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
        enabled = changes[SETTING_KEY].newValue !== false;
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
