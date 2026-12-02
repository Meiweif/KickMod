/*
 * Applies the popup's "Hide Kick UI elements" choices and the "N new messages" switch (rules in
 * kick-declutter.css), and tells kick-modlog-page.js whether to write ban and timeout notices.
 */
(() => {
  const SETTING_KEY = "kickmod:hide";
  const NEW_MESSAGES_KEY = "kickmod:hideNewMessages";
  const MODLOG_KEY = "kickmod:modLog";
  const SMOOTH_KEYS = ["kickmod:smooth", "kickmod:smoothLevel"];
  // Kick's "3 new messages ↓", in any language: a count and the arrow
  const NEW_MESSAGES = /^(?=[^]*\p{Nd})[^]*↓\s*$/u;
  const ITEMS = [
    "follow", "giftSubs", "subscribe",
    "channelPoints", "kicks", "drops",
    "followersOnly", "slowMode", "connecting",
    "pinnedBanner",
    "pinIcon", "deleteIcon",
    "similarChannels", "recommended",
    "prediction", "kicksBanner", "gifterBoard",
    "quickEmotes"
  ];
  // 1.9.0 stored one switch per group
  const OLD_GROUPS = {
    actions: ["follow", "giftSubs", "subscribe"],
    chatIcons: ["channelPoints", "kicks", "drops"],
    notices: ["followersOnly", "slowMode"],
    pinned: ["pinnedBanner"]
  };
  const NOTICE_SELECTOR = '[role="status"][aria-label^="Chat state:"]';
  // only these two states; bans, timeouts and the others stay visible
  // Kick words the "Connecting to chatroom..." notice in the page's language, but always gives it
  // the same lightning-bolt icon
  const CONNECTING_ICON = 'svg[data-ds-icon="LightningBolt"]';
  const NOTICE_KINDS = [
    ["followers", /follower|фолловер|takipçi/i],
    ["slow", /slow mode|медленн|yavaş/i]
  ];

  let settings = {};
  let hideNewMessages = false;
  let modLog = true;
  let smooth = 0; // 0 off, else the level 1-10
  let frame = 0;

  const levelOf = (value) => (Number.isInteger(value) && value >= 1 && value <= 10 ? value : 5);
  const attribute = (item) => `data-km-hide-${item.toLowerCase()}`;

  function markNotices() {
    frame = 0;
    document.querySelectorAll(NOTICE_SELECTOR).forEach((notice) => {
      const text = notice.getAttribute("aria-label");
      const kind = notice.querySelector(CONNECTING_ICON)
        ? "connecting"
        : NOTICE_KINDS.find(([, pattern]) => pattern.test(text))?.[0];
      if (!kind) {
        notice.removeAttribute("data-km-mode-notice");
      } else if (notice.getAttribute("data-km-mode-notice") !== kind) {
        notice.setAttribute("data-km-mode-notice", kind);
      }
    });
  }

  function markNewMessages() {
    document.querySelectorAll('button[data-variant="default"][data-size="sm"]').forEach((button) => {
      const is = NEW_MESSAGES.test(button.textContent);
      if (button.hasAttribute("data-km-new-messages") !== is) {
        button.toggleAttribute("data-km-new-messages", is);
      }
    });
  }

  function flag(name, on) {
    const root = document.documentElement;
    if (root.hasAttribute(name) !== on) {
      root.toggleAttribute(name, on);
    }
  }

  function apply() {
    const root = document.documentElement;
    flag("data-km-hide-newmessages", hideNewMessages);
    flag("data-km-modlog", modLog);
    if (smooth ? root.getAttribute("data-km-smooth") !== String(smooth) : root.hasAttribute("data-km-smooth")) {
      smooth ? root.setAttribute("data-km-smooth", String(smooth)) : root.removeAttribute("data-km-smooth");
    }
    ITEMS.forEach((item) => {
      const on = Boolean(settings[item]);
      if (root.hasAttribute(attribute(item)) !== on) {
        root.toggleAttribute(attribute(item), on);
      }
    });
  }

  let pending = 0;

  function onFrame() {
    pending = 0;
    apply(); // in case the page rewrote <html>
    if (hideNewMessages) {
      markNewMessages();
    }
    if ((settings.followersOnly || settings.slowMode || settings.connecting)) {
      markNotices();
    }
  }

  // once per frame however many mutations the page makes (Home's feed makes thousands), and still
  // before the next paint, so nothing flashes
  function onMutation() {
    if (!pending) {
      pending = requestAnimationFrame(onFrame);
    }
  }

  function load(value) {
    settings = { ...value };
    Object.entries(OLD_GROUPS).forEach(([group, items]) => {
      if (value?.[group]) {
        items.forEach((item) => {
          settings[item] = true;
        });
      }
    });
    apply();
    markNotices();
  }

  chrome.storage.local
    .get([SETTING_KEY, NEW_MESSAGES_KEY, MODLOG_KEY, ...SMOOTH_KEYS])
    .then((data) => {
      smooth = data[SMOOTH_KEYS[0]] === true ? levelOf(data[SMOOTH_KEYS[1]]) : 0;
      hideNewMessages = data[NEW_MESSAGES_KEY] === true;
      modLog = data[MODLOG_KEY] !== false;
      load(data[SETTING_KEY]);
      markNewMessages();
    })
    .catch(() => {});
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local") {
      return;
    }
    if (changes[SETTING_KEY]) {
      load(changes[SETTING_KEY].newValue);
    }
    if (changes[NEW_MESSAGES_KEY]) {
      hideNewMessages = changes[NEW_MESSAGES_KEY].newValue === true;
      apply();
      markNewMessages();
    }
    if (SMOOTH_KEYS.some((key) => changes[key])) {
      chrome.storage.local.get(SMOOTH_KEYS).then((data) => {
        smooth = data[SMOOTH_KEYS[0]] === true ? levelOf(data[SMOOTH_KEYS[1]]) : 0;
        apply();
      });
    }
    if (changes[MODLOG_KEY]) {
      modLog = changes[MODLOG_KEY].newValue !== false;
      apply();
    }
  });

  new MutationObserver(onMutation).observe(document.documentElement, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["aria-label", "class"]
  });
})();
