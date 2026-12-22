/*
 * "KickMod — Warning" accordion and the Quick Buttons presets editor. Loaded before popup.js; uses
 * its t(), byId() and node() at run time. The page side is content/kick-quick-macros.js.
 */
const QUICK_KEY = "kickmod:quickButtons";
const { QUICK_PRESETS_KEY, QUICK_LIMITS } = KickModFeatures;
// at most 3 messages per click, whatever an older version or a settings file saved
const QUICK_MAX_COUNT = Math.min(3, QUICK_LIMITS.count);

let quickPresets = []; // [{ id, title, message, count }], in the order the dropdown shows them

const newPresetId = () =>
  globalThis.crypto?.randomUUID?.() || `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

function saveQuickPresets() {
  // saved on every edit: closing the popup fires no change event
  chrome.storage.local.set({ [QUICK_PRESETS_KEY]: quickPresets });
}

function clampCount(text) {
  const value = Number(text);
  if (String(text).trim() === "" || !Number.isFinite(value)) {
    return null;
  }
  return Math.min(QUICK_MAX_COUNT, Math.max(1, Math.floor(value)));
}

function quickIconButton(label, text, onClick, extraClass) {
  const button = node("button", `quick-icon${extraClass ? ` ${extraClass}` : ""}`, text);
  button.type = "button";
  button.title = label;
  button.setAttribute("aria-label", label);
  button.addEventListener("click", onClick);
  return button;
}

function moveQuickPreset(index, step) {
  const target = index + step;
  if (target < 0 || target >= quickPresets.length) {
    return;
  }
  [quickPresets[index], quickPresets[target]] = [quickPresets[target], quickPresets[index]];
  saveQuickPresets();
  renderQuickList({ id: quickPresets[target].id, part: step < 0 ? "up" : "down" });
}

function quickItem(preset, index) {
  const item = node("div", "quick-item");
  item.dataset.id = preset.id;

  const title = node("input", "text-input quick-title");
  title.type = "text";
  title.maxLength = QUICK_LIMITS.title;
  title.placeholder = t("quickTitle");
  title.setAttribute("aria-label", t("quickTitle"));
  title.dir = "auto";
  title.spellcheck = false;
  title.autocomplete = "off";
  title.value = preset.title;
  title.addEventListener("input", () => {
    preset.title = title.value;
    saveQuickPresets();
  });

  const times = node("label", "minutes-field quick-times");
  times.title = t("quickCount");
  const count = node("input");
  count.type = "number";
  count.min = "1";
  count.max = String(QUICK_MAX_COUNT);
  count.step = "1";
  count.inputMode = "numeric";
  count.setAttribute("aria-label", t("quickCount"));
  count.value = String(preset.count);
  count.addEventListener("input", () => {
    const value = clampCount(count.value);
    if (value !== null) {
      preset.count = value;
      saveQuickPresets();
    }
  });
  count.addEventListener("change", () => {
    count.value = String(preset.count);
  });
  times.append(node("span", "minutes-unit", "×"), count);

  const up = quickIconButton(t("quickUp"), "↑", () => moveQuickPreset(index, -1));
  up.dataset.part = "up";
  up.disabled = index === 0;
  const down = quickIconButton(t("quickDown"), "↓", () => moveQuickPreset(index, 1));
  down.dataset.part = "down";
  down.disabled = index === quickPresets.length - 1;
  const remove = quickIconButton(
    t("quickDelete"),
    "×",
    () => {
      quickPresets = quickPresets.filter((other) => other.id !== preset.id);
      saveQuickPresets();
      renderQuickList();
      byId("quickAddBtn").focus();
    },
    "is-danger"
  );

  const row = node("div", "quick-row");
  row.append(title, times, up, down, remove);

  const message = node("textarea", "text-input quick-message");
  message.rows = 2;
  message.maxLength = QUICK_LIMITS.message;
  message.placeholder = t("quickMessage");
  message.setAttribute("aria-label", t("quickMessage"));
  message.dir = "auto";
  message.value = preset.message;
  // a chat message is one line
  message.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
    }
  });
  message.addEventListener("input", () => {
    if (/[\r\n]/.test(message.value)) {
      message.value = message.value.replace(/[\r\n]+/g, " ");
    }
    preset.message = message.value;
    saveQuickPresets();
  });

  item.append(row, message);
  return item;
}

/** Rebuilt only when presets are added, moved or removed, so typing keeps its focus. */
function renderQuickList(focus) {
  byId("quickList").replaceChildren(...quickPresets.map(quickItem));
  byId("quickPresetsCount").textContent = String(quickPresets.length);
  byId("quickEmpty").textContent = quickPresets.length ? "" : t("quickEmpty");
  byId("quickAddBtn").disabled = quickPresets.length >= QUICK_LIMITS.presets;
  if (focus) {
    const item = byId("quickList").querySelector(`[data-id="${CSS.escape(focus.id)}"]`);
    const target = item?.querySelector(focus.part === "title" ? ".quick-title" : `[data-part="${focus.part}"]`);
    (target && !target.disabled ? target : item?.querySelector(".quick-title"))?.focus();
  }
}

function setQuickPanel(open) {
  byId("quickSetting").classList.toggle("open", open);
  byId("quickPresetsTrigger").setAttribute("aria-expanded", String(open));
}

function renderQuickText() {
  byId("warningTitle").textContent = `KickMod — ${t("warningTitle")}`;
  byId("warningText").textContent = t("warningText");
  byId("quickButtonsLabel").textContent = t("quickButtonsToggle");
  byId("quickButtonsHint").textContent = t("quickButtonsHint");
  byId("quickPresetsTitle").textContent = t("quickPresets");
  byId("quickAddBtn").textContent = `+ ${t("quickAdd")}`;
  renderQuickList();
}

/**
 * Opens the Templates list (Moderation → Quick Replies) and focuses the first thing to use in it.
 * Called by options-shell.js for the "quick-templates" target: the "Configure templates" button in
 * the quick buttons' list on Kick's chat opens the settings there. The shell has already scrolled
 * the section into view.
 */
function openTemplates() {
  setQuickPanel(true);
  // focus once the list has unfolded: while it is still hidden it cannot take focus
  const target = quickPresets.length ? byId("quickPresetsTrigger") : byId("quickAddBtn");
  const panel = byId("quickPresetsPanel");
  if (getComputedStyle(panel).visibility === "visible") {
    target.focus({ preventScroll: true });
  } else {
    panel.addEventListener("transitionend", () => target.focus({ preventScroll: true }), { once: true });
  }
}

function syncQuickToggle(value) {
  const on = value === true;
  byId("quickButtonsToggle").checked = on;
  byId("quickSetting").classList.toggle("is-off", !on);
}

/** Put the stored values into the controls. Called by reloadSettings() in popup.js. */
function applyQuick(data) {
  syncQuickToggle(data[QUICK_KEY]);
  quickPresets = KickModFeatures.cleanPresets(data[QUICK_PRESETS_KEY], true);
  // presets saved with more than 3 repeats are brought down to 3, and saved that way
  const over = quickPresets.filter((preset) => preset.count > QUICK_MAX_COUNT);
  over.forEach((preset) => {
    preset.count = QUICK_MAX_COUNT;
  });
  if (over.length) {
    saveQuickPresets();
  }
  renderQuickList();
}

function wireQuick() {
  // the KickMod warning on Home is always open (no fold-out to wire)

  byId("quickButtonsToggle").addEventListener("change", (event) => {
    chrome.storage.local.set({ [QUICK_KEY]: event.target.checked });
    syncQuickToggle(event.target.checked);
  });
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes[QUICK_KEY]) syncQuickToggle(changes[QUICK_KEY].newValue);
  });
  byId("quickPresetsTrigger").addEventListener("click", () => {
    setQuickPanel(!byId("quickSetting").classList.contains("open"));
  });
  byId("quickAddBtn").addEventListener("click", () => {
    if (quickPresets.length >= QUICK_LIMITS.presets) {
      return;
    }
    const preset = { id: newPresetId(), title: "", message: "", count: 1 };
    quickPresets.push(preset);
    saveQuickPresets();
    setQuickPanel(true);
    renderQuickList({ id: preset.id, part: "title" });
  });
}
