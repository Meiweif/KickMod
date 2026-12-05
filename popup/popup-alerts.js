/*
 * The popup's reward timer and chat-rules switches, and the "Highlight Keywords" block: keywords,
 * highlighted users, the outline colour and the alert sound. Loaded before popup.js; uses its t(),
 * byId() and node() at run time. The page side: content/kick-rewards-timer.js,
 * content/kick-auto-rules.js and content/kick-chat-highlights.js; the tones: lib/sounds.js.
 */
const ALERT_KEYS = {
  rewards: "kickmod:rewardsTimer",
  drops: "kickmod:dropsTracker",
  events: "kickmod:eventsTracker",
  autoRules: "kickmod:autoRules",
  on: "kickmod:chatHighlights",
  keywords: "kickmod:hlKeywords",
  users: "kickmod:hlUsers",
  color: "kickmod:hlColor",
  colorOn: "kickmod:hlColorOn",
  sound: "kickmod:hlSound",
  tone: "kickmod:hlTone",
  volume: "kickmod:hlVolume"
};
const KW_DEFAULT_COLOR = "#00d17a";
const KW_DEFAULT_VOLUME = 60;
let kwColorTimer = null;

const saveAlert = (name, value) => chrome.storage.local.set({ [ALERT_KEYS[name]]: value });
const cleanList = (text) =>
  text
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean)
    .join(", ");

/**
 * Grey out what has no effect: everything when the block is off, the colour when outlines are off,
 * the sound rows when sound is.
 */
function syncKwState() {
  const on = byId("kwToggle").checked;
  const colorOn = byId("kwColorOn").checked;
  const sound = byId("kwSound").checked;
  byId("kwSetting").classList.toggle("is-off", !on);
  byId("kwSetting").classList.toggle("is-plain", !colorOn);
  byId("kwSetting").classList.toggle("is-silent", !sound);
  ["kwWords", "kwUsers", "kwColorOn", "kwSound"].forEach((id) => {
    byId(id).disabled = !on;
  });
  byId("kwColor").disabled = !on || !colorOn;
  ["kwTone", "kwTest", "kwVolume"].forEach((id) => {
    byId(id).disabled = !on || !sound;
  });
}

function showKwColor(color) {
  byId("kwColor").value = color;
  byId("kwPreview").style.setProperty("--km-kw", color);
}

function showKwVolume(volume) {
  byId("kwVolume").value = String(volume);
  byId("kwVolumeValue").textContent = `${volume}%`;
}

function renderAlertText() {
  const labels = {
    rewardsLabel: "rewardsToggle",
    rewardsHint: "rewardsHint",
    dropsLabel: "dropsToggle",
    dropsHint: "dropsHint",
    eventsLabel: "eventsToggle",
    eventsHint: "eventsHint",
    autoRulesLabel: "autoRulesToggle",
    autoRulesHint: "autoRulesHint",
    kwLabel: "kwToggle",
    kwHint: "kwHint",
    kwWordsLabel: "kwWords",
    kwUsersLabel: "kwUsers",
    kwColorOnLabel: "kwColor",
    kwColorLabel: "kwColorSwatch",
    kwSoundLabel: "kwSound",
    kwTest: "kwTest"
  };
  Object.entries(labels).forEach(([id, key]) => {
    byId(id).textContent = t(key);
  });
  byId("kwWords").placeholder = t("kwWordsPlaceholder");
  byId("kwUsers").placeholder = t("kwUsersPlaceholder");
  byId("kwPreview").textContent = t("kwPreview");
  byId("kwVolume").setAttribute("aria-label", t("kwVolume"));
  byId("kwTone").setAttribute("aria-label", t("kwTone"));
  const tone = byId("kwTone").value;
  byId("kwTone").replaceChildren(
    ...KickModSounds.TONES.map((id) => {
      const option = node("option", null, t(`kwTone_${id}`));
      option.value = id;
      return option;
    })
  );
  byId("kwTone").value = tone || KickModSounds.DEFAULT_TONE;
}

