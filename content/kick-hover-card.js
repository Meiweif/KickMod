/*
 * The floating card the Drops and Events widgets open from a link in Kick's left sidebar
 * (content/kick-drops-tracker.js, content/kick-events-tracker.js). Each widget attaches its own
 * card: which links open it and what is drawn in it are the widget's; showing, placing, keeping it
 * open on the way from the link to it, and closing are done here, the same way for both.
 *
 * The card lives in a shadow root on <body>, position: fixed, past the sidebar's right edge, so
 * nothing in the sidebar (Following, Similar Channels, ...) is moved, closed or covered.
 */
(() => {
  try {
    if (localStorage.getItem("kickmod:off") === "1") {
      return; // KickMod is switched off in the popup (see kick-runtime-gate.js)
    }
  } catch {
    /* no page storage (sandboxed frame): run as usual */
  }
  if (globalThis.KickModHoverCard) {
    return;
  }

  const OPEN_DELAY_MS = 120;
  const CLOSE_DELAY_MS = 220;
  const CARD_WIDTH = 360;
  const GAP = 10;
  const CORRIDOR_PAD = 6; // how far above and below the link the way to the card may stray
  const RAIL = "nav, aside, #sidebar-wrapper, [id*='sidebar'], [class*='sidebar']";

  const BASE_STYLE = `
    :host { all: initial; }
    .card {
      position: fixed; z-index: 2147483000; width: min(${CARD_WIDTH}px, 100vw - 16px); box-sizing: border-box;
      display: flex; flex-direction: column; overflow: hidden;
      border: 1px solid #2f3339; border-radius: 12px; background: #191b1f; color: #e8eaed;
      box-shadow: 0 16px 40px rgba(0,0,0,.55);
      font: 500 13px/18px Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      opacity: 0; transform: translateX(-4px); transition: opacity .12s ease, transform .12s ease;
    }
    .card.open { opacity: 1; transform: none; }
    .head { display: flex; align-items: center; gap: 8px; padding: 12px 14px 10px; border-bottom: 1px solid #24272c; }
    .head h2 { margin: 0; font-size: 15px; font-weight: 700; color: #fff; }
    .count { padding: 0 7px; border-radius: 9999px; background: #24272c; color: #a9adb5; font-size: 11px; font-weight: 700; }
    .list { overflow-y: auto; padding: 6px; scrollbar-width: thin; scrollbar-color: #3a3f46 transparent; }
    .msg { padding: 18px 12px; color: #8b9199; text-align: center; }
    .chips { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 8px; }
    .chip { padding: 1px 7px; border-radius: 9999px; background: #24272c; color: #a9adb5; font-size: 11px; font-weight: 600; }
    .chip.time { color: #e8eaed; }
    .chip.soon { color: #ffb020; }
    .chip.live { background: rgba(83,252,24,.14); color: #53fc18; }
    .foot { padding: 9px 14px 11px; border-top: 1px solid #24272c; color: #8b9199; font-size: 11px; line-height: 15px; }
    .foot:empty { display: none; }
    .foot a { color: #53fc18; text-decoration: none; font-weight: 600; }
    .foot a:hover { text-decoration: underline; }
  `;

  function make(tag, className, text) {
    const element = document.createElement(tag);
    if (className) {
      element.className = className;
    }
    if (text != null) {
      element.textContent = text;
    }
    return element;
  }

  /**
   * opts: {
   *   name: "drops" | "events",       marks the host: data-kickmod-card="<name>"
   *   style: string,                   the widget's own CSS, after the shared rules
   *   matches(url, anchor): boolean,   is this link one that opens the card
   *   enabled(): boolean,
   *   onOpen(card),                    draw it; card.render() may be called again later
   * }
   * The card: { title, count, list, foot, element, place(), isOpen(), close() }
   */
  function attach(opts) {
    let ui = null;
    let link = null;
    let openTimer = 0;
    let closeTimer = 0;

    function build() {
      const host = document.createElement("div");
      host.setAttribute("data-kickmod-card", opts.name);
      const root = host.attachShadow({ mode: "open" });
      const style = make("style");
      style.textContent = BASE_STYLE + (opts.style || "");
      const card = make("section", "card");
      card.setAttribute("role", "dialog");
      const head = make("div", "head");
      const title = make("h2");
      const count = make("span", "count");
      head.append(title, count);
      const list = make("div", "list");
      const foot = make("div", "foot");
      card.append(head, list, foot);
      root.append(style, card);
      card.addEventListener("pointerenter", cancelClose);
      card.addEventListener("pointerleave", scheduleClose);
      const api = {
        element: card,
        title,
        count,
        list,
        foot,
        place,
        isOpen: () => Boolean(link),
        close
      };
      return { host, card, api };
    }

    /** Past the right edge of the sidebar the link is in; flipped left if there is no room. */
    function place() {
      if (!ui || !link) {
        return;
      }
      if (!link.isConnected || !link.offsetWidth) return close();
      const box = link.getBoundingClientRect();
      const rail = link.closest(RAIL);
      const railRight = rail ? rail.getBoundingClientRect().right : 0;
      const right = railRight > box.right && railRight - box.right < 400 ? railRight : box.right;
      const maxHeight = Math.min(560, window.innerHeight - 16);
      ui.card.style.maxHeight = `${maxHeight}px`;
      let left = right + GAP;
      if (left + CARD_WIDTH > window.innerWidth - 8) {
        left = Math.max(8, box.left - GAP - CARD_WIDTH);
      }
      const height = Math.min(ui.card.offsetHeight || maxHeight, maxHeight);
      let top = Math.min(Math.max(8, box.top - 8), window.innerHeight - 8 - height);
      // Events is in the site header and Drops is now a horizontal hub tab.
      // Keep the entire navigation usable while the pointer crosses to the card.
      const bar = link.closest("header") || link.closest("nav");
      if (bar) {
        const bounds = bar.getBoundingClientRect();
        const below = bounds.bottom + GAP;
        left = Math.max(8, Math.min(box.left, innerWidth - ui.card.offsetWidth - 8));
        if (below + height <= innerHeight - 8 || below < innerHeight / 2) {
          top = below;
          ui.card.style.maxHeight = Math.min(maxHeight, innerHeight - below - 8) + "px";
        } else {
          top = bounds.top - height - GAP;
        }
      }
      ui.card.style.left = `${Math.round(left)}px`;
      ui.card.style.top = `${Math.round(Math.max(8, top))}px`;
    }

    function open(target) {
      if (!opts.enabled() || !target.isConnected) {
        return;
      }
      link = target;
      ui ||= build();
      if (!ui.host.isConnected) {
        document.body.appendChild(ui.host);
      }
      opts.onOpen(ui.api);
      place();
      requestAnimationFrame(() => {
        if (link === target) ui.card.classList.add("open");
      });
      window.addEventListener("scroll", place, { capture: true, passive: true });
      window.addEventListener("resize", place, { passive: true });
    }

    function close() {
      clearTimeout(openTimer);
      cancelClose();
      link = null;
      window.removeEventListener("scroll", place, { capture: true });
      window.removeEventListener("resize", place);
      if (ui) {
        ui.card.classList.remove("open");
        ui.host.remove();
      }
    }

    function cancelClose() {
      clearTimeout(closeTimer);
      closeTimer = 0;
    }

    function scheduleClose() {
      clearTimeout(openTimer);
      clearTimeout(closeTimer);
      closeTimer = setTimeout(close, CLOSE_DELAY_MS) || 1;
    }

    function linkOf(target) {
      const anchor = target?.closest?.("a[href]");
      if (!anchor || anchor.closest("[data-kickmod-card]")) {
        return null;
      }
      try {
        return opts.matches(new URL(anchor.href, location.href), anchor) ? anchor : null;
      } catch {
        return null;
      }
    }

    document.addEventListener(
      "pointerover",
      (event) => {
        const target = opts.enabled() ? linkOf(event.target) : null;
        if (!target) {
          return;
        }
        cancelClose();
        if (target !== link) {
          clearTimeout(openTimer);
          openTimer = setTimeout(() => open(target), OPEN_DELAY_MS);
        }
      },
      { capture: true, passive: true }
    );

    document.addEventListener(
      "pointerout",
      (event) => {
        const from = linkOf(event.target);
        const to = event.relatedTarget;
        if (!from || (to && (from.contains(to) || to === ui?.host))) {
          return;
        }
        if (from === link) {
          scheduleClose();
        } else {
          clearTimeout(openTimer);
        }
      },
      { capture: true, passive: true }
    );

    // crossing the gap between the link and the card keeps it open
    const within = (rect, x, y) => x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
    document.addEventListener(
      "pointermove",
      (event) => {
        if (!link || !ui) {
          return;
        }
        const { clientX: x, clientY: y } = event;
        const from = link.getBoundingClientRect();
        const card = ui.card.getBoundingClientRect();
        const corridor = {
          left: Math.min(from.left, card.left),
          right: Math.max(from.right, card.right),
          top: from.top - CORRIDOR_PAD,
          bottom: from.bottom + CORRIDOR_PAD
        };
        if (within(from, x, y) || within(card, x, y) || within(corridor, x, y)) {
          cancelClose();
        } else if (!closeTimer) {
          scheduleClose();
        }
      },
      { capture: true, passive: true }
    );

    document.addEventListener("keydown", (event) => event.key === "Escape" && link && close(), true);
    document.addEventListener("pointerdown", (event) => {
      if (link && !event.composedPath().includes(ui.host)) close();
    }, true);
    document.addEventListener("click", (event) => link && linkOf(event.target) === link && close(), true);

    return { close, isOpen: () => Boolean(link), card: () => ui?.api || null };
  }

  globalThis.KickModHoverCard = { attach, make, WIDTH: CARD_WIDTH };
})();
