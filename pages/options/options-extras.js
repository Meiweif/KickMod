/*
 * "Badge & Appearance", message highlighting and "Export & Import" for the popup. Loaded before
 * popup.js; uses its t(), byId() and node() at run time. Colours, tiers and roles: lib/look.js.
 */
const EXTRA_KEYS = {
  player: "kickmod:playerControls",
  catchUp: "kickmod:catchUpLive",
  delay: "kickmod:catchDelay",
  modStyle: "kickmod:modStyle",
  modSteps: "kickmod:modDurations",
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
  volumeBoost: "kickmod:volumeBoost",
  hiddenViewers: "kickmod:hiddenViewers", // the real count where a streamer hid it (content/kick-viewers.js)
  compressor: "kickmod:audioCompressor", // shows the player button (content/kick-compressor.js), which turns compression on and off
  vodDownload: "kickmod:vodDownload", // the Download VOD button (content/kick-vod.js)
  modVisibility: "kickmod:modVisibility",
  dimDeleted: "kickmod:dimDeleted",
  sendKeep: "kickmod:sendKeep",
  repeatMessage: "kickmod:repeatMessage",
  typing: "kickmod:typingIndicator",
  bulkMod: "kickmod:bulkMod", // the bulk ban / unban icon by the chat title (content/kick-bulk-mod.js)
  bulkCooldown: "kickmod:bulkModCooldown", // seconds between two of its actions
  charCounter: "kickmod:charCounter", // "N / 500" by Kick's message box (content/kick-char-counter.js)
  cmdResponder: "kickmod:cmdResponder", // Command Auto-Responder (content/kick-command-responder.js)
  cmdRules: KickModFeatures.CMD_RULES_KEY, // [{ id, trigger, response }]
  cmdCooldown: KickModFeatures.CMD_COOLDOWN_KEY, // seconds, 5 at the least
  sevenTv: "kickmod:sevenTv",
  sevenTvInput: "kickmod:sevenTvInput", // 7TV pictures and suggestions in the message box
  activeSeconds: "kickmod:activeSeconds"
};

/** Seconds between two bulk ban / unban actions: whole, 2 to 60, 4 when unset. */
function clampCooldown(value) {
  const number = Math.floor(Number(value));
  return Number.isFinite(number) && String(value ?? "").trim() !== "" ? Math.min(60, Math.max(2, number)) : 4;
}

const { CMD_LIMITS } = KickModFeatures;
let cmdRules = []; // [{ id, trigger, response }], as typed (cleaned again by the page script)

const { NAME_COLORS, NAME_EFFECTS, DEFAULT_NAME_COLOR, TIERS, ROLES } = KickModLook;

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
  byId("tierSpent").textContent = fill(t("progressSpent"), split(activeSeconds));
  byId("tierWhere").textContent = t("progressWhere");
  byId("tierTime").title = fill(t("progressTime"), split(activeSeconds));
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

/** Message-box previews need 7TV emotes: the switch under it rests while 7TV is off. */
function renderSevenTvInput() {
  const on = byId("sevenTvToggle").checked;
  byId("sevenTvInputRow").classList.toggle("is-off", !on);
  byId("sevenTvInputToggle").disabled = !on;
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
  // the bar by the heading shows the chosen look, dimmed while the colour is off
  const bar = byId("nameColorBar");
  const chosenEffect = KickModLook.effectOf(nameColor);
  if (chosenEffect) {
    bar.dataset.fxSwatch = chosenEffect;
    bar.style.background = "";
  } else {
    delete bar.dataset.fxSwatch;
    bar.style.background = nameColor;
  }
  bar.classList.toggle("is-off", !on);
  byId("previewBadge").classList.toggle("hidden", !byId("showOwnToggle").checked);
}

let modSteps = KickModFeatures.sliderDefaults;

function renderModSteps() {
  const list = byId("modSteps");
  // Keep the tab stops mounted when a blur saves and reorders the list.
  while (list.childElementCount > modSteps.length) list.lastElementChild.remove();
  modSteps.forEach((minutes, index) => {
    let chip = list.children[index];
    if (!chip) {
      chip = node("span", "chip");
      const edit = node("button", "step-edit");
      const remove = node("button", "step-remove", "×");
      edit.type = remove.type = "button";
      chip.append(edit, remove);
      list.append(chip);
    }
    const edit = chip.querySelector(".step-edit");
    const remove = chip.querySelector(".step-remove");
    chip.dataset.minutes = minutes;
    edit.textContent = KickModGesture.duration(lang, minutes);
    edit.title = t("modEdit");
    edit.setAttribute("aria-label", t("modEdit") + " · " + KickModLang.duration(lang, minutes));
    remove.disabled = modSteps.length === 1;
    remove.setAttribute("aria-label", t("quickDelete") + " " + edit.textContent);
  });
  byId("modError").textContent = "";
  byId("modMinutes").disabled = byId("modAdd").disabled = modSteps.length >= KickModFeatures.sliderLimit;
  showTrial();
}

