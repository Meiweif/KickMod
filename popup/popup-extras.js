/*
 * "Badge & Appearance", message highlighting and "Export & Import" for the popup. Loaded before
 * popup.js; uses its t(), byId() and node() at run time. Colours, tiers and roles: lib/look.js.
 */
const EXTRA_KEYS = {
  player: "kickmod:playerControls",
  adblock: "kickmod:adblock",
  showOwn: "kickmod:badgeShowOwn",
  showOthers: "kickmod:badgeShowOthers",
  colorOn: "kickmod:nameColorOn",
  color: "kickmod:nameColor",
  oldBadge: "kickmod:userBadge",
  highlight: "kickmod:highlight",
  roleColors: "kickmod:highlightColors",
  hideNew: "kickmod:hideNewMessages",
  smooth: "kickmod:smooth",
  smoothLevel: "kickmod:smoothLevel",
  wheelVolume: "kickmod:wheelVolume",
  modLog: "kickmod:modLog",
  keepBanned: "kickmod:keepBanned",
  typing: "kickmod:typingIndicator",
  sevenTv: "kickmod:sevenTv",
  activeSeconds: "kickmod:activeSeconds"
};

const { NAME_COLORS, NAME_EFFECTS, DEFAULT_NAME_COLOR, TIERS, ROLES } = KickModLook;

const HOTKEYS_KEY = "kickmod:hotkeys"; // { feature id: "Alt+B" }
const FEATURE_NAMES_KEY = "kickmod:featureNames"; // the same ids, named for the note shown on a press
let hotkeys = {};
let recording = null; // { id, button } while a row waits for a key

let activeSeconds = 0;
let nameColor = DEFAULT_NAME_COLOR;
let highlighted = KickModLook.highlightSettings();
let roleColors = {}; // role id -> "#rrggbb" picked here; a role left out keeps Kick's badge colour
let roleColorTimer = null;

// ------------------------------------------------------------ progress and colour

/** A tier's badge. */
function tierBadge(index) {
  const badge = node("span", "km-tier");
  badge.dataset.kmTier = String(index);
  badge.innerHTML = KickModLook.BADGE_GLYPH; // constant markup
  badge.setAttribute("aria-hidden", "true");
  return badge;
}

/** Every tier with its badge, what it takes and whether it is yours yet. */
function renderRoadmap(current) {
  byId("tierRoadmap").replaceChildren(
    ...TIERS.map((tier, index) => {
      const state = index === current ? "current" : index < current ? "done" : "locked";
      const row = node("li", `roadmap-row is-${state}`);
      const text = node("span", "roadmap-text");
      text.append(
        node("strong", null, tier.name),
        node("small", null, t(`tierLook${index}`)),
        node("small", "roadmap-need", tier.seconds ? t(`tierNeed${index}`) : t("tierStart"))
      );
      const label = { current: "tierCurrent", done: "tierUnlocked", locked: "tierLocked" }[state];
      row.append(tierBadge(index), text, node("span", "roadmap-state", t(label)));
      return row;
    })
  );
}

function renderProgress() {
  const index = KickModLook.tierFor(activeSeconds);
  const tier = TIERS[index];
  const next = TIERS[index + 1];
  const share = next ? (activeSeconds - tier.seconds) / (next.seconds - tier.seconds) : 1;
  const split = (seconds) => ({ h: Math.floor(seconds / 3600), m: Math.floor((seconds % 3600) / 60) });
  const fill = (text, values) => Object.entries(values).reduce((out, [k, v]) => out.replace(`{${k}}`, v), text);

  byId("tierName").textContent = tier.name;
  byId("tierTime").textContent = fill(t("progressTime"), split(activeSeconds));
  byId("tierNext").textContent = next
    ? fill(t("progressNext"), { ...split(Math.ceil((next.seconds - activeSeconds) / 60) * 60), tier: next.name })
    : t("progressMax");
  byId("tierFill").style.width = `${Math.round(share * 100)}%`;
  byId("tierBar").setAttribute("aria-valuenow", String(Math.round(share * 100)));
  byId("tierBar").setAttribute("aria-label", t("progressTitle"));
  byId("previewBadge").dataset.kmTier = String(index);
  renderRoadmap(index);
}

function renderSmooth() {
  byId("smoothValue").textContent = byId("smoothLevel").value;
  byId("smoothLevel").disabled = !byId("smoothToggle").checked;
}

// ------------------------------------------------------------ hotkeys

