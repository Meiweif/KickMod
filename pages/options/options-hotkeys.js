/* One set of bindings for the physical keyboard, the keycaps and the action list.
 * KickModFeatures.comboOf names a key by position, even on a non-Latin layout. */
const KickModHotkeys = (() => {
  const BINDINGS = "kickmod:hotkeys";
  const { playerKeys, comboOf, validCombo, cleanHotkeys } = KickModFeatures;
  const modifiers = ["Ctrl", "Alt", "Shift", "Meta"];
  const legends = {
    Escape: "Esc", Backquote: "`", Minus: "−", Equal: "=", Backspace: "⌫", Tab: "Tab",
    BracketLeft: "[", BracketRight: "]", Backslash: "\\", CapsLock: "Caps",
    Semicolon: ";", Quote: "'", Comma: ",", Period: ".", Slash: "/", ContextMenu: "☰",
    PrintScreen: "Prt", ScrollLock: "Scr", Pause: "Pau", Insert: "Ins", Delete: "Del",
    Home: "Hm", End: "End", PageUp: "Pg↑", PageDown: "Pg↓",
    ArrowUp: "↑", ArrowLeft: "←", ArrowDown: "↓", ArrowRight: "→",
    NumLock: "Num", NumpadDivide: "/", NumpadMultiply: "×", NumpadSubtract: "−",
    NumpadAdd: "+", NumpadEnter: "↵", NumpadDecimal: "."
  };
  const icons = {
    hkMute: "M3 9h4l5-4v14l-5-4H3z M16 9q3 3 0 6 M19 6q6 6 0 12",
    hkPlayback: "M4 5l10 7-10 7z M18 5v14",
    hkFullscreen: "M3 9V3h6 M15 3h6v6 M21 15v6h-6 M9 21H3v-6",
    hkTheatre: "M2 5h20v14H2z M5 15h14",
    hkClip: "M3 6h18v14H3z M3 11h18 M8 6l-3 5 M15 6l-3 5 M21 6l-3 5"
  };
  const features = KickModFeatures.all();
  const featuresById = new Map(features.map((feature) => [feature.id, feature]));
  const caps = [];
  const rows = new Map();
  const featureName = (f) => f.suffix ? `${t(f.label)}: ${f.suffix}` : t(f.label);
  const shown = (combo) => combo.split("+").join(" + ");
  const nameOf = (id) => featureName(featuresById.get(id));
  const owners = new Map();
  const owner = (combo) => owners.get(combo);
  const baseKey = (combo) => combo.split("+").at(-1);
  const modifier = (code) => /^(Control|Alt|Shift|Meta)(Left|Right)$/.exec(code)?.[1]?.replace("Control", "Ctrl");
  let bindings = {};
  let selected = "M";
  let recording = null;
  let latched = [];

  function cap(code, units = 1) {
    const mod = modifier(code);
    const key = mod || comboOf({ code });
    const text = mod || legends[code] || key.replace(/^Numpad/, "");
    const button = node("button", "key-cap", text);
    button.type = "button";
    button.dataset.code = code;
    button.dataset.key = key;
    button.style.flexGrow = units;
    if (text.length > 1) button.classList.add("key-wide");
    if (mod) button.classList.add("key-mod");
    const icon = icons[playerKeys[key]];
    if (icon) {
      const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg.setAttribute("viewBox", "0 0 24 24");
      svg.setAttribute("aria-hidden", "true");
      const path = document.createElementNS(svg.namespaceURI, "path");
      path.setAttribute("d", icon);
      svg.append(path);
      button.append(svg);
    }
    caps.push({ button, key, mod });
    return button;
  }

  function buildLayout() {
    const main = node("div", "keys-main");
    const row = (...items) => {
      const line = node("div", "key-row");
      for (const item of items) {
        if (typeof item === "number") {
          const gap = node("span", "key-gap");
          gap.style.flexGrow = item;
          line.append(gap);
        } else {
          line.append(Array.isArray(item) ? cap(...item) : cap(item));
        }
      }
      main.append(line);
    };
    const letters = (values) => [...values].map((letter) => "Key" + letter);
    row("Escape", 1, "F1", "F2", "F3", "F4", .5, "F5", "F6", "F7", "F8", .5, "F9", "F10", "F11", "F12");
    row("Backquote", ...[..."1234567890"].map((n) => "Digit" + n), "Minus", "Equal", ["Backspace", 2]);
    row(["Tab", 1.5], ...letters("QWERTYUIOP"), "BracketLeft", "BracketRight", ["Backslash", 1.5]);
    row(["CapsLock", 1.75], ...letters("ASDFGHJKL"), "Semicolon", "Quote", ["Enter", 2.25]);
    row(["ShiftLeft", 2.25], ...letters("ZXCVBNM"), "Comma", "Period", "Slash", ["ShiftRight", 2.75]);
    row(["ControlLeft", 1.25], ["MetaLeft", 1.25], ["AltLeft", 1.25], ["Space", 6.25],
      ["AltRight", 1.25], ["MetaRight", 1.25], ["ContextMenu", 1.25], ["ControlRight", 1.25]);
    const nav = node("div", "keys-nav");
    const pad = node("div", "keys-pad");
    nav.append(...["PrintScreen", "ScrollLock", "Pause", "Insert", "Home", "PageUp", "Delete", "End", "PageDown",
      "ArrowUp", "ArrowLeft", "ArrowDown", "ArrowRight"].map((code) => cap(code)));
    pad.append(...["NumLock", ...["Divide", "Multiply", "Subtract", 7, 8, 9, "Add", 4, 5, 6, 1, 2, 3, "Enter", 0, "Decimal"]
      .map((key) => "Numpad" + key)].map((code) => cap(code)));
    byId("keyLayout").append(main, nav, pad);
  }

  function showSelection() {
    const parts = selected.split("+");
    const base = parts.pop();
    const activeMods = latched.length ? latched : parts;
    const custom = [...owners.keys()];
    const key = latched.length ? "" : selected;
    const assigned = owner(key);
    const fixed = playerKeys[key];
    for (const [id, { row }] of rows) row.classList.toggle("is-current", id === assigned);
    for (const { button, key: code, mod } of caps) {
      // Keep other keys on their base layer after selecting a chord.
      const combo = !latched.length && code === base ? selected : [...latched, code].join("+");
      const id = owner(combo);
      const builtIn = !mod && playerKeys[combo];
      const alternates = custom.filter((other) => baseKey(other) === code && other !== combo);
      const active = mod ? activeMods.includes(mod) : !latched.length && code === base;
      const label = code === "Escape" ? KickModShell.say("dialogCancel")
        : id ? nameOf(id) : builtIn ? t(builtIn) : t("hkFree");
      // One stop in the Tab order. Pressing a physical key selects its cap.
      button.tabIndex = code === base ? 0 : -1;
      const title = mod ? (mod === "Alt" ? "Alt · " + t("altPause") : mod)
        : [shown(combo) + " · " + label, ...alternates.map((item) => shown(item) + " · " + nameOf(owner(item)))].join("\n");
      button.title = title;
      button.setAttribute("aria-label", title);
      button.setAttribute("aria-pressed", String(active));
      button.classList.toggle("is-default", Boolean(builtIn));
      button.classList.toggle("is-custom", Boolean(id));
      button.classList.toggle("has-chord", Boolean(alternates.length));
    }
    byId("keyCombo").textContent = latched.length ? latched.join(" + ") + " + …" : shown(selected);
    const free = !latched.length && !assigned && !fixed;
    byId("keyInfo").textContent = latched.length ? t("hotkeyPress") : fixed ? t(fixed) : assigned ? nameOf(assigned) : "";
    byId("keyInfo").classList.toggle("hidden", free);
    byId("keyAssignment").classList.toggle("hidden", !free);
    byId("keyUnbind").classList.toggle("hidden", !assigned);
    byId("keyAction").value = "";
    byId("keyAssign").disabled = true;
    const variants = new Set([base, ...custom.filter((combo) => baseKey(combo) === base)]);
    variants.delete(selected);
    byId("keyVariants").replaceChildren(...(latched.length ? [] : [...variants].map((combo) => {
      const button = node("button", "key-variant", shown(combo));
      button.type = "button";
      button.dataset.combo = combo;
      if (owner(combo)) button.classList.add("is-custom");
      return button;
    })));
  }

  function update() {
    owners.clear();
    for (const [id, { key, clear, option, conflict }] of rows) {
      const combo = bindings[id];
      const reserved = playerKeys[combo];
      if (combo && !reserved) owners.set(combo, id);
      conflict.textContent = reserved ? t("hotkeyTaken", { key: shown(combo), name: t(reserved) }) : "";
      key.textContent = recording === id ? t("hotkeyPress") : combo ? shown(combo) : t("hotkeyNone");
      option.textContent = combo && !reserved ? nameOf(id) + " · " + shown(combo) : nameOf(id);
      key.classList.toggle("is-listening", recording === id);
      key.classList.toggle("is-set", Boolean(combo) && recording !== id);
      key.setAttribute("aria-label", nameOf(id) + " · " + key.textContent);
      clear.style.visibility = combo ? "visible" : "hidden";
    }
    showSelection();
  }

  function status(text = "", id) {
    const note = byId("hotkeysStatus");
    note.textContent = text;
    note.classList.toggle("is-error", Boolean(text));
    if (text && id) rows.get(id).row.append(note);
    else byId("hotkeysList").before(note);
  }

  function setBinding(id, combo) {
    const taken = owner(combo);
    const fixed = playerKeys[combo];
    recording = null;
    latched = [];
    if (combo && (fixed || (taken && taken !== id))) {
      status(t("hotkeyTaken", { key: shown(combo), name: fixed ? t(fixed) : nameOf(taken) }), id);
    } else {
      status();
      if (combo) bindings[id] = combo;
      else delete bindings[id];
      chrome.storage.local.set({ [BINDINGS]: bindings });
    }
    update();
  }

  function chooseKey(event, key) {
    const mods = modifiers.filter((m) => latched.includes(m) || event[m.toLowerCase() + "Key"]);
    choose([...mods, key].join("+"));
  }

  function choose(combo) {
    if (!validCombo(combo)) return;
    selected = combo;
    latched = [];
    if (recording) setBinding(recording, combo);
    else {
      status();
      showSelection();
    }
  }

  function stopRecording() {
    if (!recording) return;
    recording = null;
    latched = [];
    update();
  }

  function onKey(event) {
    const searching = byId("kmDash").classList.contains("searching");
    if (searching ? byId("hotkeys").classList.contains("search-miss")
        : !byId("panel-hotkeys").classList.contains("is-active")) return;
    if (event.isComposing || event.defaultPrevented ||
        document.querySelector("dialog[open], .lang-select.open, .km-select.open") ||
        event.target.closest?.("input, textarea, select, [contenteditable=true]")) return;
    if (event.key === "Escape") {
      if (!recording && !latched.length) return;
      event.preventDefault();
      latched = [];
      stopRecording();
      showSelection();
      return;
    }
    // A focused control still owns its activation keys and normal tab navigation.
    if (!recording && event.target.closest?.(".km-select, nav") && /^(Arrow|Home|End)/.test(event.key)) return;
    if (!recording && (event.key === "Tab" || (event.target.closest?.("button") && [" ", "Enter"].includes(event.key)))) return;
    if (recording) {
      event.preventDefault();
      event.stopPropagation();
    }
    if (event.repeat) return;
    const mod = modifier(event.code);
    if (mod) {
      caps.find(({ button }) => button.dataset.code === event.code)?.button.classList.add("is-down");
      return;
    }
    const key = comboOf({ code: event.code, key: event.key });
    if (!key) return;
    const inLayout = byId("keyLayout").contains(event.target);
    if (inLayout && event.key.startsWith("Arrow")) event.preventDefault();
    chooseKey(event, key);
    if (inLayout) byId("keyLayout").querySelector('[tabindex="0"]')?.focus({ preventScroll: true });
  }

  function render() {
    const heading = { main: t("hotkeysMain"), roles: t("highlightTitle"), hide: t("hideLabel") };
    const names = {};
    const list = [];
    const select = byId("keyAction");
    select.setAttribute("aria-label", t("hkChoose"));
    select.replaceChildren(new Option(t("hkChoose"), ""));
    rows.clear();
    let group;
    for (const feature of features) {
      const id = feature.id;
      if (group !== feature.group) {
        group = feature.group;
        list.push(node("h3", "hotkey-group", heading[group]));
      }
      const name = names[id] = featureName(feature);
      const option = new Option(name, id);
      select.add(option);
      const row = node("div", "hotkey-row");
      const key = node("button", "key-btn");
      const clear = node("button", "key-clear", "×");
      key.type = clear.type = "button";
      clear.title = t("hotkeyClear");
      clear.setAttribute("aria-label", t("hotkeyClear") + " · " + name);
      key.addEventListener("click", () => {
        status();
        recording = id;
        latched = [];
        update();
      });
      clear.addEventListener("click", () => {
        selected = bindings[id];
        setBinding(id, null);
        key.focus({ preventScroll: true });
      });
      const conflict = node("span", "hotkeys-status is-error");
      row.append(node("span", "hotkey-name", name), key, clear, conflict);
      rows.set(id, { row, key, clear, option, conflict });
      list.push(row);
    }
    status();
    byId("hotkeysList").replaceChildren(...list);
    for (const label of ["hkFree", "hkDefault", "hkCustom"]) byId(label).textContent = t(label);
    byId("keyAssign").textContent = t("hkAssign");
    byId("keyUnbind").textContent = t("hotkeyClear");
    update();
    chrome.storage.local.set({ "kickmod:featureNames": names });
  }

  function load(value) {
    bindings = cleanHotkeys(value);
    recording = null;
    latched = [];
  }

  function wire() {
    buildLayout();
    byId("keyLayout").addEventListener("click", (event) => {
      const button = event.target.closest(".key-cap");
      if (!button) return;
      if (event.detail) button.blur();
      const key = button.dataset.key;
      if (modifiers.includes(key)) {
        latched = modifiers.filter((m) => latched.includes(m) !== (m === key));
        showSelection();
      } else if (key === "Escape") {
        latched = [];
        stopRecording();
        showSelection();
      } else {
        chooseKey(event, key);
      }
    });
    byId("keyVariants").addEventListener("click", (event) => {
      if (event.target.dataset.combo) choose(event.target.dataset.combo);
    });
    byId("keyAction").addEventListener("change", (event) => { byId("keyAssign").disabled = !event.target.value; });
    byId("keyAssign").addEventListener("click", () => {
      const id = byId("keyAction").value;
      if (id) setBinding(id, selected);
    });
    byId("keyUnbind").addEventListener("click", () => {
      const id = owner(selected);
      if (id) setBinding(id, null);
    });
    document.addEventListener("keydown", onKey, true);
    document.addEventListener("keyup", (event) => {
      if (modifier(event.code)) caps.find(({ button }) => button.dataset.code === event.code)?.button.classList.remove("is-down");
    }, true);
    window.addEventListener("blur", () => {
      for (const { button } of caps) button.classList.remove("is-down");
    });
    document.addEventListener("click", (event) => {
      if (recording && !event.target.closest?.(".key-btn, .key-cap, .key-variant")) stopRecording();
    }, true);
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== "local" || !changes[BINDINGS]) return;
      const next = cleanHotkeys(changes[BINDINGS].newValue);
      if (JSON.stringify(next) === JSON.stringify(bindings)) return;
      load(next);
      status();
      update();
    });
  }

  return { load, wire, render };
})();