function selectedStyle() {
  return byId("modStyle").querySelector("input:checked").value;
}

function showTrial() {
  const slider = selectedStyle() === "slider";
  byId("modStandardOptions").classList.toggle("hidden", slider);
  byId("modSliderOptions").classList.toggle("hidden", !slider);
  byId("modStyleHint").textContent = t(slider ? "modStyleHint" : "modStandardHint");
  KickModTrial.render(slider, modSteps);
}

function setStyle(style) {
  const mode = style === "slider" ? "slider" : "standard";
  byId("modStyle").querySelector(`[value="${mode}"]`).checked = true;
}

function renderModes(delay, style) {
  const select = byId("catchDelay");
  select.setAttribute("aria-label", t("catchDelay"));
  select.replaceChildren(...KickModFeatures.liveDelays.map((value) =>
    new Option(value === "auto" ? t("catchAuto") : KickModLang.duration(lang, Number(value), "second"), value)));
  select.value = KickModFeatures.liveDelays.includes(delay) ? delay : "auto";
  select.disabled = !byId("catchUpToggle").checked;
  setStyle(style);
  renderModSteps();
}

function wireModes(save) {
  byId("modStyle").addEventListener("change", () => {
    save(EXTRA_KEYS.modStyle, selectedStyle());
    showTrial();
  });
  byId("modReplay").addEventListener("click", showTrial);
  byId("catchDelay").addEventListener("change", (event) => save(EXTRA_KEYS.delay, event.target.value));
  byId("catchUpToggle").addEventListener("change", (event) => {
    byId("catchDelay").disabled = !event.target.checked;
  });
  const setSteps = (next) => {
    if (!KickModFeatures.validSteps(next)) return;
    modSteps = next;
    save(EXTRA_KEYS.modSteps, next);
    renderModSteps();
  };
  byId("modAddForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const minutes = byId("modMinutes").valueAsNumber;
    if (modSteps.includes(minutes)) {
      byId("modError").textContent = t("modDuplicate");
      return;
    }
    setSteps([...modSteps, minutes].sort((a, b) => a - b));
    byId("modMinutes").value = "";
  });
  const list = byId("modSteps");
  // Pointer down precedes blur. Saving the previous edit can move the
  // duration under the pointer before the browser dispatches click.
  let pressedMinutes;
  list.addEventListener("pointerdown", (event) => {
    pressedMinutes = event.target.closest(".chip")?.dataset.minutes;
  });
  list.addEventListener("click", (event) => {
    const target = event.target.closest("button");
    if (!target) return;
    const chip = event.detail && pressedMinutes
      ? list.querySelector(`[data-minutes="${pressedMinutes}"]`) : target.closest(".chip");
    pressedMinutes = null;
    if (!chip) return;
    const original = Number(chip.dataset.minutes);
    if (target.classList.contains("step-remove")) {
      setSteps(modSteps.filter((m) => m !== original));
      return;
    }
    const button = chip.querySelector(".step-edit");
    const input = node("input", "step-input");
    input.type = "number";
    input.inputMode = "numeric";
    input.min = "1";
    input.max = "10080";
    input.step = "1";
    input.required = true;
    input.value = String(original);
    input.setAttribute("aria-label", t("modEdit"));
    input.setAttribute("aria-describedby", "modRange modError");
    const error = byId("modError");
    error.textContent = "";
    button.hidden = true;
    button.after(input);

    function finish(cancel, focus) {
      input.removeEventListener("blur", onBlur);
      const minutes = input.valueAsNumber;
      const invalid = !input.validity.valid || !Number.isInteger(minutes);
      input.remove();
      button.hidden = false;
      // Another options tab may have replaced the list during this edit.
      if (!cancel && minutes !== original && modSteps.includes(original)) {
        if (invalid) error.textContent = t("modInvalid");
        else if (modSteps.includes(minutes)) error.textContent = t("modDuplicate");
        else {
          if (pressedMinutes === String(original)) pressedMinutes = String(minutes);
          setSteps(modSteps.map((m) => m === original ? minutes : m).sort((a, b) => a - b));
        }
      }
      if (focus) {
        const current = error.textContent || cancel ? original : minutes;
        (list.querySelector(`[data-minutes="${current}"] .step-edit`) || button).focus();
      }
    }
    const onBlur = () => finish(false, false);
    input.addEventListener("blur", onBlur);
    input.addEventListener("keydown", (e) => {
      if (e.isComposing || (e.key !== "Escape" && e.key !== "Enter")) return;
      e.preventDefault();
      e.stopPropagation();
      finish(e.key === "Escape", true);
    });
    input.focus();
    input.select();
  });
  byId("modStepsReset").addEventListener("click", () => {
    byId("modMinutes").value = "";
    setSteps(KickModFeatures.sliderDefaults);
  });
}