const featureName = (feature) => (feature.suffix ? `${t(feature.label)}: ${feature.suffix}` : t(feature.label));
const shown = (combo) => combo.split("+").join(" + ");

function setHotkeyStatus(text, failed) {
  byId("hotkeysStatus").textContent = text;
  byId("hotkeysStatus").classList.toggle("is-error", Boolean(failed));
}

function saveHotkeys() {
  chrome.storage.local.set({ [HOTKEYS_KEY]: hotkeys });
}

function stopRecording() {
  if (recording) {
    recording = null;
    renderHotkeys();
  }
}

function renderHotkeys() {
  const features = KickModFeatures.all();
  const heading = { main: t("hotkeysMain"), roles: t("highlightTitle"), hide: t("hideLabel") };
  const rows = [];
  let group = null;
  features.forEach((feature) => {
    if (feature.group !== group) {
      group = feature.group;
      rows.push(node("h3", "hotkey-group", heading[group]));
    }
    const row = node("div", "hotkey-row");
    const key = node("button", "key-btn");
    key.type = "button";
    const listening = recording?.id === feature.id;
    key.textContent = listening ? t("hotkeyPress") : hotkeys[feature.id] ? shown(hotkeys[feature.id]) : t("hotkeyNone");
    key.classList.toggle("is-set", Boolean(hotkeys[feature.id]));
    key.classList.toggle("is-listening", listening);
    key.addEventListener("click", () => {
      recording = { id: feature.id };
      setHotkeyStatus("");
      renderHotkeys();
      byId("hotkeysList").querySelector(".is-listening")?.focus();
    });
    const clear = node("button", "key-clear", "×");
    clear.type = "button";
    clear.setAttribute("aria-label", t("hotkeyClear"));
    clear.title = t("hotkeyClear");
    clear.style.visibility = hotkeys[feature.id] ? "visible" : "hidden";
    clear.addEventListener("click", () => {
      delete hotkeys[feature.id];
      saveHotkeys();
      setHotkeyStatus("");
      renderHotkeys();
    });
    row.append(node("span", "hotkey-name", featureName(feature)), key, clear);
    rows.push(row);
  });
  byId("hotkeysList").replaceChildren(...rows);
  // the page names a switch in the language chosen here
  chrome.storage.local.set({ [FEATURE_NAMES_KEY]: Object.fromEntries(features.map((feature) => [feature.id, featureName(feature)])) });
}

/** While a row listens, the next key (or modifier + key) is its hotkey. */
function onRecordKey(event) {
  if (!recording) {
    return;
  }
  event.preventDefault();
  event.stopPropagation();
  if (event.key === "Escape") {
    stopRecording();
    return;
  }
  const combo = KickModFeatures.comboOf(event);
  if (!combo) {
    return; // only a modifier so far
  }
  const taken = Object.keys(hotkeys).find((id) => hotkeys[id] === combo && id !== recording.id);
  if (taken) {
    const other = KickModFeatures.all().find((feature) => feature.id === taken);
    setHotkeyStatus(t("hotkeyTaken", { key: shown(combo), name: other ? featureName(other) : taken }), true);
    stopRecording();
    return;
  }
  hotkeys[recording.id] = combo;
  saveHotkeys();
  setHotkeyStatus("");
  stopRecording();
}

function renderColor() {
  const on = byId("colorToggle").checked;
  byId("swatches").classList.toggle("is-off", !on);
  byId("swatches").querySelectorAll("button").forEach((swatch) => {
    swatch.setAttribute("aria-checked", String(swatch.dataset.color === nameColor));
    swatch.disabled = !on;
  });
  const preview = byId("previewName");
  const effect = on ? KickModLook.effectOf(nameColor) : null;
  if (effect) {
    preview.dataset.kmFx = effect;
  } else {
    delete preview.dataset.kmFx;
  }
  preview.style.color = on && !effect ? nameColor : "";
  byId("previewBadge").classList.toggle("hidden", !byId("showOwnToggle").checked);
}

