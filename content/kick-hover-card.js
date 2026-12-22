/*
 * The floating card the Drops and Events widgets open from a link in Kick's left sidebar
 * (content/kick-drops-tracker.js, content/kick-events-tracker.js). Each widget attaches its own
 * card: which links open it and what is drawn in it are the widget's; showing, placing, keeping it
 * open on the way from the link to it, and closing are done here, the same way for both.
 *
 * The card lives in a shadow root on <body>, position: fixed, past the sidebar's right edge, so
 * nothing in the sidebar (Following, Similar Channels, ...) is moved, closed or covered.
 */
KickModRuntime.mount((life) => {
  const { setTimeout, clearTimeout, requestAnimationFrame } = life;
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
      --surface: #191d21;
      --edge: #30363c;
      --muted: #abb5bd;
      --green: #83ea66;
      position: fixed; z-index: 2147483000; width: min(${CARD_WIDTH}px, 100vw - 16px);
      display: flex; flex-direction: column; overflow: hidden;
      border: 1px solid #373d42; border-radius: 16px; background: #101315; color: #f5f7f6;
      box-shadow: 0 12px 36px #0007, 0 2px 6px #0003;
      font: 500 13px/1.45 Onest, Inter, "Segoe UI", system-ui, sans-serif;
      font-variant-numeric: tabular-nums;
      opacity: 0; transform: translateY(3px);
      transition: opacity 125ms ease, transform 150ms cubic-bezier(.23,1,.32,1);
    }
    .card, .card * { box-sizing: border-box; }
    .card.open { opacity: 1; transform: none; }
    @media (prefers-reduced-motion: reduce) { .card { transform: none; transition: none; } }
    .head { display: flex; align-items: center; gap: 10px; padding: 14px 16px; border-bottom: 1px solid var(--edge); }
    .head svg { color: var(--green); width: 19px; height: 19px; flex: none; }
    .head h2 { margin: 0; font: 680 16px/1.35 Onest, Inter, "Segoe UI", system-ui, sans-serif; letter-spacing: -.02em; }
    .count {
      margin-inline-start: auto; padding: 2px 8px; border-radius: 7px; color: #cff7d6;
      background: #193329; border: 1px solid #2a483b; font: 600 12px/16px "JetBrains Mono", ui-monospace, monospace;
    }
    .list { overflow-y: auto; overscroll-behavior: contain; padding: 10px; scrollbar-width: thin; scrollbar-color: #434a50 transparent; }
    .msg { margin: 0; padding: 22px 10px; color: var(--muted); text-align: center; }
    .camp, .event {
      display: block; padding: 12px; border-radius: 11px; border: 1px solid var(--edge);
      background: var(--surface); color: inherit; overflow-wrap: anywhere;
    }
    .list > * + * { margin-top: 8px; }
    .ctop, .etop { display: flex; gap: 11px; align-items: center; }
    .cname, .ename { min-width: 0; flex: 1; }
    .cname b, .ename b { display: block; font-size: 14px; font-weight: 670; line-height: 1.35; }
    .cname small, .ename small { display: block; color: var(--muted); font-size: 12px; margin-top: 3px; }
    .chips { display: flex; flex-wrap: wrap; gap: 5px; margin-top: 10px; }
    .chip {
      padding: 3px 7px; border-radius: 6px; background: #262c31; color: #c3ccd2;
      font-size: 12px; line-height: 16px; font-weight: 560; max-width: 100%;
    }
    .chip.time { color: #ecf1f3; }
    .chip.soon { color: #f5cb91; background: #362d22; }
    .chip.live { background: #1b3929; color: #a4f6a0; }
    .chip.live::before { content: ""; display: inline-block; vertical-align: 2px; margin-inline-end: 6px; width: 6px; height: 6px; border-radius: 50%; background: #53fc18; }
    .foot { padding: 11px 16px 13px; border-top: 1px solid var(--edge); color: var(--muted); font-size: 12px; overflow-wrap: anywhere; }
    .foot:empty { display: none; }
    .foot a { color: var(--green); text-decoration: none; font-weight: 620; }
    a:focus-visible { outline: 2px solid #9af887; outline-offset: 2px; }
    @media (hover: hover) and (pointer: fine) { .foot a:hover { text-decoration: underline; } }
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
      const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      icon.setAttribute("viewBox", "0 0 24 24");
      icon.setAttribute("aria-hidden", "true");
      const path = document.createElementNS(icon.namespaceURI, "path");
      path.setAttribute("d", opts.name === "drops"
        ? "M3 8h18v4H3z M5 12v9h14v-9 M12 8v13 M12 8C1 8 6 -4 12 8C18 -4 23 8 12 8"
        : "M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2 M7 3v4 M17 3v4 M3 10h18 M7 14h3 M14 14h3 M7 17h3");
      path.setAttribute("fill", "none");
      path.setAttribute("stroke", "currentColor");
      path.setAttribute("stroke-width", "1.8");
      path.setAttribute("stroke-linejoin", "round");
      path.setAttribute("stroke-linecap", "round");
      icon.append(path);
      const title = make("h2");
      const count = make("span", "count");
      head.append(icon, title, count);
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
      life.listen(window, "scroll", place, { capture: true, passive: true });
      life.listen(window, "resize", place, { passive: true });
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

    life.listen(document,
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

    life.listen(document,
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
    life.listen(document,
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

    life.listen(document, "keydown", (event) => event.key === "Escape" && link && close(), true);
    life.listen(document, "pointerdown", (event) => {
      if (link && !event.composedPath().includes(ui.host)) close();
    }, true);
    life.listen(document, "click", (event) => link && linkOf(event.target) === link && close(), true);

    return { close, isOpen: () => Boolean(link), card: () => ui?.api || null };
  }

  life.provide("KickModHoverCard", { attach, make, WIDTH: CARD_WIDTH });
});