function applyExtras(data) {
  const fallback = data[EXTRA_KEYS.oldBadge] !== false;
  byId("playerToggle").checked = data[EXTRA_KEYS.player] !== false;
  byId("catchUpToggle").checked = data[EXTRA_KEYS.catchUp] === true;
  const savedSteps = data[EXTRA_KEYS.modSteps];
  modSteps = KickModFeatures.cleanSteps(savedSteps);
  if (KickModFeatures.readableSteps(savedSteps) && savedSteps.length > modSteps.length) {
    chrome.storage.local.set({ [EXTRA_KEYS.modSteps]: modSteps });
  }
  renderModes(data[EXTRA_KEYS.delay], data[EXTRA_KEYS.modStyle]);
  byId("adblockToggle").checked = data[EXTRA_KEYS.adblock] === true;
  byId("wheelVolumeToggle").checked = data[EXTRA_KEYS.wheelVolume] === true;
  byId("volumeBoostToggle").checked = data[EXTRA_KEYS.volumeBoost] !== false;
  byId("hiddenViewersToggle").checked = data[EXTRA_KEYS.hiddenViewers] !== false;
  byId("compressorToggle").checked = data[EXTRA_KEYS.compressor] === true;
  byId("vodToggle").checked = data[EXTRA_KEYS.vodDownload] !== false;
  byId("hideNewToggle").checked = data[EXTRA_KEYS.hideNew] !== false;
  byId("smoothToggle").checked = data[EXTRA_KEYS.smooth] === true;
  const level = Number.isInteger(data[EXTRA_KEYS.smoothLevel]) ? data[EXTRA_KEYS.smoothLevel] : 5;
  byId("smoothLevel").value = String(Math.min(10, Math.max(1, level)));
  renderSmooth();
  byId("sevenTvToggle").checked = data[EXTRA_KEYS.sevenTv] !== false;
  byId("sevenTvInputToggle").checked = data[EXTRA_KEYS.sevenTvInput] !== false;
  renderSevenTvInput();
  syncModVisibility(data[EXTRA_KEYS.modVisibility] ?? true);
  byId("dimDeletedToggle").checked = data[EXTRA_KEYS.dimDeleted] === true;
  byId("sendKeepToggle").checked = data[EXTRA_KEYS.sendKeep] === true;
  byId("repeatMessageToggle").checked = data[EXTRA_KEYS.repeatMessage] === true;
  byId("typingToggle").checked = data[EXTRA_KEYS.typing] === true;
  byId("bulkModToggle").checked = data[EXTRA_KEYS.bulkMod] === true;
  byId("bulkCooldownInput").value = String(clampCooldown(data[EXTRA_KEYS.bulkCooldown]));
  byId("charCounterToggle").checked = data[EXTRA_KEYS.charCounter] !== false;
  byId("cmdResponderToggle").checked = data[EXTRA_KEYS.cmdResponder] === true;
  byId("cmdCooldownInput").value = String(KickModFeatures.cleanCmdCooldown(data[EXTRA_KEYS.cmdCooldown]));
  cmdRules = KickModFeatures.cleanCmdRules(data[EXTRA_KEYS.cmdRules], true);
  renderCmdList();
  byId("showOwnToggle").checked = data[EXTRA_KEYS.showOwn] ?? fallback;
  byId("showOthersToggle").checked = data[EXTRA_KEYS.showOthers] ?? fallback;
  byId("colorToggle").checked = Boolean(data[EXTRA_KEYS.colorOn]);
  nameColor = data[EXTRA_KEYS.color] || DEFAULT_NAME_COLOR;
  activeSeconds = Number(data[EXTRA_KEYS.activeSeconds]) || 0;
  KickModHotkeys.load(data["kickmod:hotkeys"]);
  highlighted = KickModLook.highlightSettings(data[EXTRA_KEYS.highlight]);
  document.querySelectorAll("[data-role]").forEach((box) => {
    box.checked = highlighted[box.dataset.role];
  });
  roleColors = KickModLook.roleColors(data[EXTRA_KEYS.roleColors]);
  ROLES.forEach(showRoleColor);
  renderColor();
  renderProgress();
}

/** An effect's name in the page's language (English in en and ru, by choice); else its own. */
function effectName(effect) {
  const key = `fx_${effect.id}`;
  return t(key) === key ? effect.name : t(key);
}