function applyExtras(data) {
  const fallback = data[EXTRA_KEYS.oldBadge] !== false;
  byId("playerToggle").checked = data[EXTRA_KEYS.player] !== false;
  byId("adblockToggle").checked = data[EXTRA_KEYS.adblock] === true;
  byId("wheelVolumeToggle").checked = data[EXTRA_KEYS.wheelVolume] === true;
  byId("hideNewToggle").checked = data[EXTRA_KEYS.hideNew] !== false;
  byId("smoothToggle").checked = data[EXTRA_KEYS.smooth] === true;
  const level = Number.isInteger(data[EXTRA_KEYS.smoothLevel]) ? data[EXTRA_KEYS.smoothLevel] : 5;
  byId("smoothLevel").value = String(Math.min(10, Math.max(1, level)));
  renderSmooth();
  byId("sevenTvToggle").checked = data[EXTRA_KEYS.sevenTv] !== false;
  byId("modLogToggle").checked = data[EXTRA_KEYS.modLog] === true;
  byId("keepBannedToggle").checked = data[EXTRA_KEYS.keepBanned] !== false;
  byId("typingToggle").checked = data[EXTRA_KEYS.typing] === true;
  byId("showOwnToggle").checked = data[EXTRA_KEYS.showOwn] ?? fallback;
  byId("showOthersToggle").checked = data[EXTRA_KEYS.showOthers] ?? fallback;
  byId("colorToggle").checked = Boolean(data[EXTRA_KEYS.colorOn]);
  nameColor = data[EXTRA_KEYS.color] || DEFAULT_NAME_COLOR;
  activeSeconds = Number(data[EXTRA_KEYS.activeSeconds]) || 0;
  hotkeys = Object.fromEntries(
    Object.entries(data[HOTKEYS_KEY] || {}).filter(([, combo]) => KickModFeatures.validCombo(combo))
  );
  highlighted = KickModLook.highlightSettings(data[EXTRA_KEYS.highlight]);
  document.querySelectorAll("[data-role]").forEach((box) => {
    box.checked = highlighted[box.dataset.role];
  });
  roleColors = KickModLook.roleColors(data[EXTRA_KEYS.roleColors]);
  ROLES.forEach(showRoleColor);
  renderColor();
  renderProgress();
}

function renderExtraText() {
  const labels = {
    playerToggleLabel: "playerToggle",
    adblockToggleLabel: "adblockToggle",
    hideNewLabel: "hideNew",
    smoothLabel: "smooth",
    wheelVolumeLabel: "wheelVolume",
    sevenTvLabel: "sevenTv",
    modLogLabel: "modLog",
    keepBannedLabel: "keepBanned",
    keepBannedHint: "keepBannedHint",
    typingLabel: "typing",
    typingHint: "typingHint",
    appearanceTitle: "appearanceTitle",
    effectsTitle: "effectsTitle",
    highlightTitle: "highlightTitle",
    highlightHint: "highlightHint",
    progressTitle: "progressTitle",
    colorToggleLabel: "nameColorToggle",
    colorToggleHint: "nameColorHint",
    previewName: "previewName",
    showOwnLabel: "showOwn",
    showOwnHint: "showOwnHint",
    showOthersLabel: "showOthers",
    showOthersHint: "showOthersHint",
    backupTitle: "backupTitle",
    backupHint: "backupHint",
    exportSettingsBtn: "exportBtn",
    importSettingsBtn: "importBtn"
  };
  Object.entries(labels).forEach(([id, key]) => {
    byId(id).textContent = t(key);
  });
  Object.keys(BACKUP).forEach((category) => {
    byId(`cat-${category}`).textContent = t(`cat_${category}`);
  });
  byId("swatches").setAttribute("aria-label", t("nameColorToggle"));
  byId("hotkeysTitle").textContent = t("hotkeysTitle");
  byId("hotkeysHint").textContent = t("hotkeysHint");
  ROLES.forEach(showRoleColor);
  renderHotkeys();
  byId("backupStatus").textContent = "";
  renderProgress();
}

// ------------------------------------------------------------ role colours

/** One role: its sample (a label for the switch), a colour swatch, a reset and the switch. */
function roleRow(role) {
  const row = node("div", "role-row");
  row.dataset.roleRow = role.id;
  const box = node("input", "switch");
  box.type = "checkbox";
  box.id = `role-${role.id}`;
  box.setAttribute("role", "switch");
  box.dataset.role = role.id;
  box.checked = highlighted[role.id];
  box.addEventListener("change", () => {
    highlighted = { ...highlighted, [role.id]: box.checked };
    chrome.storage.local.set({ [EXTRA_KEYS.highlight]: highlighted });
  });
  // Kick's own role names, the same in every language
  const sample = node("label", "role-sample", role.name);
  sample.htmlFor = box.id;

  const color = node("input", "color-swatch");
  color.type = "color";
  color.dataset.roleColor = role.id;
  color.addEventListener("input", () => {
    roleColors = { ...roleColors, [role.id]: color.value.toLowerCase() };
    showRoleColor(role);
    saveRoleColors();
  });
  const reset = node("button", "role-reset", "↺");
  reset.type = "button";
  reset.dataset.roleReset = role.id;
  reset.addEventListener("click", () => {
    const { [role.id]: _dropped, ...rest } = roleColors;
    roleColors = rest;
    showRoleColor(role);
    saveRoleColors(true);
  });
  row.append(sample, color, reset, box);
  return row;
}

