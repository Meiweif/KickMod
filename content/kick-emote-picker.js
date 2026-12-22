/*
 * The 7TV button left of Kick's emote button, and the picker above the chat input. What 7TV has to
 * show comes from kick-emotes.js; while that is dormant there is no button. The Emoji tab shows
 * kick-emoji-data.js.
 *
 * Kick's input is a Lexical editor, which undoes edits made to its nodes. So an emote's name is
 * typed in, the way a keyboard would: focus, caret, insertText.
 */
KickModRuntime.mount((life) => {
  const { setTimeout, clearTimeout, requestAnimationFrame } = life;
  const RECENT_KEY = "kickmod:7tvRecent";
  const EMOJI_RECENT_KEY = "kickmod:emojiRecent";
  const LANG_KEY = "kickmod:lang";
  const MAX_RECENT = 30;
  const MAX_EMOJI_RECENT = 36;
  const NEAR_PX = 200; // pictures this close to the visible part of the grid are asked for
  const DWELL_MS = 150; // while scrolling, a cell has to stay there this long, so one that flies past is not asked for
  const RETRY_MS = 2000; // before a picture that failed twice is asked for once more
  // the Emoji grid's measures in kick-emotes.css: cell height and flex-basis, gap, body padding, head
  const EMOJI_PX = 36;
  const EMOJI_GAP_PX = 2;
  const BODY_PAD_PX = 8;
  const HEAD_PX = 28;
  const WARM_GLYPHS = 160; // about the Emoji tab's first screen and a half
  const WARM_BATCH = 5; // keep first-time colour glyph layout within an idle frame
  const WRAPPER = "#chat-input-wrapper";
  const NATIVE = '[data-ds-icon="Smile"]'; // the icon of Kick's own emote button
  const EDITOR = '[data-lexical-editor="true"][contenteditable="true"]';
  const BUTTON = "km-7tv-button";
  const ICON =
    '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false">' +
    '<rect x="1" y="1" width="14" height="14" rx="4" fill="none" stroke="currentColor" stroke-width="1.5"/>' +
    '<path d="M5 4.75h6L7.4 11.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const line = (paths) =>
    '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" ' +
    `stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${paths}</svg>`;
  const RAIL_ICONS = {
    recent: line('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>'),
    channel: line('<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>'),
    global: line('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.7 5.6 3.7 9s-1.2 6.4-3.7 9c-2.5-2.6-3.7-5.6-3.7-9S9.5 5.6 12 3z"/>')
  };
  const MODES = [
    ["emotes", "stvTabEmotes", "stvSearch", "stvNoMatch"],
    ["emoji", "stvTabEmoji", "emojiSearch", "emojiNoMatch"]
  ];

  let lang = "en";
  let recent = [];
  let emojiRecent = [];
  let emojiSets = null; // the Emoji tab's data, parsed when first shown
  let emojiCache = null; // { lang, names, sections }: the Emoji tab's category grids, kept between switches
  let emojiWarm = false; // the glyphs of the Emoji tab's first screen have been drawn once on this page
  let mode = "emotes";
  let panel = null; // Kept during exit so another click can reverse it in place.
  let caret = null; // where the cursor last was in Kick's input
  let typing = Promise.resolve();
  const collapsed = new Set();

  const t = (key) => KickModText.get(lang, key);
  const element = (tag, className, text) => {
    const made = document.createElement(tag);
    made.className = className;
    if (text !== undefined) {
      made.textContent = text;
    }
    return made;
  };
  const editorNear = (button) => button?.closest(WRAPPER)?.querySelector(EDITOR) || null;

  // ---------- typing into Kick's input ----------
  const pause = () => new Promise((resolve) => setTimeout(resolve, 40));

  /** Put text at the cursor. An emote's name is a word, so it gets spaces around it; an emoji does not. */
  async function typeText(editor, text, word) {
    if (!editor?.isConnected) {
      return;
    }
    editor.focus({ preventScroll: true });
    const selection = getSelection();
    const range = document.createRange();
    if (caret && editor.contains(caret.startContainer)) {
      range.setStart(caret.startContainer, caret.startOffset);
      range.setEnd(caret.endContainer, caret.endOffset);
    } else {
      range.selectNodeContents(editor.lastElementChild || editor);
      range.collapse(false);
    }
    selection.removeAllRanges();
    selection.addRange(range);
    await pause(); // Lexical takes the caret over from "selectionchange"
    let typed = text;
    if (word) {
      const before = document.createRange();
      before.selectNodeContents(editor);
      before.setEnd(selection.anchorNode, selection.anchorOffset);
      typed = `${before.toString() && !/\s$/.test(before.toString()) ? " " : ""}${text} `;
    }
    document.execCommand("insertText", false, typed);
    await pause();
  }

  function insert(text, word, keepOpen) {
    const editor = editorNear(panel?.button);
    typing = typing.then(() => life.active && typeText(editor, text, word)).catch(() => {});
    if (!keepOpen) {
      close();
    }
  }

  function pickEmote(emote, keepOpen) {
    recent = [emote, ...recent.filter((item) => item.i !== emote.i)].slice(0, MAX_RECENT);
    chrome.storage.local.set({ [RECENT_KEY]: recent }).catch(() => {});
    insert(emote.n, true, keepOpen);
  }

  function pickEmoji(emoji, keepOpen) {
    emojiRecent = [emoji, ...emojiRecent.filter((item) => item !== emoji)].slice(0, MAX_EMOJI_RECENT);
    chrome.storage.local.set({ [EMOJI_RECENT_KEY]: emojiRecent }).catch(() => {});
    insert(emoji, false, keepOpen);
  }

  // ---------- pictures ----------
  /*
   * Which pictures to ask for is decided here, not by loading="lazy": that asks for hundreds at
   * once and the ones on screen wait behind them. Warmed ones are set at once; the rest as the grid
   * comes to rest near them. An animated emote shows its first frame until its animation arrives,
   * and a download for a cell that has left the view is dropped.
   */
  function createLoader(body) {
    const waiting = new WeakMap(); // cell -> { picture, emote }
    const timers = new Set();
    const fetching = new Map(); // cell in view -> its animation on the way
    let scrolledAt = -Infinity;
    const onScroll = () => (scrolledAt = performance.now());
    body.addEventListener("scroll", onScroll, { passive: true });

    /** Calls enter for a cell that comes into the observed area and stays, leave when it goes. */
    function watch(rootMargin, enter, leave) {
      const due = new Map(); // cell -> its timer
      const observer = new IntersectionObserver(
        (entries) =>
          entries.forEach(({ target, isIntersecting }) => {
            clearTimeout(due.get(target));
            timers.delete(due.get(target));
            if (!isIntersecting) {
              leave?.(target);
              return;
            }
            const timer = setTimeout(() => {
              timers.delete(timer);
              enter(target, observer);
            }, performance.now() - scrolledAt < DWELL_MS ? DWELL_MS : 0);
            due.set(target, timer);
            timers.add(timer);
          }),
        { root: body, rootMargin }
      );
      return observer;
    }

    const show = ({ picture, emote }) => {
      let failures = 0;
      picture.onerror = () => {
        failures += 1;
        if (failures === 1) {
          picture.src = KickModEmotes.animation(emote); // no still frame after all
        } else if (failures === 2) {
          setTimeout(() => (picture.src = KickModEmotes.thumb(emote)), RETRY_MS); // a dropped connection
        }
      };
      picture.fetchPriority = "high"; // ahead of the warm-up
      picture.src = KickModEmotes.thumb(emote);
    };
    const near = watch(`${NEAR_PX}px 0px`, (cell, observer) => {
      observer.unobserve(cell);
      show(waiting.get(cell));
    });
    const drop = (cell) => {
      const animated = fetching.get(cell);
      if (animated) {
        fetching.delete(cell);
        animated.onload = null;
        animated.src = ""; // the browser lets go of the download
      }
    };
    const seen = watch(
      "0px",
      (cell, observer) => {
        const { picture, emote } = waiting.get(cell);
        const animated = new Image();
        animated.onload = () => {
          fetching.delete(cell);
          observer.unobserve(cell);
          picture.onerror = null;
          picture.src = animated.src;
        };
        fetching.set(cell, animated);
        animated.src = KickModEmotes.animation(emote);
      },
      drop
    );

    return {
      add(cell, picture, emote) {
        const item = { picture, emote };
        waiting.set(cell, item);
        if (KickModEmotes.warmed(KickModEmotes.thumb(emote))) {
          show(item);
        } else {
          near.observe(cell);
        }
        if (emote.a) {
          seen.observe(cell);
        }
      },
      stop() {
        near.disconnect();
        seen.disconnect();
        timers.forEach(clearTimeout);
        timers.clear();
        [...fetching.keys()].forEach(drop);
        body.removeEventListener("scroll", onScroll);
      }
    };
  }

  // ---------- the panel ----------
  function cell(name, choose) {
    const button = element("button", "km-7tv-cell");
    button.type = "button";
    button.dataset.name = name.toLowerCase();
    button.addEventListener("click", (event) => choose(event.shiftKey));
    return button;
  }

  function emoteCell(emote) {
    const button = cell(emote.n, (keepOpen) => pickEmote(emote, keepOpen));
    button.setAttribute("aria-label", emote.n);
    const picture = element("img", "");
    picture.alt = ""; // the button carries the name
    picture.decoding = "async";
    picture.draggable = false;
    button.appendChild(picture);
    panel.loader.add(button, picture, emote);
    button.addEventListener("mouseenter", () => KickModEmotes.showTip(button, emote.n));
    button.addEventListener("mouseleave", KickModEmotes.hideTip);
    return button;
  }

  function emojiCell({ emoji, names }) {
    const button = cell(`${emoji}|${names}`, (keepOpen) => pickEmoji(emoji, keepOpen));
    button.classList.add("km-7tv-emoji");
    button.textContent = emoji;
    const name = names.split("|")[0];
    button.setAttribute("aria-label", name || emoji);
    button.title = name;
    return button;
  }

  /** A titled grid, and its button in the rail. */
  function section({ id, title, icon, svg, cells, emptyText, sized }) {
    const root = element("section", "km-7tv-section");
    root.toggleAttribute("data-sized", Boolean(sized));
    const head = element("button", "km-7tv-head");
    head.type = "button";
    const count = element("span", "km-7tv-count", String(cells.length));
    head.append(element("span", "km-7tv-title", title), count);
    head.setAttribute("aria-expanded", String(!collapsed.has(id)));
    head.addEventListener("click", () => {
      if (!collapsed.delete(id)) {
        collapsed.add(id);
      }
      head.setAttribute("aria-expanded", String(!collapsed.has(id)));
      sizeSections();
      mark();
    });
    const grid = element("div", "km-7tv-grid");
    grid.append(...cells);
    const note = element("p", "km-7tv-note", emptyText);
    note.hidden = cells.length > 0;
    root.append(head, grid, note);

    const nav = element("button", "km-7tv-nav");
    nav.type = "button";
    nav.dataset.section = id;
    nav.title = title;
    nav.setAttribute("aria-label", title);
    if (svg) {
      nav.innerHTML = svg; // constant markup
    } else {
      nav.textContent = icon;
    }
    const made = { id, root, count, cells, note, nav, found: cells.length };
    nav.addEventListener("click", () => {
      if (collapsed.delete(id)) {
        head.setAttribute("aria-expanded", "true");
        sizeSections();
      }
      panel.aim = made;
      panel.body.scrollTo({ top: root.offsetTop, behavior: "smooth" });
      mark();
    });
    return made;
  }

  /** Light up the rail button of the section at the top of the grid. */
  function mark() {
    if (!panel) {
      return;
    }
    const { body, sections } = panel;
    const shown = sections.filter((item) => !item.root.hidden);
    let active = shown[0];
    shown.forEach((item) => {
      if (item.root.offsetTop <= body.scrollTop + 2) {
        active = item;
      }
    });
    // at the very end the last sections cannot reach the top
    if (body.scrollTop > 0 && body.scrollTop + body.clientHeight >= body.scrollHeight - 2) {
      active = shown.includes(panel.aim) ? panel.aim : shown[shown.length - 1];
    }
    sections.forEach((item) => {
      item.nav.disabled = item.root.hidden;
      if (item === active) {
        item.nav.setAttribute("aria-current", "true");
      } else {
        item.nav.removeAttribute("aria-current");
      }
    });
  }

  /*
   * An Emoji category off screen is not laid out (content-visibility), so it is given the height
   * its shown cells will take: the rail scrolls to offsetTop, and the scrollbar has to be right.
   */
  function sizeSections() {
    const sized = panel?.sections.filter((item) => item.root.hasAttribute("data-sized"));
    if (!sized?.length) {
      return;
    }
    const searching = panel.root.hasAttribute("data-searching");
    const width = panel.body.clientWidth - BODY_PAD_PX * 2;
    const perRow = Math.max(1, Math.floor((width + EMOJI_GAP_PX) / (EMOJI_PX + EMOJI_GAP_PX)));
    const head = panel.body.querySelector(".km-7tv-section:not([hidden]) .km-7tv-head")?.offsetHeight || HEAD_PX;
    sized.forEach(({ id, root, found }) => {
      const rows = !searching && collapsed.has(id) ? 0 : Math.ceil(found / perRow);
      const grid = rows ? rows * EMOJI_PX + (rows - 1) * EMOJI_GAP_PX : 0;
      root.style.containIntrinsicBlockSize = `${head + grid}px`;
    });
  }

  function filter() {
    const query = panel.search.value.trim().toLowerCase();
    panel.root.toggleAttribute("data-searching", Boolean(query));
    let any = false;
    panel.sections.forEach((item) => {
      const { root, count, cells, note } = item;
      let found = 0;
      cells.forEach((cell) => {
        const hide = Boolean(query) && !cell.dataset.name.includes(query);
        if (cell.hidden !== hide) {
          cell.hidden = hide; // most stay as they are: no style work for those
        }
        found += hide ? 0 : 1;
      });
      item.found = found;
      count.textContent = String(found);
      note.hidden = Boolean(query) || cells.length > 0;
      root.hidden = Boolean(query) && !found;
      any ||= found > 0;
    });
    if (panel.noMatch) {
      panel.noMatch.hidden = !query || any;
    }
    sizeSections();
    mark();
  }

  /** Recent ones that this chat can show: a name from another channel's set would stay as text. */
  const usableRecent = () => recent.map((emote) => KickModEmotes.find(emote.n)).filter((found, i) => found?.i === recent[i].i);

  function emoteSections(sets) {
    const make = (id, titleKey, emotes, emptyKey) =>
      section({ id, title: t(titleKey), svg: RAIL_ICONS[id], cells: emotes.map(emoteCell), emptyText: t(emptyKey) });
    return [
      make("recent", "stvRecent", usableRecent(), "stvNoRecent"),
      make("channel", "stvChannel", sets.channel, sets.failed.channel ? "stvFailed" : "stvNoChannel"),
      make("global", "stvGlobal", sets.global, sets.failed.global ? "stvFailed" : "stvNoMatch")
    ];
  }

  function parseEmoji() {
    emojiSets ||= KickModEmojiData.map(([id, icon, rows]) => ({
      id,
      icon,
      items: rows.split("\n").map((row) => {
        const [emoji, names] = row.split("\t");
        return { emoji, names };
      })
    }));
    return emojiSets;
  }

  /*
   * The ~1600 emoji cells never change, so their sections are built once (while the picker sits
   * idle on the Emotes tab) and moved back in on every switch, not made again. Only Recent is new.
   */
  function emojiCategories() {
    if (emojiCache?.lang !== lang) {
      const all = parseEmoji();
      emojiCache = {
        lang,
        names: new Map(all.flatMap((set) => set.items.map((item) => [item.emoji, item.names]))),
        sections: all.map((set) =>
          section({
            id: `e:${set.id}`,
            title: t(`emoji_${set.id}`),
            icon: set.icon,
            cells: set.items.map(emojiCell),
            emptyText: "",
            sized: true
          })
        )
      };
    }
    return emojiCache;
  }

  function emojiSections() {
    const { names, sections } = emojiCategories();
    const used = emojiRecent.filter((emoji) => names.has(emoji)).map((emoji) => ({ emoji, names: names.get(emoji) }));
    return [
      section({ id: "e:recent", title: t("stvRecent"), svg: RAIL_ICONS.recent, cells: used.map(emojiCell), emptyText: t("emojiNoRecent") }),
      ...sections
    ];
  }

  const whenIdle = (work) =>
    globalThis.requestIdleCallback ? requestIdleCallback(work, { timeout: 2000 }) : setTimeout(work, 200);

  /*
   * While the Emotes tab is shown: build the Emoji sections, and draw the glyphs of the Emoji tab's
   * first screen once, unseen and a few at a time. A colour glyph is slow only the first time a page
   * draws it, so the switch then has nothing left to do.
   */
  function prepareEmoji() {
    if (mode !== "emotes") return;
    const owner = panel;
    const waiting = () => panel === owner && !owner.motion && mode === "emotes";
    if (emojiCache?.lang !== lang) {
      whenIdle(() => waiting() && emojiCategories());
    }
    if (emojiWarm) {
      return;
    }
    const glyphs = [...emojiRecent, ...parseEmoji()[0].items.slice(0, WARM_GLYPHS).map((item) => item.emoji)];
    let done = 0;
    const step = () => {
      if (!waiting()) {
        return; // the Emoji tab draws them itself, or the picker closed: the next one goes on
      }
      const probe = element("span", "km-7tv-emoji km-7tv-warm", glyphs.slice(done, (done += WARM_BATCH)).join(""));
      probe.setAttribute("aria-hidden", "true");
      panel.root.appendChild(probe);
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          probe.remove();
          if (done < glyphs.length) {
            whenIdle(step);
          } else {
            emojiWarm = true;
          }
        })
      );
    };
    whenIdle(step);
  }

  function fill() {
    const [, , searchKey, noMatchKey] = MODES.find(([id]) => id === mode);
    const sets = KickModEmotes.sets();
    panel.loader?.stop();
    panel.loader = createLoader(panel.body);
    panel.shown = sets;
    panel.aim = null;
    panel.tabs.forEach((tab) => tab.setAttribute("aria-selected", String(tab.dataset.mode === mode)));
    panel.search.placeholder = t(searchKey);
    panel.search.setAttribute("aria-label", t(searchKey));
    KickModEmotes.hideTip();
    if (mode === "emotes" && !sets) {
      panel.sections = [];
      panel.noMatch = null;
      panel.body.replaceChildren(element("p", "km-7tv-note", t("stvLoading")));
      panel.rail.replaceChildren();
      return;
    }
    panel.sections = mode === "emotes" ? emoteSections(sets) : emojiSections();
    panel.noMatch = element("p", "km-7tv-note", t(noMatchKey));
    panel.body.replaceChildren(...panel.sections.map((item) => item.root), panel.noMatch);
    panel.rail.replaceChildren(...panel.sections.map((item) => item.nav));
    panel.body.scrollTop = 0;
    filter();
  }

  function place() {
    const wrapper = panel?.button.closest(WRAPPER);
    if (!wrapper) return;
    const rect = wrapper.getBoundingClientRect();
    const width = Math.min(Math.max(rect.width, 320), 380, innerWidth - 16);
    const style = panel.root.style;
    style.width = `${width}px`;
    style.left = `${Math.max(8, Math.min(rect.right - width, innerWidth - width - 8))}px`;
    style.bottom = `${innerHeight - rect.top + 8}px`;
    style.height = `${Math.max(240, Math.min(440, rect.top - 16))}px`; // the same on both tabs
  }

  function buildPanel(button, handoff) {
    const root = element("div", "km-7tv-panel");
    root.toggleAttribute("data-handoff", handoff);
    root.setAttribute("role", "dialog");
    root.setAttribute("aria-label", t("stvButton"));
    const surface = element("div", "km-7tv-surface");
    const content = element("div", "km-7tv-content");

    const tabBar = element("div", "km-7tv-tabs");
    tabBar.setAttribute("role", "tablist");
    const tabs = MODES.map(([id, titleKey]) => {
      const tab = element("button", "km-7tv-tab", t(titleKey));
      tab.type = "button";
      tab.dataset.mode = id;
      tab.setAttribute("role", "tab");
      tab.addEventListener("click", () => {
        if (mode !== id) {
          mode = id;
          fill();
        }
      });
      return tab;
    });
    tabBar.append(...tabs);

    const main = element("div", "km-7tv-main");
    const body = element("div", "km-7tv-body");
    const rail = element("nav", "km-7tv-rail");
    main.append(body, rail);
    const search = element("input", "km-7tv-search");
    search.type = "text";
    search.autocomplete = "off";
    search.spellcheck = false;
    content.append(tabBar, main, search);
    surface.append(content);
    root.append(surface);

    // clicks inside keep the cursor where it is; the search box takes the focus, and the grid's
    // scrollbar has to get its press to be dragged
    root.addEventListener("mousedown", (event) => event.target !== search && event.target !== body && event.preventDefault());
    // typing here is not Kick's business
    root.addEventListener("keydown", (event) => event.stopPropagation());
    body.addEventListener("scroll", mark, { passive: true });
    body.addEventListener("wheel", () => (panel.aim = null), { passive: true });
    search.addEventListener("input", () => {
      body.scrollTop = 0;
      filter();
    });

    panel = { root, surface, content, tabs, body, rail, search, button, sections: [], motion: null };
    place();
    (document.fullscreenElement || document.body).appendChild(root);
    fill();
    life.listen(window, "resize", place);
  }

  // Only watch our two layers, never animated emotes. Reversing replaces the
  // pending job. A cancelled exit cannot remove a panel that has reopened.
  const transitions = () => [...panel.surface.getAnimations(), ...panel.content.getAnimations()];
  function afterMotion(done) {
    const motion = Promise.allSettled(transitions().map((animation) => animation.finished));
    panel.motion = motion;
    motion.then(() => {
      if (panel?.motion !== motion) return;
      panel.motion = null;
      done();
    });
  }

  function activeNative(button) {
    const native = button.closest(WRAPPER)?.querySelector(NATIVE)?.closest("button");
    return native?.matches('[aria-expanded="true"], [data-state="open"], [data-state="active"]') ? native : null;
  }

  function open(button, switching) {
    // Kick may already have dismissed its picker on the outside pointerdown.
    const native = activeNative(button);
    const handoff = switching || Boolean(native);
    native?.click();
    if (panel && panel.button !== button) destroyPanel();
    if (panel) {
      panel.root.toggleAttribute("data-handoff", handoff);
      panel.root.inert = false;
      place();
    } else {
      buildPanel(button, handoff);
    }
    button.setAttribute("aria-expanded", "true");
    button.dataset.state = "open";
    panel.search.focus({ preventScroll: true });
    // Keep glyph layout and construction of the Emoji tab off the opening frames.
    afterMotion(prepareEmoji);
  }

  function destroyPanel() {
    if (!panel) return;
    window.removeEventListener("resize", place);
    panel.loader?.stop();
    panel.button.setAttribute("aria-expanded", "false");
    panel.button.dataset.state = "closed";
    panel.root.remove();
    panel = null;
    KickModEmotes.hideTip();
  }

  function close() {
    if (!panel || panel.root.inert) return;
    const { root, button } = panel;
    button.setAttribute("aria-expanded", "false");
    button.dataset.state = "closed";
    root.removeAttribute("data-handoff");
    root.inert = true;
    KickModEmotes.hideTip();

    afterMotion(destroyPanel);
  }

  // ---------- the button ----------
  function createButton(native) {
    // Reuse the native state layer and focus ring without copying IDs or listeners.
    const button = element("button", `${native.className} ${BUTTON}`);
    button.type = "button";
    button.innerHTML = ICON; // constant markup
    button.setAttribute("aria-haspopup", "dialog");
    button.dataset.state = "closed";
    button.setAttribute("aria-expanded", "false");
    button.addEventListener("mousedown", (event) => event.preventDefault()); // the cursor stays in the input
    let switching = false;
    button.addEventListener("pointerdown", () => { switching = Boolean(activeNative(button)); });
    button.addEventListener("click", (event) => {
      if (panel?.button === button && !panel.root.inert) close();
      else open(button, event.detail > 0 && switching);
      switching = false;
    });
    return button;
  }

  /** Put the button where it belongs, or take it away. Kick redraws the input now and then. */
  function mount() {
    if (!KickModEmotes.channel()) {
      destroyPanel();
      document.querySelectorAll(`.${BUTTON}`).forEach((button) => button.remove());
      return;
    }
    document.querySelectorAll(WRAPPER).forEach((wrapper) => {
      const native = wrapper.querySelector(NATIVE)?.closest("button");
      if (!native) {
        return;
      }
      let button = wrapper.querySelector(`.${BUTTON}`);
      if (!button) {
        button = createButton(native);
      }
      // Kick replaces the trigger when its design variant or breakpoint changes.
      const classes = `${native.className} ${BUTTON}`;
      if (button.className !== classes) button.className = classes;
      if (button.nextElementSibling !== native) {
        native.before(button);
      }
      const label = t("stvButton");
      if (button.getAttribute("aria-label") !== label) {
        button.setAttribute("aria-label", label);
        button.title = label;
      }
    });
    if (panel && !panel.button.isConnected) {
      destroyPanel();
    } else if (panel && mode === "emotes" && panel.shown !== KickModEmotes.sets()) {
      fill(); // the sets arrived, or changed
    }
  }

  life.listen(document,
    "selectionchange",
    () => {
      const selection = getSelection();
      const node = selection?.rangeCount ? selection.anchorNode : null;
      if (node && (node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement)?.closest(`${WRAPPER} ${EDITOR}`)) {
        caret = selection.getRangeAt(0).cloneRange();
      }
    }
  );
  // anywhere else closes it, Kick's own emote button included
  life.listen(document,
    "pointerdown",
    (event) => {
      if (panel && !panel.root.contains(event.target) && !panel.button.contains(event.target)) {
        close();
      }
    },
    true
  );
  // Kick takes over the same space on activation. Finish the outgoing surface
  // before the next paint, including on keyboard clicks without a pointerdown.
  life.listen(document, "click", (event) => {
    if (!panel || !event.target.closest?.(`${WRAPPER} button`)?.querySelector(NATIVE)) return;
    close();
    transitions().forEach((animation) => animation.finish());
  }, true);
  life.listen(window,
    "keydown",
    (event) => {
      if (panel && !panel.root.inert && event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        const editor = editorNear(panel.button);
        close();
        editor?.focus({ preventScroll: true });
      }
    },
    true
  );

  KickModEmotes.onChange(mount);

  const list = (value) => (Array.isArray(value) ? value : []);
  chrome.storage.local
    .get([RECENT_KEY, EMOJI_RECENT_KEY, LANG_KEY])
    .then((data) => {
      if (!life.active) return;
      recent = list(data[RECENT_KEY]).filter((emote) => emote?.n && emote.i);
      emojiRecent = list(data[EMOJI_RECENT_KEY]);
      lang = KickModText.language(data[LANG_KEY]);
      mount();
    })
    .catch(() => {});
  life.changes((changes, area) => {
    if (area !== "local") {
      return;
    }
    if (changes[RECENT_KEY]) {
      recent = list(changes[RECENT_KEY].newValue);
    }
    if (changes[EMOJI_RECENT_KEY]) {
      emojiRecent = list(changes[EMOJI_RECENT_KEY].newValue);
    }
    if (changes[LANG_KEY]) {
      lang = KickModText.language(changes[LANG_KEY].newValue);
      destroyPanel();
      mount();
    }
  });

  return () => {
    destroyPanel();
    document.querySelectorAll("." + BUTTON).forEach((button) => button.remove());
  };
});