/** The effect buttons are built once; their names follow the language. */
function renderEffectNames() {
  byId("effectSwatches").querySelectorAll(".effect-swatch").forEach((swatch) => {
    const effect = NAME_EFFECTS.find((item) => `fx:${item.id}` === swatch.dataset.color);
    if (effect) {
      const name = effectName(effect);
      swatch.title = name;
      swatch.setAttribute("aria-label", name);
      swatch.firstElementChild.textContent = name;
    }
  });
}

function renderExtraText() {
  renderEffectNames();
  const labels = {
    playerToggleLabel: "playerToggle",
    catchUpLabel: "catchUpLive",
    catchUpHint: "catchUpHint",
    catchDelayLabel: "catchDelay",
    modStyleLabel: "modStyle",
    modStandardLabel: "modStandard",
    modSliderLabel: "modSlider",
    modReplayText: "modReplay",
    modTryTitle: "modTryTitle",
    modTryHint: "modTryHint",
    modStepsLabel: "modSteps",
    modStepsReset: "modStepsReset",
    modMinutesUnit: "timeoutUnit",
    modAdd: "modAdd",
    modRange: "modRange",
    adblockToggleLabel: "adblockToggle",
    hideNewLabel: "hideNew",
    smoothLabel: "smooth",
    wheelVolumeLabel: "wheelVolume",
    volumeBoostLabel: "volumeBoost",
    volumeBoostHint: "volumeBoostHint",
    hiddenViewersLabel: "hiddenViewers",
    hiddenViewersHint: "hiddenViewersHint",
    compressorLabel: "compressorToggle",
    compressorHint: "compressorHint",
    vodLabel: "vodToggle",
    vodHint: "vodHint",
    sevenTvLabel: "sevenTv",
    modVisibilityLabel: "modVisibility",
    modVisibilityHint: byId("modVisibilityToggle").indeterminate ? "modVisibilityMixed" : "modVisibilityHint",
    dimDeletedLabel: "dimDeleted",
    dimDeletedHint: "dimDeletedHint",
    sendKeepLabel: "sendKeep",
    sendKeepHint: "sendKeepHint",
    repeatMessageLabel: "repeatMessage",
    repeatMessageHint: "repeatMessageHint",
    typingLabel: "typing",
    typingHint: "typingHint",
    bulkModLabel: "bulkModToggle",
    bulkModHint: "bulkModHint",
    bulkCooldownLabel: "bulkCooldownLabel",
    bulkCooldownHint: "bulkCooldownHint",
    bulkCooldownUnit: "bulkCooldownUnit",
    charCounterLabel: "charCounterToggle",
    charCounterHint: "charCounterHint",
    cmdResponderLabel: "cmdResponderToggle",
    cmdResponderHint: "cmdResponderHint",
    cmdCooldownLabel: "cmdCooldownLabel",
    cmdCooldownHint: "cmdCooldownHint",
    cmdCooldownUnit: "bulkCooldownUnit",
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
  };
  Object.entries(labels).forEach(([id, key]) => {
    byId(id).textContent = t(key);
  });
  Object.keys(BACKUP).forEach((category) => {
    // a category added after the row texts were translated keeps its words with the dashboard's own
    const key = `cat_${category}`;
    byId(`cat-${category}`).textContent = t(key) === key ? KickModShell.say(key) : t(key);
  });
  // the backup card on Home: its words live with the dashboard's own
  byId("backupTitle").textContent = KickModShell.say("backupCardTitle");
  byId("backupHint").textContent = KickModShell.say("backupCardHint");
  byId("exportSettingsBtn").textContent = KickModShell.say("exportSettings");
  byId("importSettingsBtn").textContent = KickModShell.say("importSettings");
  byId("resetSettingsBtn").textContent = KickModShell.say("resetSettings");
  byId("backupDialogCancel").textContent = KickModShell.say("dialogCancel");
  byId("backupDialogTitle").textContent = KickModShell.say("dialogExportTitle");
  byId("backupDialogHint").textContent = KickModShell.say("dialogExportHint");
  byId("backupDialogConfirm").textContent = KickModShell.say("exportSettings");
  byId("swatches").setAttribute("aria-label", t("nameColorToggle"));
  byId("hotkeysTitle").textContent = t("hotkeysTitle");
  byId("hotkeysHint").textContent = t("hotkeysHint");
  ROLES.forEach(showRoleColor);
  byId("cmdAddBtn").textContent = `+ ${t("cmdAdd")}`;
  renderCmdList();
  KickModHotkeys.render();
  renderModes(byId("catchDelay").value, selectedStyle());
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
    "kickmod:followSort": flag(true),
    "kickmod:followPins": flag(true),
    "kickmod:followSortMode": { fallback: "desc", valid: (value) => ["default", "desc", "asc"].includes(value) },
    "kickmod:followPinned": {
      fallback: [],
      valid: (value) => Array.isArray(value) && value.length <= 500 && value.every((slug) => typeof slug === "string" && /^[a-z0-9._-]{1,40}$/.test(slug))
    },
    "kickmod:smoothLevel": { fallback: 5, valid: (value) => Number.isInteger(value) && value >= 1 && value <= 10 },
    "kickmod:headerButton": flag(true),
    "kickmod:followCounter": flag(false),
    "kickmod:quickButtons": flag(false),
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
    "kickmod:chatWidth": { fallback: null, valid: (v) => v === null || (Number.isInteger(v) && v >= 300 && v <= 600) },
    "kickmod:charCounter": flag(true),
    "kickmod:sessionStats": flag(true),
    "kickmod:dimDeleted": flag(false),
    "kickmod:sendKeep": flag(false),
    "kickmod:repeatMessage": flag(false),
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
  emotes: {
    "kickmod:sevenTv": flag(true),
    "kickmod:sevenTvInput": flag(true)
  },
  moderation: {
    "kickmod:modStyle": { fallback: "standard", valid: (value) => ["standard", "slider"].includes(value) },
    "kickmod:modDurations": { fallback: KickModFeatures.sliderDefaults, valid: KickModFeatures.readableSteps, clean: KickModFeatures.cleanSteps },
    "kickmod:quickTimeout": {
      fallback: null,
      valid: (value) => value === null || (Number.isInteger(value) && value >= 1 && value <= 10080)
    },
    "kickmod:banReason": { fallback: "", valid: (value) => typeof value === "string" && value.length <= 100 },
    "kickmod:timeoutReason": { fallback: "", valid: (value) => typeof value === "string" && value.length <= 100 },
    "kickmod:modVisibility": { fallback: true, valid: (v) => [true, false, "messages", "actions"].includes(v) },
    "kickmod:typingIndicator": flag(false),
    "kickmod:bulkMod": flag(false),
    "kickmod:bulkModCooldown": { fallback: 4, valid: (value) => Number.isInteger(value) && value >= 2 && value <= 60 },
    "kickmod:cmdResponder": flag(false),
    "kickmod:cmdRules": {
      fallback: [],
      valid: KickModFeatures.validCmdRules,
      clean: (value) => KickModFeatures.cleanCmdRules(value, true)
    },
    "kickmod:cmdCooldown": {
      fallback: CMD_LIMITS.cooldownDefault,
      valid: (value) => Number.isFinite(value) && value >= CMD_LIMITS.cooldownMin,
      clean: (value) => KickModFeatures.cleanCmdCooldown(value)
    }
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
      valid: (value) => Boolean(value) && typeof value === "object" && !Array.isArray(value) &&
        Object.values(value).every(KickModFeatures.validCombo),
      clean: KickModFeatures.cleanHotkeys
    }
  },
  player: {
    "kickmod:playerControls": flag(true),
    "kickmod:catchUpLive": flag(false),
    "kickmod:catchDelay": { fallback: "auto", valid: (value) => KickModFeatures.liveDelays.includes(value) },
    "kickmod:adblock": flag(false),
    "kickmod:wheelVolume": flag(false),
    "kickmod:volumeBoost": flag(true),
    "kickmod:hiddenViewers": flag(true),
    "kickmod:audioCompressor": flag(false),
    "kickmod:vodDownload": flag(true),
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

/**
 * The values a file may restore for the chosen categories, and how many known entries were
 * rejected. Null: not our file, or nothing of the chosen categories in it. A key is read from
 * whichever section of the file holds it, so files written before a key changed category
 * (7TV moved from "chat" to "emotes" in 1.2.0) still restore it.
 */
function readBackup(text, categories = Object.keys(BACKUP)) {
  let file;
  try {
    file = JSON.parse(text);
  } catch {
    return null;
  }
  if (file?.app !== "KickMod" || file.format !== 1 || !file.settings || typeof file.settings !== "object") {
    return null;
  }
  const sections = Object.values(file.settings).filter((section) => section && typeof section === "object");
  const values = {};
  let skipped = 0;
  categories.forEach((category) => {
    Object.entries(BACKUP[category] || {}).forEach(([key, rule]) => {
      const section = sections.find((part) => Object.hasOwn(part, key));
      if (!section) {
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
  if (categories.includes("moderation") && !Object.hasOwn(values, EXTRA_KEYS.modVisibility)) {
    const legacy = {};
    for (const key of ["kickmod:modLog", "kickmod:keepBanned"]) {
      const section = sections.find((part) => Object.hasOwn(part, key));
      if (!section) continue;
      if (typeof section[key] === "boolean") legacy[key] = section[key];
      else skipped++;
    }
    if (Object.keys(legacy).length) values[EXTRA_KEYS.modVisibility] = KickModFeatures.legacyVisibility(legacy);
  }
  return Object.keys(values).length ? { values, skipped } : null;
}

function backupStatus(text, failed) {
  byId("backupStatus").textContent = text;
  byId("backupStatus").classList.toggle("is-error", Boolean(failed));
}

const chosenCategories = () => [...document.querySelectorAll("[data-backup]:checked")].map((box) => box.dataset.backup);

async function exportSettings(categories) {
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

/**
 * Factory reset: every KickMod value in the extension's storage is erased (settings, hotkeys,
 * badge progress, statistics, pins…). Afterwards the two values a fresh install starts with are
 * written back: the language of the browser, and the defaults marker, without which the next
 * extension update would treat this as an old install and switch older defaults back on
 * (background.js keepOldDefaults).
 */
async function resetSettings() {
  await chrome.storage.local.clear();
  await chrome.storage.local.set({
    "kickmod:defaultsVersion": 3,
    "kickmod:lang": KickModLang.resolve(chrome.i18n.getUILanguage())
  });
  await reloadSettings();
  backupStatus(KickModShell.say("resetDone"));
}

// ------------------------------------------------------------ dialogs (export categories, reset)

/*
 * The dialogs only fade: opacity over 150ms, in and out, with no movement or scaling. Closing
 * waits for the fade (the "is-closing" class) before the dialog is really closed.
 */
function openDialog(dialog) {
  dialog.classList.remove("is-closing");
  dialog.showModal();
}

function closeDialog(dialog) {
  if (!dialog.open || dialog.classList.contains("is-closing")) {
    return;
  }
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    dialog.close();
    return;
  }
  dialog.classList.add("is-closing");
  dialog.addEventListener(
    "animationend",
    () => {
      dialog.classList.remove("is-closing");
      dialog.close();
    },
    { once: true }
  );
}

function wireDialog(dialog) {
  // Escape and a click on the dimmed area fade it out like the buttons do
  dialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    closeDialog(dialog);
  });
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) {
      closeDialog(dialog);
    }
  });
}

function wireBackup() {
  const exportDialog = byId("backupDialog");
  const resetDialog = byId("resetDialog");
  wireDialog(exportDialog);
  wireDialog(resetDialog);

  byId("exportSettingsBtn").addEventListener("click", () => {
    byId("backupDialogError").textContent = "";
    backupStatus("");
    openDialog(exportDialog);
  });
  byId("backupDialogCancel").addEventListener("click", () => closeDialog(exportDialog));
  byId("backupDialogConfirm").addEventListener("click", () => {
    const categories = chosenCategories();
    if (!categories.length) {
      byId("backupDialogError").textContent = t("exportNone");
      return;
    }
    exportSettings(categories);
    closeDialog(exportDialog);
  });

  // what to keep was chosen when the file was exported: import restores the whole file
  byId("importSettingsBtn").addEventListener("click", () => {
    backupStatus("");
    byId("importFile").click();
  });

  byId("resetSettingsBtn").addEventListener("click", () => {
    backupStatus("");
    openDialog(resetDialog);
  });
  byId("resetNo").addEventListener("click", () => closeDialog(resetDialog));
  byId("resetYes").addEventListener("click", () => {
    closeDialog(resetDialog);
    resetSettings();
  });
}

// ------------------------------------------------------------ Command Auto-Responder

const newCmdId = () => globalThis.crypto?.randomUUID?.() || `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

function saveCmdRules() {
  // saved on every edit: closing the window fires no change event
  chrome.storage.local.set({ [EXTRA_KEYS.cmdRules]: cmdRules });
}

/** The cooldown as it is saved and used: Math.max(5, Number(value) || 5), 15 when left empty. */
function cmdCooldownOf(value) {
  return String(value ?? "").trim() === "" ? CMD_LIMITS.cooldownDefault : KickModFeatures.cleanCmdCooldown(value);
}

/** A command typed twice: only the first one answers, so the second is marked. */
function markCmdDupes() {
  const seen = new Set();
  byId("cmdList").querySelectorAll(".cmd-item").forEach((item) => {
    const rule = cmdRules.find((other) => other.id === item.dataset.id);
    const key = KickModFeatures.cleanTrigger(rule?.trigger);
    const dupe = Boolean(key) && seen.has(key);
    seen.add(key);
    item.classList.toggle("is-dupe", dupe);
  });
}

function cmdItem(rule) {
  const item = node("div", "quick-item cmd-item");
  item.dataset.id = rule.id;

  const trigger = node("input", "text-input quick-title cmd-trigger");
  trigger.type = "text";
  trigger.maxLength = CMD_LIMITS.trigger;
  trigger.placeholder = t("cmdTriggerPlaceholder");
  trigger.setAttribute("aria-label", t("cmdTrigger"));
  trigger.title = t("cmdTrigger");
  trigger.dir = "ltr";
  trigger.spellcheck = false;
  trigger.autocomplete = "off";
  trigger.value = rule.trigger;
  trigger.addEventListener("input", () => {
    // one word: a command never holds a space
    if (/\s/.test(trigger.value)) {
      trigger.value = trigger.value.replace(/\s+/g, "");
    }
    rule.trigger = trigger.value;
    saveCmdRules();
    markCmdDupes();
  });

  const remove = quickIconButton(
    t("quickDelete"),
    "×",
    () => {
      cmdRules = cmdRules.filter((other) => other.id !== rule.id);
      saveCmdRules();
      renderCmdList();
      byId("cmdAddBtn").focus();
    },
    "is-danger"
  );
  const row = node("div", "quick-row");
  row.append(trigger, remove);

  const response = node("textarea", "text-input quick-message");
  response.rows = 2;
  response.maxLength = CMD_LIMITS.response;
  response.placeholder = t("cmdResponse");
  response.setAttribute("aria-label", t("cmdResponse"));
  response.dir = "auto";
  response.value = rule.response;
  const length = node("small", "cmd-length", `${rule.response.length} / ${CMD_LIMITS.response}`);
  length.dir = "ltr";
  // a chat message is one line
  response.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
    }
  });
  response.addEventListener("input", () => {
    if (/[\r\n]/.test(response.value)) {
      response.value = response.value.replace(/[\r\n]+/g, " ");
    }
    rule.response = response.value.slice(0, CMD_LIMITS.response);
    length.textContent = `${rule.response.length} / ${CMD_LIMITS.response}`;
    saveCmdRules();
  });

  item.append(row, response, length);
  return item;
}

/** Rebuilt only when commands are added or removed (and on a language change), so typing keeps its focus. */
function renderCmdList(focusId) {
  byId("cmdList").replaceChildren(...cmdRules.map(cmdItem));
  byId("cmdEmpty").textContent = cmdRules.length ? "" : t("cmdEmpty");
  byId("cmdAddBtn").disabled = cmdRules.length >= CMD_LIMITS.rules;
  markCmdDupes();
  syncCmd();
  if (focusId) {
    const field = byId("cmdList").querySelector(`[data-id="${CSS.escape(focusId)}"] .cmd-trigger`);
    field?.focus();
    field?.setSelectionRange(field.value.length, field.value.length); // after the "!"
  }
}

/** The commands are greyed out while the responder is off. */
function syncCmd() {
  byId("cmdSetting").classList.toggle("is-off", !byId("cmdResponderToggle").checked);
}

function wireCmd() {
  byId("cmdResponderToggle").addEventListener("change", syncCmd);
  byId("cmdAddBtn").addEventListener("click", () => {
    if (cmdRules.length >= CMD_LIMITS.rules) {
      return;
    }
    const rule = { id: newCmdId(), trigger: "!", response: "" };
    cmdRules.push(rule);
    saveCmdRules();
    renderCmdList(rule.id);
  });
  // saved while typing (never under 5 s); tidied up on leaving the field
  byId("cmdCooldownInput").addEventListener("input", (event) => {
    if (String(event.target.value).trim() !== "") {
      chrome.storage.local.set({ [EXTRA_KEYS.cmdCooldown]: cmdCooldownOf(event.target.value) });
    }
  });
  byId("cmdCooldownInput").addEventListener("change", (event) => {
    const seconds = cmdCooldownOf(event.target.value);
    event.target.value = String(seconds);
    chrome.storage.local.set({ [EXTRA_KEYS.cmdCooldown]: seconds });
  });
}

// ------------------------------------------------------------ wiring

function syncModVisibility(value) {
  const box = byId("modVisibilityToggle");
  box.indeterminate = value === "messages" || value === "actions";
  box.checked = value === true;
  byId("modVisibilityHint").textContent = t(box.indeterminate ? "modVisibilityMixed" : "modVisibilityHint");
}

function wireExtras() {
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes[EXTRA_KEYS.modVisibility]) {
      syncModVisibility(changes[EXTRA_KEYS.modVisibility].newValue ?? true);
    }
  });
  byId("previewBadge").innerHTML = KickModLook.BADGE_GLYPH; // constant markup
  const save = (key, value) => chrome.storage.local.set({ [key]: value });
  const toggles = {
    playerToggle: EXTRA_KEYS.player,
    catchUpToggle: EXTRA_KEYS.catchUp,
    hideNewToggle: EXTRA_KEYS.hideNew,
    smoothToggle: EXTRA_KEYS.smooth,
    wheelVolumeToggle: EXTRA_KEYS.wheelVolume,
    volumeBoostToggle: EXTRA_KEYS.volumeBoost,
    hiddenViewersToggle: EXTRA_KEYS.hiddenViewers,
    compressorToggle: EXTRA_KEYS.compressor,
    vodToggle: EXTRA_KEYS.vodDownload,
    modVisibilityToggle: EXTRA_KEYS.modVisibility,
    dimDeletedToggle: EXTRA_KEYS.dimDeleted,
    sendKeepToggle: EXTRA_KEYS.sendKeep,
    repeatMessageToggle: EXTRA_KEYS.repeatMessage,
    typingToggle: EXTRA_KEYS.typing,
    bulkModToggle: EXTRA_KEYS.bulkMod,
    charCounterToggle: EXTRA_KEYS.charCounter,
    cmdResponderToggle: EXTRA_KEYS.cmdResponder,
    sevenTvToggle: EXTRA_KEYS.sevenTv,
    sevenTvInputToggle: EXTRA_KEYS.sevenTvInput,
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
      const swatch = swatchFor(`fx:${effect.id}`, effectName(effect), "effect-swatch");
      const word = node("span", null, effectName(effect));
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
  byId("sevenTvToggle").addEventListener("change", renderSevenTvInput);
  // saved while typing (closing the window fires no change event); tidied up on leaving the field
  byId("bulkCooldownInput").addEventListener("input", (event) => {
    if (String(event.target.value).trim() !== "") {
      save(EXTRA_KEYS.bulkCooldown, clampCooldown(event.target.value));
    }
  });
  byId("bulkCooldownInput").addEventListener("change", (event) => {
    event.target.value = String(clampCooldown(event.target.value));
    save(EXTRA_KEYS.bulkCooldown, Number(event.target.value));
  });

  wireCmd();
  wireModes(save);

  KickModHotkeys.wire();
  wireBackup();
  byId("importFile").addEventListener("change", async (event) => {
    await importSettings(event.target.files[0]);
    event.target.value = ""; // the same file can be chosen again
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    // switched from a Kick tab (the compressor's player button) or another settings tab: follow it
    if (area === "local") {
      [
        ["hiddenViewersToggle", EXTRA_KEYS.hiddenViewers, true],
        ["sendKeepToggle", EXTRA_KEYS.sendKeep, false],
        ["repeatMessageToggle", EXTRA_KEYS.repeatMessage, false],
        ["wheelVolumeToggle", EXTRA_KEYS.wheelVolume, false],
        ["volumeBoostToggle", EXTRA_KEYS.volumeBoost, true],
        ["catchUpToggle", EXTRA_KEYS.catchUp, false],
        ["compressorToggle", EXTRA_KEYS.compressor, false],
        ["vodToggle", EXTRA_KEYS.vodDownload, true],
        ["bulkModToggle", EXTRA_KEYS.bulkMod, false],
        ["charCounterToggle", EXTRA_KEYS.charCounter, true],
        ["cmdResponderToggle", EXTRA_KEYS.cmdResponder, false]
      ].forEach(([id, key, fallback]) => {
        if (changes[key]) {
          const value = changes[key].newValue;
          byId(id).checked = typeof value === "boolean" ? value : fallback;
        }
      });
      if (changes[EXTRA_KEYS.modSteps]) {
        const next = changes[EXTRA_KEYS.modSteps].newValue;
        if (String(next) !== String(modSteps)) {
          modSteps = KickModFeatures.cleanSteps(next);
          renderModSteps();
        }
      }
      if (changes[EXTRA_KEYS.delay]) byId("catchDelay").value = changes[EXTRA_KEYS.delay].newValue ?? "auto";
      if (changes[EXTRA_KEYS.modStyle] && changes[EXTRA_KEYS.modStyle].newValue !== selectedStyle()) {
        setStyle(changes[EXTRA_KEYS.modStyle].newValue);
        showTrial();
      }
      if (changes[EXTRA_KEYS.catchUp]) byId("catchDelay").disabled = !byId("catchUpToggle").checked;
      if (changes[EXTRA_KEYS.cmdResponder]) {
        syncCmd();
      }
    }
    if (area === "local" && changes[EXTRA_KEYS.activeSeconds]) {
      activeSeconds = Number(changes[EXTRA_KEYS.activeSeconds].newValue) || 0;
      renderProgress();
    }
  });
}