/** The row's sample, swatch and reset button show the picked colour, or the role's own. */
function showRoleColor(role) {
  const row = document.querySelector(`[data-role-row="${role.id}"]`);
  if (!row) {
    return;
  }
  const picked = roleColors[role.id];
  row.style.setProperty("--km-role", picked || role.color);
  row.querySelector("[data-role-color]").value = picked || role.color;
  const reset = row.querySelector("[data-role-reset]");
  reset.hidden = !picked;
  reset.title = t("roleColorReset");
  reset.setAttribute("aria-label", `${t("roleColorReset")}: ${role.name}`);
  row.querySelector("[data-role-color]").setAttribute("aria-label", `${t("roleColorPick")}: ${role.name}`);
}

/** Saved while dragging (chat repaints live), at most every 80 ms; closing the popup keeps the last. */
function saveRoleColors(now) {
  clearTimeout(roleColorTimer);
  const write = () => chrome.storage.local.set({ [EXTRA_KEYS.roleColors]: roleColors });
  if (now) {
    write();
  } else {
    roleColorTimer = setTimeout(write, 80);
  }
}

// ------------------------------------------------------------ export and import

const isBoolean = (value) => typeof value === "boolean";
const flag = (fallback) => ({ fallback, valid: isBoolean });

/** category -> storage key -> default and validator. Only what is listed here can be imported. */
const BACKUP = {
  hide: {
    "kickmod:hide": {
      fallback: {},
      valid: (value) => Boolean(value) && typeof value === "object" && !Array.isArray(value) && Object.values(value).every(isBoolean),
      clean: (value) =>
        Object.fromEntries(
          Object.entries(HIDE_GROUPS).flatMap(([group, items]) =>
            // 1.9.0 saved one flag per group
            items.map((item) => [item, Boolean(value[item] || value[group])])
          )
        )
    }
  },
  chat: {
    "kickmod:altPause": flag(true),
    "kickmod:hideNewMessages": flag(true),
    "kickmod:smooth": flag(false),
    "kickmod:sevenTv": flag(true),
    "kickmod:followSort": flag(true),
    "kickmod:followPins": flag(true),
    "kickmod:followSortMode": { fallback: "default", valid: (value) => ["default", "desc", "asc"].includes(value) },
    "kickmod:followPinned": {
      fallback: [],
      valid: (value) => Array.isArray(value) && value.length <= 500 && value.every((slug) => typeof slug === "string" && /^[a-z0-9._-]{1,40}$/.test(slug))
    },
    "kickmod:smoothLevel": { fallback: 5, valid: (value) => Number.isInteger(value) && value >= 1 && value <= 10 },
    "kickmod:headerButton": flag(true),
    "kickmod:followCounter": flag(false),
    "kickmod:quickButtons": flag(true),
    "kickmod:rewardsTimer": flag(true),
    "kickmod:dropsTracker": flag(true),
    "kickmod:eventsTracker": flag(true),
    "kickmod:autoRules": flag(true),
    "kickmod:chatHighlights": flag(true),
    "kickmod:hlKeywords": { fallback: "", valid: (value) => typeof value === "string" && value.length <= 500 },
    "kickmod:hlUsers": { fallback: "", valid: (value) => typeof value === "string" && value.length <= 500 },
    "kickmod:hlColor": { fallback: "#00d17a", valid: (value) => typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value) },
    "kickmod:hlColorOn": flag(true),
    "kickmod:hlSound": flag(false),
    "kickmod:chatSearch": flag(true),
    "kickmod:sessionStats": flag(true),
    "kickmod:hlTone": { fallback: "chime", valid: (value) => KickModSounds.TONES.includes(value) },
    "kickmod:hlVolume": { fallback: 60, valid: (value) => Number.isInteger(value) && value >= 0 && value <= 100 },
    "kickmod:quickPresets": {
      fallback: [],
      valid: KickModFeatures.validPresets,
      clean: (value) => KickModFeatures.cleanPresets(value, true)
    },
    "kickmod:highlight": {
      fallback: {},
      valid: (value) => Boolean(value) && typeof value === "object" && !Array.isArray(value) && Object.values(value).every(isBoolean),
      clean: (value) => KickModLook.highlightSettings(value)
    },
    "kickmod:highlightColors": {
      fallback: {},
      valid: (value) => Boolean(value) && typeof value === "object" && !Array.isArray(value),
      clean: (value) => KickModLook.roleColors(value)
    }
  },
  moderation: {
    "kickmod:quickTimeout": {
      fallback: null,
      valid: (value) => value === null || (Number.isInteger(value) && value >= 1 && value <= 10080)
    },
    "kickmod:banReason": { fallback: "", valid: (value) => typeof value === "string" && value.length <= 100 },
    "kickmod:timeoutReason": { fallback: "", valid: (value) => typeof value === "string" && value.length <= 100 },
    "kickmod:modLog": flag(false),
    "kickmod:keepBanned": flag(true),
    "kickmod:typingIndicator": flag(false)
  },
  badge: {
    "kickmod:badgeShowOwn": flag(true),
    "kickmod:badgeShowOthers": flag(true),
    "kickmod:nameColorOn": flag(false),
    "kickmod:nameColor": { fallback: DEFAULT_NAME_COLOR, valid: KickModLook.validNameStyle }
  },
  hotkeys: {
    "kickmod:hotkeys": {
      fallback: {},
      valid: (value) => Boolean(value) && typeof value === "object" && !Array.isArray(value) && Object.values(value).every(KickModFeatures.validCombo),
      clean: (value) => Object.fromEntries(Object.entries(value).filter(([id]) => KickModFeatures.all().some((feature) => feature.id === id)))
    }
  },
  player: {
    "kickmod:playerControls": flag(true),
    "kickmod:adblock": flag(false),
    "kickmod:wheelVolume": flag(false),
    "kickmod:lang": { fallback: "en", valid: (value) => Object.hasOwn(KickModLang.LOCALES, value) }
  }
};
const MAX_FILE_BYTES = 100 * 1024;

