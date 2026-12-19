/*
 * The settings dashboard's search box, and the "i" note on the experimental option. Searching only adds classes
 * (see popup.css), so clearing the box leaves everything as it was. Loaded before popup.js, which
 * calls KickModSearch.refresh() after the language changes.
 */
const KickModSearch = (() => {
  const input = document.getElementById("searchInput");
  const clear = document.getElementById("searchClear");
  const empty = document.getElementById("searchEmpty");
  const popup = document.getElementById("kmDash");
  // the settings rows are split into several group cards across the dashboard's panels
  const groups = [...popup.querySelectorAll(".settings")];
  const hideRow = document.getElementById("hideSelect").closest(".setting");
  const appearance = popup.querySelector(".appearance");
  const highlight = document.getElementById("highlightList").closest(".card");
  hideRow.classList.add("hide-row");

  let query = "";

  const fold = (text) => text.toLocaleLowerCase().replace(/\s+/g, " ");
  // the text of the elements, and of whatever describes the controls inside them
  const textOf = (...elements) =>
    fold(
      elements
        .filter(Boolean)
        .flatMap((element) => [
          element.textContent,
          ...[...element.querySelectorAll("[aria-describedby]")].map((c) => document.getElementById(c.getAttribute("aria-describedby"))?.textContent || "")
        ])
        .join(" ")
    );
  const matches = (...elements) => textOf(...elements).includes(query);

  /** Show or hide one element; returns whether it is shown. */
  function keep(element, shown) {
    element.classList.toggle("search-miss", !shown);
    return shown;
  }

  /** The Hide list: a match on its title or a group's name keeps everything under it. */
  function filterHide(title) {
    const all = matches(title);
    let any = false;
    hideRow.querySelectorAll(".hide-group").forEach((group) => {
      const whole = all || matches(group.querySelector(".hide-head"));
      const items = [...group.querySelectorAll(".hide-clip > *")];
      const found = items.map((item) => keep(item, whole || matches(item))).some(Boolean);
      any = keep(group, found) || any;
    });
    return keep(hideRow, all || any);
  }

  /** One group card: its title keeps every row; otherwise each row is matched on its own. */
  function filterGroup(settings) {
    const title = settings.querySelector(":scope > .section-title");
    const all = Boolean(title) && matches(title);
    let first = null;
    [...settings.children].forEach((row) => {
      if (row === title) {
        return;
      }
      const shown = row === hideRow ? (all ? keep(row, true) : filterHide(document.getElementById("hideLabel"))) : keep(row, all || matches(row));
      row.classList.remove("search-first");
      if (shown && !first) {
        first = row;
      }
    });
    first?.classList.add("search-first");
    return keep(settings, Boolean(first));
  }

  function filterSettings() {
    return groups.map(filterGroup).some(Boolean);
  }

  /** A panel with nothing left to show is hidden whole, heading included. */
  function filterPanels() {
    const shown = (blocks) => blocks.some((block) => !block.classList.contains("search-miss"));
    // a section of a group page (Chat, Moderation…) goes with its title when nothing in it matches
    popup.querySelectorAll(".dash-section").forEach((section) => {
      keep(section, shown([...section.children].filter((child) => !child.matches(".dash-section-title"))));
    });
    popup.querySelectorAll(".dash-panel").forEach((panel) => {
      const blocks = [...panel.children].filter((child) => !child.matches(".dash-panel-head, .dash-static, .dash-tail"));
      keep(panel, shown(blocks));
    });
  }

  function filterAppearance() {
    const all = matches(document.getElementById("appearanceTitle"));
    const [colour, badges] = appearance.querySelectorAll(".appearance-block");
    let any = keep(appearance.querySelector(".tier"), all || matches(appearance.querySelector(".tier")));
    any = keep(colour, all || matches(colour)) || any;
    const rows = [...badges.children].map((row) => keep(row, all || matches(row)));
    any = keep(badges, rows.some(Boolean)) || any;
    return keep(appearance, all || any);
  }

  function filterHighlight() {
    const all = matches(document.getElementById("highlightTitle"), document.getElementById("highlightHint"));
    const rows = [...document.querySelectorAll("#highlightList .role-row")].map((row) => keep(row, all || matches(row)));
    return keep(highlight, all || rows.some(Boolean));
  }

  /** Cards that are shown whole or not at all, by the text that names them. */
  function filterOthers() {
    const byId = (id) => document.getElementById(id);
    const cards = [
      // the ban counter switch and the statistics opener share one card
      [byId("channelInput").closest(".card"), [byId("secTitle-mod-stats"), byId("counterToggleLabel"), byId("channelLabel"), byId("openBtn")]],
      [byId("activeTitle").closest(".card"), [byId("activeTitle"), byId("activeList")]],
      [byId("recentSection"), [byId("recentSection")]],
      // not the rows inside: they repeat every feature's name
      [byId("hotkeys"), [byId("hotkeysTitle"), byId("hotkeysHint")]],
      [byId("backup"), [byId("backup")]]
    ];
    return cards.map(([card, texts]) => keep(card, matches(...texts))).some(Boolean);
  }

  function refresh() {
    query = fold(input.value).trim();
    popup.classList.toggle("searching", Boolean(query));
    clear.classList.toggle("hidden", !input.value);
    if (!query) {
      popup.querySelectorAll(".search-miss, .search-first").forEach((element) => element.classList.remove("search-miss", "search-first"));
      empty.classList.add("hidden");
      return;
    }
    const found = [filterSettings(), filterAppearance(), filterHighlight(), filterOthers()].some(Boolean);
    filterPanels();
    empty.classList.toggle("hidden", found);
  }

  function reset() {
    input.value = "";
    refresh();
    input.focus();
  }

  input.addEventListener("input", refresh);
  clear.addEventListener("click", reset);
  input.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && input.value) {
      event.preventDefault(); // the first Escape clears, the next one closes the settings window
      reset();
    }
  });

  // ---------- the note on the "i" ----------
  const info = document.getElementById("categoryRowsInfo");
  const tip = document.getElementById("infoTip");

  function showTip() {
    const anchor = info.getBoundingClientRect();
    const width = document.documentElement.clientWidth;
    const left = Math.max(8, Math.min(anchor.left + anchor.width / 2 - tip.offsetWidth / 2, width - tip.offsetWidth - 8));
    const above = anchor.top - tip.offsetHeight - 6;
    tip.style.left = `${left}px`;
    tip.style.top = `${above >= 8 ? above : anchor.bottom + 6}px`;
    tip.classList.add("open");
  }

  const hideTip = () => tip.classList.remove("open");

  info.addEventListener("mouseenter", showTip);
  info.addEventListener("mouseleave", hideTip);
  info.addEventListener("focus", () => info.matches(":focus-visible") && showTip());
  info.addEventListener("blur", hideTip);
  info.addEventListener("keydown", (event) => event.key === "Escape" && hideTip());
  document.addEventListener("scroll", hideTip, true);

  return { refresh };
})();
