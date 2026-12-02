/* Adds a static KickMod button to the left of "Claim your reward" in Kick's top bar, on channel pages. */
(() => {
  const HOST_ATTR = "data-kickmod-button";
  // the reward button has no id or test id, only its translated label
  const REWARD_LABEL = /reward|наград|ödül|recompensa|récompense|belohnung|premio|nagrod|مكاف|جائز/i;
  const RESERVED = new Set([
    "browse", "following", "categories", "category", "search", "settings", "dashboard",
    "subscriptions", "transactions", "clips", "videos", "auth", "login", "signup", "wallet",
    "drops", "events", "about", "help", "terms-of-service", "privacy-policy", "community-guidelines"
  ]);

  const anchors = new WeakMap();
  let label = "KickMod";
  let observer = null;
  const SETTING_KEY = "kickmod:headerButton";
  let enabled = true;
  let placed = false; // our button may be on the page

  const alive = () => Boolean(globalThis.chrome?.runtime?.id);

  function channelSlug() {
    const first = location.pathname.split("/")[1]?.toLowerCase() || "";
    return /^[a-z0-9][a-z0-9_.-]{1,31}$/.test(first) && !RESERVED.has(first) ? first : null;
  }

  function rewardButtons() {
    return [...document.querySelectorAll("nav button[aria-label]")].filter(
      (button) =>
        REWARD_LABEL.test(button.getAttribute("aria-label")) &&
        // chat buttons (Drops, Channel Points) carry test ids; the top bar one does not
        !button.dataset.testid &&
        // Kick's inert loading placeholder is part of the server markup: leave it to React
        !button.closest("[inert]")
    );
  }

  /** The item of the top bar's row that holds the button (it sits inside popover wrappers). */
  function rowItem(button) {
    const cached = anchors.get(button);
    if (cached?.isConnected && cached.contains(button)) {
      return cached;
    }
    let item = button;
    while (item.parentElement && item.parentElement.tagName !== "NAV") {
      const parent = item.parentElement;
      const style = getComputedStyle(parent);
      const siblings = [...parent.children].filter(
        (child) => !child.hasAttribute(HOST_ATTR) && !/absolute|fixed/.test(getComputedStyle(child).position)
      );
      if (style.display.includes("flex") && style.flexDirection === "row" && siblings.length > 1) {
        break;
      }
      item = parent;
    }
    anchors.set(button, item);
    return item;
  }

  function openStatistics(event) {
    event.preventDefault();
    event.stopPropagation();
    const channel = channelSlug();
    if (!channel) {
      return;
    }
    try {
      chrome.runtime.sendMessage({ type: "KICKMOD_OPEN_STATISTICS", channel }).catch(() => {});
    } catch {
      // the extension was reloaded; this old button can no longer reach it
      shutdown();
    }
  }

  function createButton(reference) {
    const size = reference.offsetHeight || 32;
    const host = document.createElement("span");
    host.setAttribute(HOST_ATTR, "");
    // shadow root: Kick's styles and ours cannot affect each other
    const root = host.attachShadow({ mode: "open" });
    const style = document.createElement("style");
    style.textContent = `
      :host { display: inline-flex; flex: none; align-self: center; width: ${size}px; height: ${size}px; }
      button {
        box-sizing: border-box; display: inline-flex; align-items: center; justify-content: center;
        width: 100%; height: 100%; margin: 0; padding: 0;
        background: #24272c; border: 1px solid rgba(255,255,255,0.08); border-radius: 4px;
        cursor: pointer; transform: none; transition: none;
      }
      button:hover { border-color: rgba(83,252,24,0.55); }
      button:focus-visible { outline: 2px solid #53fc18; outline-offset: 2px; }
      img { display: block; width: 70%; height: 70%; border-radius: 5px; pointer-events: none; }
    `;
    const button = document.createElement("button");
    button.type = "button";
    button.title = label;
    button.setAttribute("aria-label", label);
    const icon = document.createElement("img");
    icon.alt = "";
    icon.draggable = false;
    icon.src = chrome.runtime.getURL("icons/icon128.png");
    button.appendChild(icon);
    button.addEventListener("click", openStatistics);
    root.append(style, button);
    return host;
  }

  /** Cheap and idempotent: runs inside the observer callback, with no timers. */
  function sync() {
    if (!alive()) {
      shutdown();
      return;
    }
    const targets = new Map();
    if (enabled && channelSlug()) {
      rewardButtons().forEach((button) => targets.set(rowItem(button), button));
    } else if (!placed) {
      return; // Home, Browse, ...: nothing of ours is on the page, so nothing to scan for
    }

    // drop buttons that are no longer next to the reward button
    document.querySelectorAll(`[${HOST_ATTR}]`).forEach((host) => {
      if (!targets.has(host.nextElementSibling)) {
        host.remove();
      }
    });
    targets.forEach((button, item) => {
      if (item.parentElement && !item.previousElementSibling?.hasAttribute(HOST_ATTR)) {
        item.parentElement.insertBefore(createButton(button), item);
        placed = true;
      }
    });
    placed = targets.size > 0 || (placed && Boolean(document.querySelector(`[${HOST_ATTR}]`)));
  }

  function shutdown() {
    observer?.disconnect();
    document.querySelectorAll(`[${HOST_ATTR}]`).forEach((host) => host.remove());
  }

  async function loadLabel() {
    try {
      const data = await chrome.storage.local.get("kickmod:lang");
      label = KickModText.get(KickModText.language(data["kickmod:lang"]), "button");
    } catch {
      return;
    }
    document.querySelectorAll(`[${HOST_ATTR}]`).forEach((host) => {
      const button = host.shadowRoot.querySelector("button");
      button.title = label;
      button.setAttribute("aria-label", label);
    });
  }

  // used by kick-counter.js: where the top bar's KickMod button (or, if switched off, the reward button) is
  globalThis.KickModTopBar = {
    anchors() {
      const own = [...document.querySelectorAll(`nav [${HOST_ATTR}]`)];
      const visible = (elements) => elements.filter((element) => element.getClientRects().length && element.closest("nav"));
      const found = visible(own.length ? own : rewardButtons().map(rowItem));
      // neither button on this page: start of the bar's right-hand group
      return found.length ? found : visible([...document.querySelectorAll("nav > :last-child > :first-child")]);
    }
  };

  // the popup switch takes effect in every open tab at once
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes[SETTING_KEY]) {
      enabled = changes[SETTING_KEY].newValue !== false;
      sync();
    }
    if (area === "local" && changes["kickmod:lang"]) {
      loadLabel();
    }
  });

  function start() {
    observer = new MutationObserver(sync);
    observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["aria-label", "inert"]
    });
    sync();
    loadLabel();
  }

  // read the setting first (a few ms) so a switched-off button never flashes
  chrome.storage.local
    .get(SETTING_KEY)
    .then((data) => {
      enabled = data[SETTING_KEY] !== false;
    })
    .catch(() => {})
    .finally(start);
})();
