/* Shared by Kick chat and the local settings demonstration. Only the caller
 * can execute an action. Distance, never velocity, selects a moderation step. */
(() => {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const returning = new WeakMap();
  let active = null;

  const paths = {
    delete: "M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7",
    timeout: "M5 3h14M5 21h14M7 3v4c0 3 5 5 5 5s5-2 5-5V3M7 21v-4c0-3 5-5 5-5s5 2 5 5v4",
    ban: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM6 6l12 12"
  };
  function icon(kind) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    const path = document.createElementNS(svg.namespaceURI, "path");
    path.setAttribute("d", paths[kind]);
    path.setAttribute("fill", "none");
    path.setAttribute("stroke", "currentColor");
    path.setAttribute("stroke-width", "2");
    path.setAttribute("stroke-linecap", "round");
    path.setAttribute("stroke-linejoin", "round");
    svg.append(path);
    return svg;
  }

  function duration(lang, minutes) {
    if (minutes % 1440 === 0) return KickModLang.duration(lang, minutes / 1440, "day");
    if (minutes % 60 === 0) return KickModLang.duration(lang, minutes / 60, "hour");
    return new Intl.NumberFormat(KickModLang.LOCALES[lang], {
      style: "unit", unit: "minute", unitDisplay: "narrow", useGrouping: false
    }).format(minutes);
  }

  function paint(drag, x) {
    drag.offset = x;
    drag.line.style.translate = x + "px 0";
    // Slide a full-size strip through the clipped gap. Counter-translate the
    // caption by half the distance so it stays centered without scaling text.
    const hidden = drag.limit + 16 - x;
    drag.strip.style.transform = "translateX(" + hidden + "px)";
    drag.caption.style.transform = "translateX(" + hidden / 2 + "px)";
    if (drag.progress) drag.meter.style.transform = "scaleX(" + drag.progress * x / (drag.limit + 16) + ")";
    drag.pill.classList.toggle("km-mod-compact", x < 66);
  }

  function clear(drag) {
    cancelAnimationFrame(drag.frame);
    returning.delete(drag.handle);
    drag.line.style.translate = drag.original;
    drag.line.classList.remove("km-mod-moving");
    drag.clip.classList.remove("km-mod-clipped");
    drag.pill.hidden = true;
    drag.handle.classList.remove("km-mod-grabbed");
  }

  // Critically damped return. A new grab can take over at the current pixel.
  function settle(drag) {
    if (reduced.matches || drag.offset < 1 || !drag.line.isConnected) return clear(drag);
    returning.set(drag.handle, drag);
    const start = performance.now();
    const x = drag.offset;
    const velocity = start - drag.lastTime > 70 ? 0 : Math.max(-2, Math.min(0, drag.velocity));
    const tick = (now) => {
      const t = Math.max(0, now - start);
      const next = (x + (velocity + .048 * x) * t) * Math.exp(-.048 * t);
      if (next < .4 || !drag.line.isConnected || reduced.matches) return clear(drag);
      paint(drag, next);
      drag.frame = requestAnimationFrame(tick);
    };
    drag.frame = requestAnimationFrame(tick);
  }

  function cancel(handle, immediate = false) {
    if (handle && returning.has(handle)) clear(returning.get(handle));
    if (!active || (handle && active.handle !== handle)) return;
    const drag = active;
    active = null;
    drag.events.abort();
    if (drag.handle.hasPointerCapture(drag.id)) drag.handle.releasePointerCapture(drag.id);
    if (immediate) clear(drag);
    else settle(drag);
  }

  function move(event) {
    const d = active;
    if (!d || d.id !== event.pointerId || !event.isTrusted) return;
    event.stopPropagation();
    if (Math.abs(event.clientY - d.y) > 22) return cancel();
    const dx = event.clientX - d.x;
    if (!d.moved && Math.abs(dx) < 4) return;
    d.moved = true;
    const x = Math.max(0, d.start + dx);
    const limit = d.limit;
    const pos = x <= limit ? x : limit + 16 * (1 - Math.exp(-(x - limit) / 80));
    if (pos !== d.offset && event.timeStamp > d.lastTime) {
      d.velocity = (pos - d.offset) / (event.timeStamp - d.lastTime);
      d.lastTime = event.timeStamp;
    }
    // Grabbing a returning row carries over the pixels, never the action.
    let index = dx < 24 ? -1 : 0;
    if (d.actions.length > 1 && dx >= 76) {
      index = dx >= d.end ? d.actions.length - 1
        : 1 + Math.floor((dx - 76) * (d.actions.length - 2) / (d.end - 76));
    }
    const selected = d.actions[index];
    d.progress = selected?.kind === "timeout" ? index / d.context.steps.length : 0;
    paint(d, pos);
    if (d.selected === selected) return;
    d.selected = selected;
    d.pill.hidden = !selected;
    if (selected) {
      d.pill.dataset.kind = selected.kind;
      d.pill.dataset.label = selected.label;
      d.caption.dataset.label = selected.label;
    }
  }

  function finish(event) {
    const d = active;
    if (!d || d.id !== event.pointerId || !event.isTrusted) return;
    const shown = d.selected;
    move(event);
    if (active !== d) return;
    cancel();
    if (!d.moved) {
      d.tap?.();
    } else if (shown && shown === d.selected) {
      d.commit(shown, d.context);
    }
  }

  function bind(handle, read, commit, tap) {
    const pill = document.createElement("span");
    pill.className = "km-mod-pill";
    pill.hidden = true;
    pill.setAttribute("aria-hidden", "true");
    const strip = document.createElement("span");
    const meter = document.createElement("span");
    strip.append(meter);
    const caption = document.createElement("span");
    strip.className = "km-mod-strip";
    caption.className = "km-mod-caption";
    caption.append(icon("delete"));
    pill.append(strip, caption);
    handle.append(pill);
    handle.addEventListener("click", (event) => {
      event.stopPropagation();
      if (!event.detail) tap?.();
    });
    handle.addEventListener("pointerdown", (event) => {
      if (active || !event.isTrusted || !event.isPrimary || event.button !== 0) return;
      const context = read();
      if (!context) return;
      const { line, clip, lang, steps, labels } = context;
      const previous = returning.get(handle);
      const start = previous?.offset || 0;
      const left = handle.getBoundingClientRect().left - start;
      const width = Math.min(innerWidth, clip.getBoundingClientRect().right) - left;
      if (previous) clear(previous);
      // Leave space for the handle, native buttons and sender where possible.
      const travel = Math.min(292, width - 38, Math.max(228, width - 164));
      // In a narrow chat keep every timeout at least 10px apart even if
      // the pointer has to travel past the grip at the right edge.
      const end = Math.max(travel, 76 + 10 * steps.length);
      const actions = [{ kind: "delete", label: labels.delete }];
      if (steps.length && travel >= 142) {
        for (const minutes of steps) actions.push({ kind: "timeout", minutes, label: duration(lang, minutes) });
        actions.push({ kind: "ban", label: labels.ban });
      }
      event.preventDefault();
      event.stopPropagation();
      handle.setPointerCapture(event.pointerId);
      const events = new AbortController();
      const options = { signal: events.signal, capture: true };
      const stop = () => cancel();
      active = { context, handle, line, clip, pill, strip, meter, caption, commit, tap, actions, events, end,
        limit: actions.length === 1 ? 84 : travel,
        x: event.clientX, y: event.clientY, id: event.pointerId, start, offset: start,
        original: line.style.translate, lastTime: event.timeStamp, velocity: 0 };
      pill.style.width = active.limit + 16 + "px";
      clip.classList.add("km-mod-clipped");
      line.classList.add("km-mod-moving");
      handle.classList.add("km-mod-grabbed");
      paint(active, start);
      handle.addEventListener("pointermove", move, options);
      handle.addEventListener("pointerup", finish, options);
      handle.addEventListener("pointercancel", stop, options);
      handle.addEventListener("lostpointercapture", stop, options);
      window.addEventListener("keydown", (key) => {
        if (key.key !== "Escape") return;
        key.preventDefault();
        key.stopPropagation();
        stop();
      }, options);
      window.addEventListener("blur", stop, options);
      window.addEventListener("resize", stop, options);
      document.addEventListener("scroll", stop, options);
      document.addEventListener("visibilitychange", stop, options);
    });
  }

  globalThis.KickModGesture = { bind, cancel, duration, icon };
})();
