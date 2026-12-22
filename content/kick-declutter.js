/*
 * Applies the popup's "Hide Kick UI elements" choices and the "N new messages" switch (rules in
 * kick-declutter.css), and tells kick-modlog-page.js whether to write ban and timeout notices.
 */
KickModRuntime.mount((life) => {
  const { requestAnimationFrame } = life;
  const SETTING_KEY = "kickmod:hide";
  const NEW_MESSAGES_KEY = "kickmod:hideNewMessages";
  const VISIBILITY_KEY = "kickmod:modVisibility";
  const DIM_KEY = "kickmod:dimDeleted";
  const KEEP_TEXT_KEY = "kickmod:sendKeep";
  const REPEAT_KEY = "kickmod:repeatMessage";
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
    "quickEmotes",
    "liveStats", "categoryRows"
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
  let visibility = false;
  let dimDeleted = false;
  let sendKeep = false;
  let repeatMessage = false;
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
    flag("data-km-modlog", visibility === true || visibility === "actions");
    flag("data-km-keep-banned", visibility === true || visibility === "messages");
    flag("data-km-dim-deleted", dimDeleted);
    flag("data-km-send-keep", sendKeep);
    flag("data-km-repeat-message", repeatMessage);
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
    if (selecting) {
      missed = true;
    } else if (!pending) {
      pending = requestAnimationFrame(onFrame);
    }
  }

  // While the primary button is held on Home (selecting text), the pass waits for the release
  let selecting = false;
  let missed = false;

  function release() {
    selecting = false;
    if (missed) {
      missed = false;
      onMutation();
    }
  }

  life.listen(window,
    "pointerdown",
    (event) => {
      selecting = event.button === 0 && location.pathname === "/";
    },
    true
  );
  ["pointerup", "pointercancel", "dragend", "blur"].forEach((type) => life.listen(window, type, release, true));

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
    watch();
    markNotices();
  }

  chrome.storage.local
    .get([SETTING_KEY, NEW_MESSAGES_KEY, VISIBILITY_KEY, DIM_KEY, KEEP_TEXT_KEY, REPEAT_KEY, ...SMOOTH_KEYS])
    .then((data) => {
      if (!life.active) return;
      smooth = data[SMOOTH_KEYS[0]] === true ? levelOf(data[SMOOTH_KEYS[1]]) : 0;
      hideNewMessages = data[NEW_MESSAGES_KEY] !== false;
      visibility = data[VISIBILITY_KEY] ?? true;
      dimDeleted = data[DIM_KEY] === true;
      sendKeep = data[KEEP_TEXT_KEY] === true;
      repeatMessage = data[REPEAT_KEY] === true;
      load(data[SETTING_KEY]);
      markNewMessages();
    })
    .catch(() => {});
  life.changes((changes, area) => {
    if (area !== "local") {
      return;
    }
    if (changes[SETTING_KEY]) {
      load(changes[SETTING_KEY].newValue);
    }
    if (changes[NEW_MESSAGES_KEY]) {
      hideNewMessages = changes[NEW_MESSAGES_KEY].newValue !== false;
      apply();
      watch();
      markNewMessages();
    }
    if (SMOOTH_KEYS.some((key) => changes[key])) {
      chrome.storage.local.get(SMOOTH_KEYS).then((data) => {
        if (!life.active) return;
        smooth = data[SMOOTH_KEYS[0]] === true ? levelOf(data[SMOOTH_KEYS[1]]) : 0;
        apply();
      });
    }
    if (changes[VISIBILITY_KEY]) {
      visibility = changes[VISIBILITY_KEY].newValue ?? true;
      apply();
    }
    if (changes[KEEP_TEXT_KEY] || changes[REPEAT_KEY]) {
      if (changes[KEEP_TEXT_KEY]) sendKeep = changes[KEEP_TEXT_KEY].newValue === true;
      if (changes[REPEAT_KEY]) repeatMessage = changes[REPEAT_KEY].newValue === true;
      apply();
    }
    if (changes[DIM_KEY]) {
      dimDeleted = changes[DIM_KEY].newValue === true;
      apply();
    }
  });

  // in case the page rewrote <html>
  const flags = new MutationObserver(apply);
  flags.observe(document.documentElement, { attributes: true });

  // Hiding is plain CSS. The whole page is watched only while an option needs elements marked first.
  const pageObserver = new MutationObserver(onMutation);
  let watching = false;

  function watch() {
    const needed = Boolean(hideNewMessages || settings.followersOnly || settings.slowMode || settings.connecting);
    if (needed === watching) {
      return;
    }
    watching = needed;
    if (needed) {
      pageObserver.observe(document.documentElement, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["aria-label", "class"]
      });
    } else {
      pageObserver.disconnect();
    }
  }

  return () => {
    flags.disconnect();
    pageObserver.disconnect();
    settings = {};
    hideNewMessages = visibility = dimDeleted = false;
    sendKeep = repeatMessage = false;
    smooth = 0;
    apply();
    for (const attribute of ["data-km-mode-notice", "data-km-new-messages"]) {
      document.querySelectorAll("[" + attribute + "]").forEach((el) => el.removeAttribute(attribute));
    }
  };
});