/** Put the stored values into the controls. Called by reloadSettings() in popup.js. */
function applyAlerts(data) {
  byId("rewardsToggle").checked = data[ALERT_KEYS.rewards] !== false;
  byId("dropsToggle").checked = data[ALERT_KEYS.drops] !== false;
  byId("eventsToggle").checked = data[ALERT_KEYS.events] !== false;
  byId("autoRulesToggle").checked = data[ALERT_KEYS.autoRules] !== false;
  byId("kwToggle").checked = data[ALERT_KEYS.on] !== false;
  byId("kwWords").value = typeof data[ALERT_KEYS.keywords] === "string" ? data[ALERT_KEYS.keywords] : "";
  byId("kwUsers").value = typeof data[ALERT_KEYS.users] === "string" ? data[ALERT_KEYS.users] : "";
  showKwColor(/^#[0-9a-f]{6}$/i.test(data[ALERT_KEYS.color] || "") ? data[ALERT_KEYS.color] : KW_DEFAULT_COLOR);
  byId("kwColorOn").checked = data[ALERT_KEYS.colorOn] !== false;
  byId("kwSound").checked = data[ALERT_KEYS.sound] === true;
  byId("kwTone").value = KickModSounds.TONES.includes(data[ALERT_KEYS.tone]) ? data[ALERT_KEYS.tone] : KickModSounds.DEFAULT_TONE;
  const volume = data[ALERT_KEYS.volume];
  showKwVolume(Number.isInteger(volume) && volume >= 0 && volume <= 100 ? volume : KW_DEFAULT_VOLUME);
  syncKwState();
}

function wireAlerts() {
  byId("rewardsToggle").addEventListener("change", (event) => saveAlert("rewards", event.target.checked));
  byId("dropsToggle").addEventListener("change", (event) => saveAlert("drops", event.target.checked));
  byId("eventsToggle").addEventListener("change", (event) => saveAlert("events", event.target.checked));
  byId("autoRulesToggle").addEventListener("change", (event) => saveAlert("autoRules", event.target.checked));
  byId("kwToggle").addEventListener("change", (event) => {
    saveAlert("on", event.target.checked);
    syncKwState();
  });
  // saved while typing: closing the popup fires no change event
  byId("kwWords").addEventListener("input", (event) => saveAlert("keywords", event.target.value));
  byId("kwUsers").addEventListener("input", (event) => saveAlert("users", event.target.value));
  ["kwWords", "kwUsers"].forEach((id) =>
    byId(id).addEventListener("change", (event) => {
      event.target.value = cleanList(event.target.value);
      saveAlert(id === "kwWords" ? "keywords" : "users", event.target.value);
    })
  );
  byId("kwColor").addEventListener("input", (event) => {
    const color = event.target.value.toLowerCase();
    showKwColor(color);
    clearTimeout(kwColorTimer);
    kwColorTimer = setTimeout(() => saveAlert("color", color), 80); // chat repaints while dragging
  });
  byId("kwColorOn").addEventListener("change", (event) => {
    saveAlert("colorOn", event.target.checked);
    syncKwState();
  });
  byId("kwSound").addEventListener("change", (event) => {
    saveAlert("sound", event.target.checked);
    syncKwState();
  });
  byId("kwTone").addEventListener("change", (event) => {
    saveAlert("tone", event.target.value);
    KickModSounds.play(event.target.value, Number(byId("kwVolume").value) / 100);
  });
  byId("kwTest").addEventListener("click", () => KickModSounds.play(byId("kwTone").value, Number(byId("kwVolume").value) / 100));
  byId("kwVolume").addEventListener("input", (event) => {
    const volume = Number(event.target.value);
    showKwVolume(volume);
    saveAlert("volume", volume);
  });
}
