/* global KickModUserCard, KickModApi */

/**
 * Draggable user card. The profile is requested only when the card is opened,
 * and closing it aborts the request and clears every timer.
 */
const KickModUserCard = (() => {
  const TIMEOUT_MS = 12000;
  const MARGIN = 8;

  let deps = null;
  let root = null;
  let els = null;
  let current = null; // { username, slug, status, profile, controller, timeout, trigger }
  let position = { x: MARGIN, y: MARGIN };
  let drag = null;
  let frame = 0;
  let copyTimer = null;

  const t = (key) => deps.t(key);

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) {
      node.className = className;
    }
    if (text !== undefined) {
      node.textContent = text;
    }
    return node;
  }

  function clamp(x, y) {
    const maxX = Math.max(MARGIN, document.documentElement.clientWidth - root.offsetWidth - MARGIN);
    const maxY = Math.max(MARGIN, window.innerHeight - root.offsetHeight - MARGIN);
    return { x: Math.min(Math.max(MARGIN, x), maxX), y: Math.min(Math.max(MARGIN, y), maxY) };
  }

  function paintPosition() {
    frame = 0;
    root.style.transform = `translate3d(${position.x}px, ${position.y}px, 0)`;
  }

  function moveTo(x, y) {
    position = clamp(x, y);
    if (!frame) {
      frame = requestAnimationFrame(paintPosition);
    }
  }

  function row(label, value, { hint, copy } = {}) {
    const line = el("div", "user-card-row");
    const name = el("dt", null, label);
    if (hint) {
      name.appendChild(el("small", null, hint));
    }
    const data = el("dd", null, value);
    if (copy !== undefined && copy !== null) {
      const button = el("button", "user-card-copy", t("copy"));
      button.type = "button";
      button.setAttribute("aria-label", `${t("copy")}: ${label}`);
      button.addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(String(copy));
          button.textContent = t("copied");
        } catch {
          button.textContent = t("copyFailed");
        }
        clearTimeout(copyTimer);
        copyTimer = setTimeout(() => {
          button.textContent = t("copy");
        }, 1500);
      });
      data.appendChild(button);
    }
    line.append(name, data);
    return line;
  }

  function renderLoading(body) {
    const box = el("div", "user-card-skeleton");
    box.setAttribute("role", "status");
    box.setAttribute("aria-label", t("cardLoading"));
    box.append(el("span", "skeleton skeleton-avatar"), el("span", "skeleton skeleton-name"));
    for (let i = 0; i < 4; i += 1) {
      box.appendChild(el("span", "skeleton skeleton-line"));
    }
    body.appendChild(box);
  }

  function renderError(body) {
    const box = el("div", "user-card-error");
    box.setAttribute("role", "alert");
    box.appendChild(el("p", null, t(current.status === "not_found" ? "cardNotFound" : "cardFailed")));
    const retry = el("button", "ghost-btn", t("cardRetry"));
    retry.type = "button";
    retry.addEventListener("click", () => {
      // the button is replaced by the skeleton, keep focus inside the card
      els.close.focus();
      load();
    });
    box.appendChild(retry);
    body.appendChild(box);
  }

  function renderProfile(body) {
    const profile = current.profile;
    const head = el("div", "user-card-identity");
    // the default avatar shows first and stays if there is no picture or it fails to load
    const avatar = el("div", "user-card-avatar");
    const fallback = el("img");
    fallback.alt = "";
    fallback.src = "../icons/default-avatar.svg";
    avatar.appendChild(fallback);
    if (profile.avatar) {
      const image = el("img");
      image.alt = "";
      image.referrerPolicy = "no-referrer";
      image.addEventListener("load", () => avatar.replaceChildren(image));
      image.src = profile.avatar;
    }
    const link = el("a", "user-card-name", profile.username);
    link.href = `https://kick.com/${encodeURIComponent(profile.slug)}`;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    const nameLine = el("div", "user-card-name-line");
    if (profile.verified) {
      const badge = el("span", "verify-badge");
      badge.setAttribute("role", "img");
      badge.setAttribute("aria-label", "Verified");
      nameLine.appendChild(badge);
    }
    nameLine.appendChild(link);
    head.append(avatar, nameLine);

    const dash = t("dash");
    const list = el("dl", "user-card-list");
    list.append(
      row(t("cardJoined"), profile.joinedAt ? deps.formatDate(profile.joinedAt) : dash, {
        hint: t("cardJoinedHint")
      }),
      row(t("cardUserId"), profile.userId ?? dash, { copy: profile.userId }),
      row(t("cardChannelId"), profile.channelId ?? dash, { copy: profile.channelId }),
      row(t("cardFollowers"), profile.followers == null ? dash : deps.formatNumber(profile.followers))
    );
    body.append(head, list, exportControl());
  }

  /** Saves what the card already shows; no further requests. */
  function exportProfile(format) {
    const profile = current?.profile;
    if (!profile) {
      return;
    }
    const data = {
      username: profile.username,
      user_id: profile.userId,
      channel_id: profile.channelId,
      followers: profile.followers,
      created_at: profile.joinedAt ? new Date(profile.joinedAt).toISOString() : null,
      profile_url: `https://kick.com/${encodeURIComponent(profile.slug)}`,
      avatar_url: profile.avatar
    };
    const body =
      format === "json"
        ? `${JSON.stringify(data, null, 2)}\n`
        : `${Object.entries(data)
            .map(([key, value]) => `${key}: ${value ?? ""}`)
            .join("\r\n")}\r\n`;
    const type = format === "json" ? "application/json" : "text/plain";
    const url = URL.createObjectURL(new Blob([body], { type: `${type};charset=utf-8` }));
    const link = el("a");
    link.href = url;
    const safeName = profile.username.replace(/[^\w.-]/g, "_");
    link.download = `kickmod_user_${safeName}_${new Date().toLocaleDateString("sv-SE")}.${format}`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function setExportOpen(box, open) {
    box.classList.toggle("open", open);
    box.firstElementChild.setAttribute("aria-expanded", String(open));
  }

  function exportControl() {
    const box = el("div", "user-card-export");
    const trigger = el("button", "ghost-btn");
    trigger.type = "button";
    trigger.setAttribute("aria-haspopup", "menu");
    trigger.setAttribute("aria-expanded", "false");
    const arrow = el("span", "custom-select-arrow");
    arrow.setAttribute("aria-hidden", "true");
    trigger.append(el("span", null, t("export")), arrow);
    trigger.addEventListener("click", () => setExportOpen(box, !box.classList.contains("open")));

    const menu = el("div", "export-list");
    menu.setAttribute("role", "menu");
    [["txt", "exportTxt"], ["json", "exportJson"]].forEach(([format, key]) => {
      const item = el("button", "custom-select-option", t(key));
      item.type = "button";
      item.dataset.format = format;
      item.setAttribute("role", "menuitem");
      item.addEventListener("click", () => {
        setExportOpen(box, false);
        exportProfile(format);
        trigger.focus();
      });
      menu.appendChild(item);
    });
    box.append(trigger, menu);
    box.addEventListener("keydown", (e) => {
      // Escape closes the menu first, then (pressed again) the card
      if (e.key === "Escape" && box.classList.contains("open")) {
        e.stopPropagation();
        setExportOpen(box, false);
        trigger.focus();
      }
    });
    box.addEventListener("focusout", (e) => {
      if (!box.contains(e.relatedTarget)) {
        setExportOpen(box, false);
      }
    });
    return box;
  }

  function render() {
    if (!current) {
      return;
    }
    clearTimeout(copyTimer);
    els.title.textContent = current.username;
    els.close.setAttribute("aria-label", t("close"));
    els.body.replaceChildren();
    if (current.status === "loading") {
      renderLoading(els.body);
    } else if (current.status === "ready") {
      renderProfile(els.body);
    } else {
      renderError(els.body);
    }
    moveTo(position.x, position.y);
  }

  function stopRequest() {
    if (current?.controller) {
      clearTimeout(current.timeout);
      current.controller.abort();
      current.controller = null;
    }
  }

  async function load() {
    stopRequest();
    const session = current;
    const controller = new AbortController();
    session.controller = controller;
    session.status = "loading";
    session.timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);
    render();

    let status;
    let profile = null;
    try {
      profile = await KickModApi.fetchUserCard(session.username, session.slug, controller.signal);
      status = profile ? "ready" : "not_found";
    } catch {
      status = "failed";
    }
    // closed, or another user opened, while the request was running
    if (current !== session || session.controller !== controller) {
      return;
    }
    clearTimeout(session.timeout);
    session.controller = null;
    session.status = status;
    session.profile = profile;
    render();
    if (profile) {
      deps.onProfile(session.username, profile);
    }
  }

  function open(username, slug, trigger) {
    close({ restoreFocus: false });
    current = { username, slug, trigger, status: "loading", profile: null };
    root.classList.remove("hidden");
    root.setAttribute("aria-hidden", "false");

    const anchor = trigger.getBoundingClientRect();
    position = { x: anchor.right + 12, y: anchor.top - 60 };
    load();
    paintPosition();
    els.close.focus({ preventScroll: true });
  }

  function close({ restoreFocus = true } = {}) {
    if (!current) {
      return;
    }
    const { trigger, username } = current;
    stopRequest();
    clearTimeout(copyTimer);
    cancelAnimationFrame(frame);
    frame = 0;
    drag = null;
    current = null;
    root.classList.remove("is-dragging");
    root.classList.add("hidden");
    root.setAttribute("aria-hidden", "true");
    els.body.replaceChildren();
    if (restoreFocus) {
      // the table may have been redrawn, so look the name up again
      const target = trigger.isConnected ? trigger : deps.findTrigger(username);
      target?.focus({ preventScroll: true });
    }
  }

  function bindDrag() {
    els.head.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 || e.target.closest("button, a")) {
        return;
      }
      drag = { id: e.pointerId, dx: e.clientX - position.x, dy: e.clientY - position.y };
      els.head.setPointerCapture(e.pointerId);
      root.classList.add("is-dragging");
      e.preventDefault();
    });
    els.head.addEventListener("pointermove", (e) => {
      if (drag?.id === e.pointerId) {
        moveTo(e.clientX - drag.dx, e.clientY - drag.dy);
      }
    });
    const end = (e) => {
      if (drag?.id === e.pointerId) {
        drag = null;
        root.classList.remove("is-dragging");
      }
    };
    els.head.addEventListener("pointerup", end);
    els.head.addEventListener("pointercancel", end);
  }

  function init(options) {
    deps = options;
    root = document.getElementById("userCard");
    els = {
      head: document.getElementById("userCardHead"),
      title: document.getElementById("userCardTitle"),
      close: document.getElementById("userCardClose"),
      body: document.getElementById("userCardBody")
    };
    els.close.addEventListener("click", () => close());
    bindDrag();

    document.addEventListener("pointerdown", (e) => {
      if (current && !root.contains(e.target) && !e.target.closest(".user-link")) {
        close({ restoreFocus: false });
      }
    });
    document.addEventListener("keydown", (e) => {
      if (current && e.key === "Escape") {
        close();
      }
    });
    window.addEventListener("resize", () => current && moveTo(position.x, position.y));
    // the card grows when the profile arrives; keep it inside the window
    new ResizeObserver(() => current && moveTo(position.x, position.y)).observe(root);
    window.addEventListener("pagehide", () => close({ restoreFocus: false }));
  }

  return { init, open, close, render };
})();