async function buildBackup(categories) {
  const stored = await chrome.storage.local.get(null);
  // what the popup shows for keys never saved
  if (stored[EXTRA_KEYS.oldBadge] === false) {
    stored[EXTRA_KEYS.showOwn] ??= false;
    stored[EXTRA_KEYS.showOthers] ??= false;
  }
  stored["kickmod:lang"] ??= lang;
  const settings = {};
  categories.forEach((category) => {
    settings[category] = Object.fromEntries(
      Object.entries(BACKUP[category]).map(([key, rule]) => {
        const value = stored[key] === undefined ? rule.fallback : stored[key];
        return [key, rule.clean ? rule.clean(value) : value];
      })
    );
  });
  return { app: "KickMod", format: 1, exportedAt: new Date().toISOString(), settings };
}

/** The values a file may restore, and how many known entries were rejected. Null: not our file. */
function readBackup(text) {
  let file;
  try {
    file = JSON.parse(text);
  } catch {
    return null;
  }
  if (file?.app !== "KickMod" || file.format !== 1 || !file.settings || typeof file.settings !== "object") {
    return null;
  }
  const values = {};
  let skipped = 0;
  Object.entries(BACKUP).forEach(([category, rules]) => {
    Object.entries(rules).forEach(([key, rule]) => {
      const section = file.settings[category];
      if (!section || !Object.hasOwn(section, key)) {
        return;
      }
      const value = section[key];
      if (rule.valid(value)) {
        values[key] = rule.clean ? rule.clean(value) : value;
      } else {
        skipped += 1;
      }
    });
  });
  return Object.keys(values).length ? { values, skipped } : null;
}

function backupStatus(text, failed) {
  byId("backupStatus").textContent = text;
  byId("backupStatus").classList.toggle("is-error", Boolean(failed));
}

