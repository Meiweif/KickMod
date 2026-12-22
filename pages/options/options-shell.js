/*
 * The settings dashboard's frame: the sidebar's navigation tree, switching pages, following the
 * reader's position on a page, and closing the window when the page is shown inside Kick
 * (content/kick-settings-modal.js puts it in a frame).
 * Loaded before options.js, which calls renderShellText() whenever the language changes.
 *
 * Pages: Home, Chat, Moderation, Emotes, Player, Hotkeys, Changelog. Chat, Moderation, Emotes
 * and Player are one scrolling page each, made of sections (<section class="dash-section">).
 * In the sidebar they are folding groups whose children are links to those sections:
 *   - a group's header unfolds it and goes to its first section (one group is open at a time);
 *     on its own page, with the group already open, the header folds it again
 *   - a child opens its group's page (if another page is shown) and scrolls to its section
 *   - while you scroll, the child of the section you are reading lights up: the last section
 *     whose heading has crossed the reading line, 25% down the pane (scroll-spy: one
 *     IntersectionObserver tells when a heading crosses that line; no scroll listeners)
 *
 * Every page is in the document from the start: switching moves two "is-active" classes and
 * nothing is rebuilt.
 */
const KickModShell = (() => {
  const PANEL_KEY = "kickmod:optionsPanel"; // last page or section, for this browser session only
  const dash = document.getElementById("kmDash");
  const scroller = document.getElementById("dashScroll");
  const nav = document.querySelector(".dash-nav");
  const rootItems = [...nav.querySelectorAll(":scope > .dash-nav-item")]; // Home, Hotkeys, Changelog
  const groups = [...nav.querySelectorAll(".nav-group")];
  const children = [...nav.querySelectorAll(".nav-child")];
  const panels = Object.fromEntries([...document.querySelectorAll(".dash-panel")].map((panel) => [panel.dataset.panel, panel]));
  const sections = Object.fromEntries([...document.querySelectorAll(".dash-section")].map((section) => [section.dataset.section, section]));
  const childOf = Object.fromEntries(children.map((child) => [child.dataset.section, child]));
  const groupOf = Object.fromEntries(groups.map((group) => [group.dataset.group, group]));
  const FIRST = rootItems[0].dataset.panel;
  // names used before (old links, a page saved this session, the popup and launcher of older builds)
  const LEGACY = { about: "home", user: "chat", "mod-tools": "mod-stats", "chat-input": "mod-chat" };
  // places that are a section plus an action on it, opened from Kick's page
  const TARGETS = {
    // the quick buttons' list on Kick's chat → "Configure templates" (content/kick-quick-macros.js)
    "quick-templates": { section: "mod-macros", then: () => typeof openTemplates === "function" && openTemplates() }
  };
  const LINE = 0.25; // the reading line, as a share of the pane's height from its top
  const motionOff = matchMedia("(prefers-reduced-motion: reduce)");

  // inside Kick's page the dashboard sits in a frame; opened from the popup it is a tab of its own
  const { embedded, narrow, sideKey } = optionsStart;

  let current = null; // the page shown
  let currentSection = null; // the section lit in the sidebar
  // after a click (or an address) chose a section, the spy keeps that choice until the reader
  // scrolls by hand: wheel, keys, touch or the scrollbar
  let pinned = false;
  let booting = true; // while the dashboard opens, no group unfolds by itself
  let pendingAction = null; // a target's action asked for while the dashboard was still opening

  const words = () => KICKMOD_SHELL_TEXT[typeof lang === "string" ? lang : "en"] || KICKMOD_SHELL_TEXT.en;
  const say = (key) => words()[key] || KICKMOD_SHELL_TEXT.en[key] || key;

  // ---------- folding groups ----------

  function setOpen(group, open) {
    group.classList.toggle("is-open", open);
    group.querySelector(".nav-parent").setAttribute("aria-expanded", String(open));
    // folded children leave the tab order (they are also visibility: hidden in CSS)
    group.querySelectorAll(".nav-child").forEach((child) => (child.tabIndex = open ? 0 : -1));
  }

  /** Open one group and fold the rest; null folds them all. */
  function expand(target) {
    groups.forEach((group) => {
      const open = group === target;
      if (group.classList.contains("is-open") !== open) {
        setOpen(group, open);
      }
    });
  }

  // ---------- the lit entry ----------

  function lightSection(name) {
    if (name === currentSection) {
      return;
    }
    if (currentSection) {
      childOf[currentSection]?.classList.remove("is-active");
      childOf[currentSection]?.removeAttribute("aria-current");
    }
    currentSection = name;
    if (name) {
      childOf[name]?.classList.add("is-active");
      childOf[name]?.setAttribute("aria-current", "location");
    }
  }

  // ---------- pages ----------

  /** Show a page; returns true when it was not the page already shown. */
  function showPanel(name) {
    if (name === current) {
      return false;
    }
    const previous = current;
    current = name;
    rootItems.forEach((item) => {
      const selected = item.dataset.panel === name;
      item.classList.toggle("is-active", selected);
      if (selected) {
        item.setAttribute("aria-current", "page");
      } else {
        item.removeAttribute("aria-current");
      }
    });
    panels[previous]?.classList.remove("is-active");
    panels[name].classList.add("is-active");
    const owner = groupOf[name] || null;
    groups.forEach((group) => group.classList.toggle("has-active", group === owner));
    if (owner && !booting && !owner.classList.contains("is-open")) {
      expand(owner);
    }
    lightSection(null);
    pinned = false; // a new page: the spy decides until a section is chosen
    scroller.scrollTop = 0;
    sizeTail();
    return true;
  }

  function remember(name) {
    try {
      sessionStorage.setItem(PANEL_KEY, name);
    } catch {
      /* storage can be off in a frame; the page just isn't remembered */
    }
    if (location.hash.slice(1) !== name) {
      history.replaceState(null, "", `#${name}`);
    }
  }

  // Match the reading inset at every width, including a wrapped category heading.
  function readingInset(panel) {
    const heading = panel.querySelector(".dash-panel-head");
    return getComputedStyle(heading).position === "sticky"
      ? heading.getBoundingClientRect().height
      : parseFloat(getComputedStyle(scroller).paddingTop);
  }

  /** Scroll the pane so the section starts below the heading. */
  function scrollToSection(section, smooth) {
    // Keep the page title on the first section and the same top inset on deep links.
    const top = section.matches(":first-of-type")
      ? 0
      : Math.round(section.getBoundingClientRect().top - scroller.getBoundingClientRect().top +
          scroller.scrollTop - readingInset(section.closest(".dash-panel")));
    const target = Math.max(0, Math.min(top, scroller.scrollHeight - scroller.clientHeight));
    lightSection(section.dataset.section);
    pinned = true;
    if (Math.abs(scroller.scrollTop - target) < 1) {
      return; // already there
    }
    if (!smooth || motionOff.matches) {
      scroller.scrollTop = target;
      return;
    }
    scroller.scrollTo({ top: target, behavior: "smooth" });
  }

  /**
   * Go to a page ("chat"), a section ("chat-filtering") or an older name. Unknown names open the
   * first page.
   */
  function go(name, { focus = false } = {}) {
    const target = TARGETS[name];
    if (target) {
      go(target.section, { focus });
      // asked for from Kick's page: its group unfolds even while the dashboard opens folded
      expand(groupOf[sections[target.section].closest(".dash-panel").dataset.panel] || null);
      if (booting) {
        pendingAction = target.then; // the page's own scripts are not loaded yet: done in render()
      } else {
        target.then();
      }
      return;
    }
    const wanted = LEGACY[name] || name;
    const section = sections[wanted];
    const panel = section ? section.closest(".dash-panel").dataset.panel : panels[wanted] ? wanted : FIRST;
    const switched = showPanel(panel);
    if (section) {
      scrollToSection(section, !switched);
    }
    remember(section ? wanted : panel);
    if (focus) {
      nav.querySelector(`#nav-${CSS.escape(section ? wanted : panel)}`)?.focus();
    }
  }

  // ---------- scroll-spy ----------

  /*
   * The last section of a page could never reach the top of the pane on its own, so the page
   * gets just enough room under it (one height read when the page is shown or the window resized).
   */
  function sizeTail() {
    const panel = panels[current];
    const tail = panel?.querySelector(":scope > .dash-tail");
    const last = panel?.querySelector(":scope > .dash-section:last-of-type");
    if (tail && last) {
      const insets = readingInset(panel) + parseFloat(getComputedStyle(scroller).paddingBottom);
      const space = scroller.clientHeight - last.getBoundingClientRect().height - insets;
      tail.style.height = `${Math.max(0, Math.ceil(space))}px`;
    }
  }

  Object.keys(groupOf).forEach((name) => {
    const tail = document.createElement("div");
    tail.className = "dash-tail";
    tail.setAttribute("aria-hidden", "true");
    panels[name]?.append(tail);
  });

  /*
   * Which section you are reading: the last one, in page order, whose heading is at or above the
   * reading line. The observer watches each section against a box that ends at the line, so it
   * calls back exactly when a heading (a section's top) crosses it, either way; only then are the
   * current page's few headings measured.
   */
  function spyPick() {
    const panel = panels[current];
    const own = panel ? [...panel.querySelectorAll(":scope > .dash-section")] : [];
    if (!own.length) {
      return;
    }
    const line = scroller.getBoundingClientRect().top + scroller.clientHeight * LINE;
    let pick = own[0];
    if (scroller.scrollTop <= 1) {
      lightSection(pick.dataset.section); // at the very top you are reading the first section
      return;
    }
    for (const section of own) {
      if (section.getBoundingClientRect().top > line + 1) {
        break; // headings further down have not reached the line yet
      }
      pick = section;
    }
    lightSection(pick.dataset.section);
  }

  const spy = new IntersectionObserver(
    () => {
      if (!pinned && !dash.classList.contains("searching")) {
        spyPick();
      }
    },
    { root: scroller, rootMargin: `0px 0px -${(1 - LINE) * 100}% 0px`, threshold: 0 }
  );
  Object.values(sections).forEach((section) => spy.observe(section));

  // the reader scrolls by hand: the spy follows again (passive listeners, no work while scrolling)
  const unpin = () => {
    if (pinned) {
      pinned = false;
      spyPick();
    }
  };
  scroller.addEventListener("wheel", unpin, { passive: true });
  scroller.addEventListener("touchstart", unpin, { passive: true });
  scroller.addEventListener("pointerdown", (event) => event.target === scroller && unpin(), { passive: true }); // the scrollbar
  scroller.addEventListener("keydown", (event) => {
    if (["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "].includes(event.key) && !event.target.closest("input, textarea, select, .km-select")) {
      unpin();
    }
  });
  window.addEventListener("resize", sizeTail);

  // ---------- one listener each for the whole sidebar (event delegation) ----------

  nav.addEventListener("click", (event) => {
    const parent = event.target.closest(".nav-parent");
    if (parent) {
      const group = parent.closest(".nav-group");
      // on the rail the children are hidden, so a header always goes to its page
      if (!collapsed() && group.classList.contains("is-open") && current === group.dataset.group) {
        expand(null); // already reading this group: the header just folds it
        return;
      }
      expand(group);
      clearSearch();
      go(group.querySelector(".nav-child").dataset.section); // its first section, e.g. Moderation → Statistics
      return;
    }
    const child = event.target.closest(".nav-child");
    const item = child || event.target.closest(".dash-nav-item");
    if (item) {
      clearSearch();
      go(child ? child.dataset.section : item.dataset.panel);
      if (narrow.matches) setCollapsed(true, { save: false });
    }
  });

  /** Up / Down / Home / End move between the entries you can see; Left / Right fold and unfold. */
  nav.addEventListener("keydown", (event) => {
    const here = event.target.closest(".dash-nav-item, .nav-parent, .nav-child");
    if (!here) {
      return;
    }
    const group = here.closest(".nav-group");
    if (event.key === "ArrowRight" && !collapsed() && here.classList.contains("nav-parent") && !group.classList.contains("is-open")) {
      event.preventDefault();
      expand(group);
      return;
    }
    if (event.key === "ArrowLeft" && group && !collapsed()) {
      event.preventDefault();
      if (group.classList.contains("is-open")) {
        expand(null);
      }
      group.querySelector(".nav-parent").focus();
      return;
    }
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (!step && event.key !== "Home" && event.key !== "End") {
      return;
    }
    event.preventDefault();
    const visible = [...nav.querySelectorAll(".dash-nav-item, .nav-parent, .nav-child")].filter(
      (entry) => !entry.classList.contains("nav-child") || (!collapsed() && entry.closest(".nav-group").classList.contains("is-open"))
    );
    const index = visible.indexOf(here);
    const target =
      event.key === "Home" ? 0 : event.key === "End" ? visible.length - 1 : (index + step + visible.length) % visible.length;
    visible[target].focus();
  });

  // ---------- search spans every page ----------
  const search = document.getElementById("searchInput");

  function syncSearching() {
    dash.classList.toggle("searching", Boolean(search.value.trim()));
  }

  function clearSearch() {
    if (search.value) {
      search.value = "";
      search.dispatchEvent(new Event("input"));
    }
  }

  search.addEventListener("input", syncSearching);

  // ---------- the sidebar folds to a rail of icons (remembered in this browser) ----------
  const sideToggle = document.getElementById("sideToggle");
  const langTrigger = document.getElementById("langTrigger");
  // what each icon is called while its label is hidden
  const railNamed = [...nav.querySelectorAll(".dash-nav-item, .nav-parent")];

  const collapsed = () => dash.classList.contains("is-collapsed");

  /** Tooltips stand in for the labels on the rail; with the labels shown they would only repeat them. */
  function nameRail() {
    const on = collapsed();
    const label = say(on ? "sideExpand" : "sideCollapse");
    sideToggle.setAttribute("aria-label", label);
    sideToggle.title = label;
    sideToggle.setAttribute("aria-expanded", String(!on));
    railNamed.forEach((entry) => {
      const name = entry.querySelector(".dash-nav-label")?.textContent || "";
      if (on) {
        entry.title = name;
        entry.setAttribute("aria-label", name);
      } else {
        entry.removeAttribute("title");
        entry.removeAttribute("aria-label");
      }
    });
    if (on) {
      langTrigger.title = KickModLang.LANGUAGES.find((item) => item.code === (typeof lang === "string" ? lang : "en"))?.name || "";
    } else {
      langTrigger.removeAttribute("title");
    }
  }

  function setCollapsed(on, { save = true } = {}) {
    dash.classList.toggle("is-collapsed", on);
    if (on && !narrow.matches) {
      clearSearch(); // the box is hidden on the rail: no filter left behind it
    }
    nameRail();
    if (save) {
      try {
        localStorage.setItem(sideKey, on ? "1" : "0");
      } catch {
        /* storage can be off in a frame; the choice just isn't remembered */
      }
    }
  }

  let preferRail = optionsStart.preferRail;
  sideToggle.addEventListener("click", () => {
    if (!narrow.matches) preferRail = !collapsed();
    setCollapsed(!collapsed(), { save: !narrow.matches });
  });
  narrow.addEventListener("change", () => setCollapsed(narrow.matches || preferRail, { save: false }));
  // On compact screens the navigation overlays the pane. Search remains above it.
  const dismissNav = () => {
    if (narrow.matches && !collapsed()) setCollapsed(true, { save: false });
  };
  search.addEventListener("focus", dismissNav);
  scroller.addEventListener("focusin", dismissNav);
  scroller.addEventListener("pointerdown", dismissNav);
  new ResizeObserver(sizeTail).observe(scroller);

  // ---------- closing the in-page window (its × is on the window's title bar, outside this frame) ----------
  function requestClose() {
    if (embedded) {
      // the content script that made the frame checks that this comes from KickMod's own page
      window.parent.postMessage({ source: "kickmod-options", type: "close" }, "*");
    }
  }

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || event.defaultPrevented) {
      return;
    }
    // menus, the backup dialog and the search box handle their own first Escape
    if (document.querySelector(".lang-select.open, .hide-select.open, .km-select.open, dialog[open]") || search.value) {
      return;
    }
    if (narrow.matches && !collapsed()) {
      dismissNav();
      sideToggle.focus();
    } else {
      requestClose();
    }
  });

  // ---------- words ----------
  const labelled = [...document.querySelectorAll("[data-shell]")]; // nav labels, page and section titles

  function render() {
    const text = (id, key) => {
      const element = document.getElementById(id);
      if (element) {
        element.textContent = say(key);
      }
    };
    document.title = say("pageTitle");
    labelled.forEach((element) => (element.textContent = say(element.dataset.shell)));
    nav.setAttribute("aria-label", say("navLabel"));
    text("panelLead-changelog", "leadChangelog");
    nameRail(); // the rail's tooltips follow the language
    const version = chrome.runtime.getManifest().version;
    document.getElementById("homeVersion").textContent = version;
    document.getElementById("dashVersion").textContent = `v${version}`;
    // Mount the requested panel with its actual settings and localized labels together.
    if (booting) {
      if (!current) go(first);
      booting = false;
    }
    sizeTail(); // section heights change with the language
    if (pendingAction) {
      const action = pendingAction;
      pendingAction = null;
      action(); // the settings and the words are in now (options.js calls render after loading them)
    }
  }

  // first: the address (#chat-filtering), else the last place this session, else Home
  let first = location.hash.slice(1);
  if (!first) {
    try {
      first = sessionStorage.getItem(PANEL_KEY) || FIRST;
    } catch {
      first = FIRST;
    }
  }
  groups.forEach((group) => setOpen(group, false));
  window.addEventListener("hashchange", () => go(location.hash.slice(1)));

  return { show: go, render, say };
})();

/** Called by options.js after every language change. */
function renderShellText() {
  KickModShell.render();
}
