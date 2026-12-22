/*
 * The popup's switches for Chat Search, Session Chat Stats and the Following sidebar's sorting
 * and pins, with the list of pinned channels.
 * Loaded before popup.js; uses its t() and byId() at run time. The page side:
 * content/kick-chat-search.js, content/kick-session-stats.js and content/kick-following-tools.js.
 */
const CHAT_TOOL_KEYS = {
  chatSearchToggle: "kickmod:chatSearch",
  sessionStatsToggle: "kickmod:sessionStats",
  followSortToggle: "kickmod:followSort",
  followPinsToggle: "kickmod:followPins"
};
const FOLLOW_PINNED_KEY = "kickmod:followPinned";
let chatWidth = null;
let followPinned = [];

function renderChatToolsText() {
  const labels = {
    chatWidthLabel: "chatWidth",
    chatWidthHint: "chatWidthHint",
    chatWidthReset: "chatWidthReset",
    chatSearchLabel: "chatSearchToggle",
    chatSearchHint: "chatSearchHint",
    sessionStatsLabel: "sessionStatsToggle",
    sessionStatsHint: "sessionStatsHint",
    followSortLabel: "followSortToggle",
    followSortHint: "followSortHint",
    followPinsLabel: "followPinsToggle",
    followPinsHint: "followPinsHint"
  };
  Object.entries(labels).forEach(([id, key]) => {
    byId(id).textContent = t(key);
  });
  renderChatWidth();
  renderPinned();
}

function renderChatWidth() {
  const slider = byId("chatWidth");
  slider.value = String(chatWidth ?? 340);
  const value = chatWidth === null ? t("chatWidthDefault") : `${slider.value} px`;
  slider.setAttribute("aria-valuetext", value);
  byId("chatWidthValue").dataset.default = t("chatWidthDefault");
  byId("chatWidthValue").textContent = value;
  byId("chatWidthReset").disabled = chatWidth === null;
}

/** The pinned channels, each with a × to unpin it; pinning itself is done on the sidebar. */
function renderPinned() {
  const list = byId("followPinnedList");
  if (!followPinned.length) {
    list.replaceChildren(node("p", "setting-hint pin-empty", t("followPinsEmpty")));
    return;
  }
  list.replaceChildren(
    ...followPinned.map((slug) => {
      const chip = node("span", "pin-chip");
      chip.append(node("span", "pin-chip-name", slug));
      const remove = node("button", "pin-chip-x", "×");
      remove.type = "button";
      remove.title = t("followUnpin");
      remove.setAttribute("aria-label", `${t("followUnpin")}: ${slug}`);
      remove.addEventListener("click", () => {
        followPinned = followPinned.filter((item) => item !== slug);
        chrome.storage.local.set({ [FOLLOW_PINNED_KEY]: followPinned });
        renderPinned();
      });
      chip.append(remove);
      return chip;
    })
  );
}

/** Put the stored values into the switches; all are on until switched off. */
function applyChatTools(data) {
  chatWidth = data["kickmod:chatWidth"] ?? null;
  renderChatWidth();
  Object.entries(CHAT_TOOL_KEYS).forEach(([id, key]) => {
    byId(id).checked = data[key] !== false;
  });
  followPinned = Array.isArray(data[FOLLOW_PINNED_KEY]) ? data[FOLLOW_PINNED_KEY].filter((slug) => typeof slug === "string") : [];
  renderPinned();
  syncChatTools();
}

/** The pinned list is greyed out while pinning is off. */
function syncChatTools() {
  byId("followPinsSetting").classList.toggle("is-off", !byId("followPinsToggle").checked);
}

function wireChatTools() {
  // The thumb and readout follow every movement. Commit one native layout
  // change on release, or one per step for keyboard users.
  byId("chatWidth").addEventListener("input", (event) => {
    chatWidth = event.target.valueAsNumber;
    renderChatWidth();
  });
  byId("chatWidth").addEventListener("change", () => chrome.storage.local.set({ "kickmod:chatWidth": chatWidth }));
  byId("chatWidthReset").addEventListener("click", () => {
    chatWidth = null;
    renderChatWidth();
    chrome.storage.local.remove("kickmod:chatWidth");
  });
  Object.entries(CHAT_TOOL_KEYS).forEach(([id, key]) => {
    byId(id).addEventListener("change", (event) => chrome.storage.local.set({ [key]: event.target.checked }));
  });
  byId("followPinsToggle").addEventListener("change", syncChatTools);
  // pinned on the sidebar while the popup is open
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local") return;
    if (changes["kickmod:chatWidth"]) {
      chatWidth = changes["kickmod:chatWidth"].newValue ?? null;
      renderChatWidth();
    }
    if (area === "local" && changes[FOLLOW_PINNED_KEY]) {
      const value = changes[FOLLOW_PINNED_KEY].newValue;
      followPinned = Array.isArray(value) ? value.filter((slug) => typeof slug === "string") : [];
      renderPinned();
    }
  });
}