async function exportSettings() {
  const categories = [...document.querySelectorAll("[data-backup]:checked")].map((box) => box.dataset.backup);
  if (!categories.length) {
    backupStatus(t("exportNone"), true);
    return;
  }
  const json = JSON.stringify(await buildBackup(categories), null, 2);
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([json], { type: "application/json" }));
  link.download = `kickmod-settings-${new Date().toISOString().slice(0, 10)}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  backupStatus(t("exported"));
}

async function importSettings(file) {
  const result = file && file.size <= MAX_FILE_BYTES ? readBackup(await file.text()) : null;
  if (!result) {
    backupStatus(t("importInvalid"), true);
    return;
  }
  await chrome.storage.local.set(result.values);
  await reloadSettings(); // popup.js: every control and the language
  const parts = [t("imported", { n: Object.keys(result.values).length })];
  if (result.skipped) {
    parts.push(t("importSkipped", { n: result.skipped }));
  }
  backupStatus(parts.join(" · "));
}

// ------------------------------------------------------------ wiring

function wireExtras() {
  byId("previewBadge").innerHTML = KickModLook.BADGE_GLYPH; // constant markup
  const save = (key, value) => chrome.storage.local.set({ [key]: value });
  const toggles = {
    playerToggle: EXTRA_KEYS.player,
    hideNewToggle: EXTRA_KEYS.hideNew,
    smoothToggle: EXTRA_KEYS.smooth,
    wheelVolumeToggle: EXTRA_KEYS.wheelVolume,
    modLogToggle: EXTRA_KEYS.modLog,
    keepBannedToggle: EXTRA_KEYS.keepBanned,
    typingToggle: EXTRA_KEYS.typing,
    sevenTvToggle: EXTRA_KEYS.sevenTv,
    showOwnToggle: EXTRA_KEYS.showOwn,
    showOthersToggle: EXTRA_KEYS.showOthers,
    colorToggle: EXTRA_KEYS.colorOn
  };
  // Adblock: no extra permission; content/kick-adblock-page.js swaps in Kick's ad-free streams
  byId("adblockToggle").addEventListener("change", (event) => {
    save(EXTRA_KEYS.adblock, event.target.checked);
  });
  Object.entries(toggles).forEach(([id, key]) => {
    byId(id).addEventListener("change", (event) => {
      save(key, event.target.checked);
      if (id === "colorToggle") {
        save(EXTRA_KEYS.color, nameColor);
      }
      renderColor();
    });
  });

  const swatchFor = (value, name, className) => {
    const swatch = node("button", className);
    swatch.type = "button";
    swatch.dataset.color = value;
    swatch.setAttribute("role", "radio");
    swatch.setAttribute("aria-label", name);
    swatch.title = name;
    swatch.addEventListener("click", () => {
      nameColor = value;
      save(EXTRA_KEYS.color, value);
      renderColor();
    });
    return swatch;
  };
  byId("colorSwatches").replaceChildren(
    ...NAME_COLORS.map((color) => {
      const swatch = swatchFor(color, color, "swatch");
      swatch.style.setProperty("--swatch", color);
      return swatch;
    })
  );
  byId("effectSwatches").replaceChildren(
    ...NAME_EFFECTS.map((effect) => {
      const swatch = swatchFor(`fx:${effect.id}`, effect.name, "effect-swatch");
      const word = node("span", null, effect.name);
      word.dataset.kmFx = effect.id; // the name shows its own effect
      swatch.appendChild(word);
      return swatch;
    })
  );

  byId("highlightList").replaceChildren(...ROLES.map(roleRow));

  // saved while sliding: closing the popup fires no change event
  byId("smoothLevel").addEventListener("input", (event) => {
    save(EXTRA_KEYS.smoothLevel, Number(event.target.value));
    renderSmooth();
  });
  byId("smoothToggle").addEventListener("change", renderSmooth);

  byId("hotkeysTrigger").addEventListener("click", () => {
    byId("hotkeysTrigger").setAttribute("aria-expanded", String(byId("hotkeys").classList.toggle("open")));
  });
  document.addEventListener("keydown", onRecordKey, true);
  document.addEventListener(
    "click",
    (event) => {
      if (recording && !event.target.closest?.(".is-listening")) {
        stopRecording(); // a click elsewhere gives up
      }
    },
    true
  );

  byId("backupTrigger").addEventListener("click", () => {
    byId("backupTrigger").setAttribute("aria-expanded", String(byId("backup").classList.toggle("open")));
  });
  byId("exportSettingsBtn").addEventListener("click", exportSettings);
  byId("importSettingsBtn").addEventListener("click", () => byId("importFile").click());
  byId("importFile").addEventListener("change", async (event) => {
    await importSettings(event.target.files[0]);
    event.target.value = ""; // the same file can be chosen again
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes[EXTRA_KEYS.activeSeconds]) {
      activeSeconds = Number(changes[EXTRA_KEYS.activeSeconds].newValue) || 0;
      renderProgress();
    }
  });
}
