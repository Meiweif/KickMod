/*
 * A dropdown drawn in the dashboard's own style in place of the browser's <select>.
 *
 * The <select> stays in the page, hidden, and remains the one source of truth: other scripts keep
 * reading and setting its value, filling its options and disabling it exactly as before, and its
 * "change" event still fires when a choice is made here. The drawn button shows what the select
 * holds; it is refreshed when the select's value or disabled state is set (the two properties are
 * wrapped on that one element), and the list is built from the select's options each time it opens.
 * No observers, no timers; while closed, nothing listens outside the component.
 *
 *   KickModSelect.enhance(selectElement)
 */
const KickModSelect = (() => {
  let uid = 0;

  function enhance(select) {
    const id = `km-select-${++uid}`;
    const root = document.createElement("div");
    root.className = "km-select";
    const button = document.createElement("button");
    button.type = "button";
    button.className = "km-select-btn";
    button.setAttribute("aria-haspopup", "listbox");
    button.setAttribute("aria-expanded", "false");
    button.setAttribute("aria-controls", `${id}-list`);
    const value = document.createElement("span");
    value.className = "km-select-value";
    const chevron = document.createElement("span");
    chevron.className = "km-select-chevron";
    chevron.setAttribute("aria-hidden", "true");
    button.append(value, chevron);
    const list = document.createElement("ul");
    list.className = "km-select-list";
    list.id = `${id}-list`;
    list.setAttribute("role", "listbox");
    root.append(button, list);
    select.hidden = true;
    select.tabIndex = -1;
    select.after(root);

    let active = -1; // the highlighted entry while open

    const options = () => [...select.options];

    function refresh() {
      value.textContent = select.selectedOptions[0]?.textContent || "";
      button.disabled = select.disabled;
      root.classList.toggle("is-disabled", select.disabled);
      const label = select.getAttribute("aria-label");
      if (label) {
        button.setAttribute("aria-label", `${label}: ${value.textContent}`);
        list.setAttribute("aria-label", label);
      }
      if (select.disabled) {
        close(false);
      }
    }

    // the page sets these from code (loading settings, switching a parent switch): keep the button in step
    const wrap = (name) => {
      const native = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(select), name)
        || Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, name);
      Object.defineProperty(select, name, {
        configurable: true,
        get() {
          return native.get.call(this);
        },
        set(next) {
          native.set.call(this, next);
          refresh();
        }
      });
    };
    wrap("value");
    wrap("disabled");

    function highlight(index) {
      const items = [...list.children];
      active = Math.max(0, Math.min(index, items.length - 1));
      items.forEach((item, i) => item.classList.toggle("is-active", i === active));
      if (items[active]) {
        button.setAttribute("aria-activedescendant", items[active].id);
        items[active].scrollIntoView({ block: "nearest" });
      }
    }

    function open() {
      if (root.classList.contains("open") || select.disabled) {
        return;
      }
      list.replaceChildren(
        ...options().map((option, index) => {
          const item = document.createElement("li");
          item.id = `${id}-opt-${index}`;
          item.className = "km-select-option";
          item.setAttribute("role", "option");
          item.setAttribute("aria-selected", String(option.selected));
          item.dataset.index = String(index);
          item.textContent = option.textContent;
          return item;
        })
      );
      root.classList.add("open");
      button.setAttribute("aria-expanded", "true");
      highlight(select.selectedIndex);
      document.addEventListener("pointerdown", onOutside, true);
    }

    function close(focus = true) {
      if (!root.classList.contains("open")) {
        return;
      }
      root.classList.remove("open");
      button.setAttribute("aria-expanded", "false");
      button.removeAttribute("aria-activedescendant");
      document.removeEventListener("pointerdown", onOutside, true);
      if (focus) {
        button.focus();
      }
    }

    function choose(index) {
      const option = options()[index];
      close();
      if (option && option.value !== select.value) {
        select.value = option.value;
        select.dispatchEvent(new Event("change", { bubbles: true })); // the page saves it, as with the real select
      }
    }

    function onOutside(event) {
      if (!root.contains(event.target)) {
        close(false);
      }
    }

    button.addEventListener("click", () => (root.classList.contains("open") ? close() : open()));
    list.addEventListener("click", (event) => {
      const item = event.target.closest(".km-select-option");
      if (item) {
        choose(Number(item.dataset.index));
      }
    });
    list.addEventListener("pointermove", (event) => {
      const item = event.target.closest(".km-select-option");
      if (item && Number(item.dataset.index) !== active) {
        highlight(Number(item.dataset.index));
      }
    });
    button.addEventListener("keydown", (event) => {
      const isOpen = root.classList.contains("open");
      const count = select.options.length;
      switch (event.key) {
        case "ArrowDown":
        case "ArrowUp": {
          event.preventDefault();
          if (!isOpen) {
            open();
            return;
          }
          highlight((active + (event.key === "ArrowDown" ? 1 : -1) + count) % count);
          return;
        }
        case "Home":
        case "End":
          if (isOpen) {
            event.preventDefault();
            highlight(event.key === "Home" ? 0 : count - 1);
          }
          return;
        case "Enter":
        case " ":
          event.preventDefault();
          if (isOpen) {
            choose(active);
          } else {
            open();
          }
          return;
        case "Escape":
          if (isOpen) {
            event.preventDefault(); // the settings window stays open (see options-shell.js)
            event.stopPropagation();
            close();
          }
          return;
        case "Tab":
          close(false);
          return;
        default:
      }
    });

    refresh();
    return { refresh };
  }

  return { enhance };
})();

// every dropdown of the dashboard (today: the keyword alert's sound)
document.querySelectorAll(".dash-panel select").forEach((select) => KickModSelect.enhance(select));
