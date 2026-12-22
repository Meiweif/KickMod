/* A gesture on Kick's own moderation row. The original controls remain
 * available for keyboard users and still handle permissions and requests. */
KickModRuntime.mount((life) => {
  const { requestAnimationFrame } = life;

  const STYLE = "kickmod:modStyle";
  const STEPS = "kickmod:modDurations";
  const LANG = "kickmod:lang";
  const OWN = "kickmod:ownName";
  const LIST = "#chatroom-messages";
  const BAR = '[style*="--chatroom-mod-actions-display"]';
  const FLOATING = '[class~="group/message"] > div.absolute > button[aria-label]';
  const deleteLabels = new Set(["Delete", "Удалить", "Sil", "删除", "削除", "Eliminar", "حذف", "Usuń"]);
  const NAME = "button.font-bold[data-prevent-expand], button.font-bold[title]";
  const HANDLE = "km-mod-grip";
  const handles = new Map();
  const text = (key) => KickModText.get(lang, key);
  const own = () => (globalThis.KickModChat?.name?.() || savedName || "").toLowerCase();
  const available = (button) => button && !button.disabled && button.getAttribute("aria-disabled") !== "true";
  let lang, steps, savedName, enabled = false, frame = 0;

  function allowed() {
    return enabled && chrome.runtime?.id && !globalThis.KickModPageState?.blocked &&
      !/\/clips?(?:\/|$)/i.test(location.pathname) && KickModChatTools.hasRole();
  }

  // Use the inline Delete / Timeout / Ban strip from quick timeout. Own
  // messages may instead have only a labelled Delete beside the Pin button.
  function readRow(bar, self = own()) {
    const row = bar.closest("[data-index]");
    const floating = bar.matches("button");
    const sender = bar.closest(".break-words, .wrap-break-word")?.querySelector(NAME) || row?.querySelector(NAME);
    const line = sender?.closest('.break-words, .wrap-break-word, [class~="group/message"]') || row;
    const name = sender?.textContent.trim().toLowerCase();
    if (!row || !name || !/^[a-z0-9_.-]{2,40}$/.test(name) ||
        row.querySelector("[data-km-deleted], .line-through") || !bar.closest(LIST)) return null;
    if (floating) {
      if (self !== name || row.querySelector(BAR) || !deleteLabels.has(bar.getAttribute("aria-label")) || !available(bar)) return null;
      // KickMod's badge also maintains adjacency to the sender. Keep the
      // grip before the pair so neither observer keeps remounting its node.
      const badge = sender.previousElementSibling;
      const anchor = badge?.classList.contains("kickmod-user-badge") ? badge : sender;
      return { row, line, name, sender, remove: bar, anchor };
    }
    const buttons = bar.querySelectorAll(":scope > button");
    if (buttons.length !== 1 && buttons.length !== 3) return null;
    const [remove, timeout, ban] = buttons;
    if (!available(remove)) return null;
    // Fail closed on a changed toolbar (e.g. Unban in place of Ban).
    const label = (button) => button?.getAttribute("aria-label") || "";
    if (/ban|timeout|тайм|бан/i.test(label(remove)) || /delete|ban|удалить|бан/i.test(label(timeout)) ||
        /unban|unmute|delete|timeout|разбан|удалить|тайм/i.test(label(ban))) return null;
    const full = self && self !== name && available(timeout) && available(ban);
    if (buttons.length === 1 && self !== name) return null;
    return { row, line, name, sender, remove, timeout: full ? timeout : null, ban: full ? ban : null, anchor: bar };
  }

  function begin(bar) {
    if (!allowed()) return null;
    const data = readRow(bar);
    if (!data) return null;
    const { row, line, anchor } = data;
    let body = row.contains(line) ? line : row;
    // A plain inline span cannot be translated. Find its movable wrapper
    // once, before the pointer starts moving.
    while (body !== row && (!body.contains(anchor) || ["inline", "contents"].includes(getComputedStyle(body).display))) {
      body = body.parentElement;
    }
    // Leave Kick's virtual positioning transform intact, even on flat rows.
    return { ...data, line: body, clip: body === row ? row.parentElement : row,
      bar, lang, steps: data.ban ? steps : [],
      labels: { delete: text("sliderDelete"), ban: text("sliderBan") },
      path: location.pathname, index: row.dataset.index, content: row.textContent };
  }

  function commit({ kind, minutes }, context) {
    const { bar, name, path, sender, row, index, content } = context;
    // A virtual row can be replaced during a drag. Recheck both the sender
    // and the exact native button before invoking any moderation action.
    if (!bar.isConnected || location.pathname !== path || !allowed() ||
        row.dataset.index !== index || row.textContent !== content) return;
    const current = readRow(bar);
    if (current?.sender !== sender || current.name !== name || current.row !== row) return;
    const key = kind === "delete" ? "remove" : kind;
    const button = context[key];
    if (!button || current[key] !== button) return;
    if (minutes) {
      button.dataset.kmMinutes = minutes;
      button.dataset.kmTarget = name;
    }
    try {
      button.click();
    } finally {
      delete button.dataset.kmMinutes;
      delete button.dataset.kmTarget;
    }
  }

  function mount(bar, anchor) {
    const handle = document.createElement("span");
    handle.className = HANDLE;
    handle.setAttribute("aria-hidden", "true");
    KickModGesture.bind(handle, () => begin(bar), commit);
    anchor.before(handle);
    handles.set(bar, handle);
    return handle;
  }

  function sync() {
    frame = 0;
    const list = allowed() && document.querySelector(LIST);
    const self = own();
    const bars = new Map();
    if (list) {
      for (const bar of list.querySelectorAll(BAR + ", " + FLOATING)) {
        const data = readRow(bar, self);
        if (data) bars.set(bar, data.anchor);
      }
    }
    for (const [bar, handle] of handles) {
      if (bars.has(bar) && handle.nextElementSibling === bars.get(bar)) continue;
      KickModGesture.cancel(handle, true);
      handle.remove();
      handles.delete(bar);
    }
    for (const [bar, anchor] of bars) {
      if (!handles.has(bar) && globalThis.KickModHydrated?.(bar) === false) continue;
      const handle = handles.get(bar) || mount(bar, anchor);
      if (handle.title !== text("sliderHandle")) handle.title = text("sliderHandle");
    }
  }

  function schedule() {
    if (enabled && !frame) frame = requestAnimationFrame(sync);
  }

  const observer = new MutationObserver((mutations) => {
    if (mutations.some(({ target, addedNodes, removedNodes }) => target.closest?.(LIST) ||
        [...addedNodes, ...removedNodes].some((el) => el.matches?.(LIST) || el.querySelector?.(LIST)))) schedule();
  });

  function configure(data) {
    KickModGesture.cancel();
    if (STEPS in data) steps = KickModFeatures.cleanSteps(data[STEPS]);
    if (LANG in data) lang = KickModText.language(data[LANG]);
    if (OWN in data) savedName = data[OWN];
    if (STYLE in data) {
      enabled = data[STYLE] === "slider";
      observer.disconnect();
      if (enabled) observer.observe(document.documentElement, { childList: true, subtree: true });
    }
    sync();
  }

  const keys = [STYLE, STEPS, LANG, OWN];
  chrome.storage.local.get(keys).then((data) => life.active && configure({ [LANG]: null, [STEPS]: null, ...data }));
  life.changes((changes, area) => {
    if (area !== "local") return;
    const changed = keys.filter((key) => changes[key]);
    if (changed.length) configure(Object.fromEntries(changed.map((key) => [key, changes[key].newValue])));
  });
  globalThis.KickModPageState?.onChange(() => { KickModGesture.cancel(); schedule(); });
  life.listen(globalThis.navigation, "navigatesuccess", () => { KickModGesture.cancel(); schedule(); });

  return () => {
    configure({ [STYLE]: "standard" });
  };
});
