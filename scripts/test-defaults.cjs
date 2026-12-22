// Run with Node and Playwright's Chromium. The optional argument is an extracted store ZIP.
const { chromium } = require("playwright");
const path = require("node:path");
const assert = require("node:assert/strict");
const dir = path.resolve(process.argv[2] || path.join(__dirname, ".."));
const chat = `<!doctype html><style>
  .flex { display:flex; align-items:center; height:44px }
  .ml-auto { margin-left:auto }
  #channel-chatroom { width:340px }
  #toolbar { width:304px; height:32px; gap:4px }
  #toolbar button { width:32px; height:32px }
  #toolbar h2 { margin:0; font:700 16px/24px sans-serif }
</style><main id="channel-chatroom">
  <div id="chat-settings-panel">
    <div class="relative flex h-13 shrink-0 items-center gap-1.5">
      <h2>Chat settings</h2><button data-icon-only aria-label="Close">×</button>
    </div>
  </div>
  <div class="absolute inset-0 z-dropdown"><section>
    <div class="flex shrink-0 items-center justify-between">
      <h2>Chatters <span>0</span></h2><button data-icon-only aria-label="Close">×</button>
    </div>
  </section></div>
  <div class="@container/island relative" data-island="true">
    <div id="toolbar" class="col-span-full flex items-center gap-1" data-header="true">
      <div><button data-icon-only aria-label="Collapse chat">−</button></div>
      <h2>Chat</h2>
      <button class="ml-auto" data-icon-only aria-label="Show active chatters">☷</button>
    </div>
    <button aria-label="Expand leaderboard">Leaderboard</button>
  </div>
  <div class="flex-1"><div id="chatroom-messages" style="height:300px"></div></div>
  <div id="chat-input-wrapper"></div>
</main>`;

async function checkHeader(page, quick, search) {
  const group = "[data-kickmod-actions]";
  const controls = [search && "[data-kickmod-search]", quick && "[data-kickmod-quick]"].filter(Boolean);
  if (!controls.length) {
    assert.equal(await page.locator(group).count(), 0);
    return;
  }
  const order = controls.join(" + ") + ":last-child";
  assert.equal(await page.locator(group).count(), 1);
  assert.equal(await page.locator(`#toolbar > h2 + ${group} + button[aria-label="Show active chatters"]`).count(), 1);
  assert.equal(await page.locator(`${group} > :first-child${order}`).count(), 1);
}

async function audit(options) {
  return options.evaluate(async () => {
    await reloadSettings();
    const values = await chrome.storage.local.get(null);
    const backup = await buildBackup(Object.keys(BACKUP));
    const exported = Object.assign({}, ...Object.values(backup.settings));
    const ids = {
      catchUpLive: "catchUpToggle", vodDownload: "vodToggle", chatHighlights: "kwToggle", nameColor: "colorToggle",
      rewardsTimer: "rewardsToggle", dropsTracker: "dropsToggle", eventsTracker: "eventsToggle"
    };
    const seen = new Set();
    const flags = {};
    function check(key, control, expected, stored) {
      if (!control || control.checked !== expected || stored !== expected) throw Error("Inconsistent " + key);
      seen.add(control);
      flags[key] = expected;
    }
    for (const f of KickModFeatures.all()) {
      const field = f.key.slice("kickmod:".length);
      const key = f.path ? field + "." + f.path : field;
      const control = f.path ? document.querySelector("[data-" + (f.group === "roles" ? "role" : "hide") + '="' + f.path + '"]')
        : document.getElementById(ids[f.id] || f.id + "Toggle");
      const stored = f.path ? exported[f.key][f.path] : exported[f.key];
      check(key, control, KickModFeatures.read(f, values), stored);
    }
    for (const [key, id, fallback] of [["sevenTvInput", "sevenTvInputToggle", true],
      ["hlColorOn", "kwColorOn", true], ["hlSound", "kwSound", false]]) {
      check(key, document.getElementById(id), values["kickmod:" + key] ?? fallback, exported["kickmod:" + key]);
    }
    const boxes = document.querySelectorAll('input[type="checkbox"]:not([data-backup]):not(.hide-all)');
    if ([...boxes].some((el) => !seen.has(el)) || boxes.length !== seen.size) throw Error("Toggle missing from audit");
    const quick = KickModFeatures.all().find((f) => f.id === "quickButtons");
    const flipped = KickModFeatures.flip(quick, values);
    if (flipped.write[quick.key] === flags.quickButtons) throw Error("Hotkey did not invert Quick Buttons");
    if (document.getElementById("quickSetting").classList.contains("is-off") === flags.quickButtons) throw Error("Wrong preset state");
    return { flags, style: selectedStyle(), minutes: exported["kickmod:quickTimeout"],
      reasons: [exported["kickmod:timeoutReason"], exported["kickmod:banReason"]], hotkeys: exported["kickmod:hotkeys"] };
  });
}

// Compare the raw storage write, the settings UI, and the exported backup.
// Checking fallback values alone would miss omitted false flags.
async function assertPreset(settings, role, badges = []) {
  const mod = role === "moderator";
  const expected = [
    "headerButton", "followSort", "sevenTv", "wheelVolume", "audioCompressor", "playerControls", "altPause",
    "highlight.staff", "highlight.broadcaster", "highlight.moderator", "highlight.vip", "highlight.og",
    "highlight.founder", "highlight.verified",
    ...(mod ? ["hideNewMessages", "hide.deleteIcon", "quickButtons"] : ["modVisibility", "sevenTvInput"]),
    ...badges
  ];
  const state = await audit(settings);
  const data = await settings.evaluate(() => chrome.storage.local.get(null));
  assert.equal(Object.keys(state.flags).length, 65);
  assert.deepEqual(Object.keys(state.flags).filter(key => state.flags[key]).sort(), expected.sort(), role);
  for (const [field, value] of Object.entries(state.flags)) {
    const [key, path] = field.split(".");
    const raw = data["kickmod:" + key];
    assert.equal(path ? raw?.[path] : raw, value, role + " missing or wrong " + field);
  }
  assert.equal(data["kickmod:followSortMode"], "desc");
  assert.equal(data["kickmod:modStyle"], "standard");
  assert.equal(data["kickmod:quickTimeout"], mod ? 10 : null);
  return state;
}

async function run() {
  const ctx = await chromium.launchPersistentContext("", {
    channel: "chromium", headless: true,
    args: ["--disable-extensions-except=" + dir, "--load-extension=" + dir,
      "--host-resolver-rules=MAP * ~NOTFOUND", "--disable-background-networking"]
  });
  try {
    ctx.setDefaultTimeout(6000);
    const errors = [];
    ctx.on("page", (p) => p.on("pageerror", (e) => errors.push(e.name)));
    const worker = ctx.serviceWorkers()[0] || await ctx.waitForEvent("serviceworker");
    const origin = "chrome-extension://" + new URL(worker.url()).hostname;
    await worker.evaluate(() => {
      const local = self.fetch.bind(self);
      self.fetch = (url, opts) => String(url).startsWith("chrome-extension:") ? local(url, opts) : Promise.resolve(Response.json({ users: [] }));
    });
    await ctx.route(/^https?:/, (route) => route.request().isNavigationRequest()
      ? route.fulfill({ contentType: "text/html", body: chat }) : route.fulfill({ json: {} }));
    const settings = await ctx.newPage();
    await settings.goto(origin + "/pages/options.html#mod-macros");
    await settings.waitForFunction(async () => (await chrome.storage.local.get("kickmod:welcome"))["kickmod:welcome"] === "pending");
    const installed = await assertPreset(settings, "viewer");
    const popup = await ctx.newPage();
    await popup.goto(origin + "/popup/popup.html");
    assert.equal(await popup.isChecked("#masterToggle"), true);
    await popup.close();
    const page = await ctx.newPage();
    // The test chat has no React app. Signal that its static header is ready for toolbar items.
    await page.addInitScript(() => document.addEventListener("kickmod:hydration-ask", (event) => event.preventDefault(), true));
    const url = "https://kick.com/moderator/fixture";
    const icon = page.locator("[data-kickmod-quick]");
    const menu = page.locator("[data-kickmod-quick-menu]");
    const welcome = page.locator("[data-kickmod-welcome]");
    const checkIcon = async (on, search = true) => {
      await page.waitForSelector("[data-kickmod-search]", { state: search ? "attached" : "detached" });
      await icon.waitFor({ state: on ? "attached" : "detached" });
      if (!on) await menu.waitFor({ state: "detached" });
      await checkHeader(page, on, search);
      assert.equal(await page.locator("[data-kickmod-bulk],.km-mod-grip").count(), 0);
    };
    const open = async () => {
      await page.bringToFront();
      await page.goto(url);
      await welcome.waitFor({ state: "attached" });
    };
    const clickWelcome = async (selector) => {
      const pos = await worker.evaluate(async (selector) => {
        const [tab] = await chrome.tabs.query({ url: "https://kick.com/moderator/fixture" });
        const [frame] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, args: [selector], func: (selector) => {
          const root = chrome.dom.openOrClosedShadowRoot(document.querySelector("[data-kickmod-welcome]"));
          if (selector === "dialog") {
            root.querySelector("dialog").close();
            return null;
          }
          const box = root.querySelector(selector).closest("label,button").getBoundingClientRect();
          return [box.x + box.width / 2, box.y + box.height / 2];
        } });
        return frame.result;
      }, selector);
      if (pos) await page.mouse.click(...pos);
    };
    const choose = async (role, badges) => {
      await clickWelcome('input[value="' + role + '"]');
      await settings.waitForFunction(async (mod) => {
        const data = await chrome.storage.local.get("kickmod:sevenTvInput");
        return data["kickmod:sevenTvInput"] === !mod;
      }, role === "moderator");
      return assertPreset(settings, role, badges);
    };
    const close = async (button) => {
      if (button) await clickWelcome(button);
      else await page.keyboard.press("Escape");
      await welcome.waitFor({ state: "detached" });
    };
    await open();
    await checkIcon(false, false);
    await page.waitForSelector("html[data-km-modlog][data-km-keep-banned]:not([data-km-auto-rules])", { state: "attached" });
    await settings.evaluate(() => chrome.storage.local.set({
      "kickmod:sevenTvInput": false, "kickmod:modStyle": "slider", "kickmod:quickTimeout": 45,
      "kickmod:hide": { pinIcon: true, follow: true, deleteIcon: true }, "kickmod:followSortMode": "asc",
      "kickmod:hlSound": true, "kickmod:chatSearch": true, "kickmod:quickButtons": true
    }));
    const viewer = await choose("viewer");
    assert.deepEqual(viewer, installed);
    await checkIcon(false, false);
    const moderator = await choose("moderator");
    await checkIcon(true, false);
    await page.waitForSelector('html[data-km-quick-timeout="10"]', { state: "attached" });
    const back = await choose("viewer");
    assert.deepEqual(back, viewer);
    await close();
    await assertPreset(settings, "viewer");
    await checkIcon(false, false);
    console.log("PASS fresh install, Viewer (16/65), Moderator (17/65), stale settings and switching back");
    await settings.evaluate(() => chrome.storage.local.clear());
    await page.reload();
    const empty = await audit(settings);
    // Missing keys on older installs still have their historical fallbacks.
    await checkIcon(empty.flags.quickButtons);
    assert.equal(Object.keys(empty.flags).length, 65);
    for (const key of ["sevenTv", "altPause", "playerControls", "autoRules", "modVisibility", "badgeShowOwn"]) {
      assert.equal(empty.flags[key], true, key);
    }
    assert.equal(empty.flags.quickButtons, false);
    assert.equal(viewer.flags.quickButtons, false);
    assert.equal(moderator.flags.quickButtons, true);
    for (const s of [empty, viewer, moderator]) {
      for (const key of ["bulkMod", "typingIndicator", "cmdResponder"]) assert.equal(s.flags[key], false);
      assert.equal(s.style, "standard");
      assert.deepEqual(s.reasons, ["", ""]);
      assert.deepEqual(s.hotkeys, {});
    }
    assert.equal(empty.minutes, null);
    assert.equal(viewer.minutes, null);
    assert.equal(moderator.minutes, 10);
    await settings.bringToFront();
    await settings.locator("#quickButtonsToggle").click();
    await checkIcon(true);
    await page.bringToFront();
    await icon.hover();
    await menu.waitFor({ state: "attached" });
    await page.reload();
    await checkIcon(true);
    await settings.evaluate(() => chrome.storage.local.remove("kickmod:quickButtons"));
    await checkIcon(false);
    assert.equal(await settings.isChecked("#quickButtonsToggle"), false);
    await settings.evaluate(() => chrome.storage.local.set({ "kickmod:hotkeys": { quickButtons: "Alt+Q" } }));
    await page.reload();
    await checkIcon(false);
    await page.keyboard.press("Alt+q");
    await checkIcon(true);
    await page.keyboard.press("Alt+q");
    await checkIcon(false);
    await settings.evaluate(() => resetSettings());
    assert.deepEqual(await audit(settings), empty);
    const reopen = async () => {
      await page.bringToFront();
      await settings.evaluate(() => chrome.storage.local.set({
        "kickmod:welcome": "pending", "kickmod:quickButtons": true, "kickmod:sevenTvInput": false,
        "kickmod:hide": { pinIcon: true, deleteIcon: true }, "kickmod:autoRules": true,
        "kickmod:quickTimeout": 30, "kickmod:badgeShowOwn": true, "kickmod:badgeShowOthers": true
      }));
      await welcome.waitFor({ state: "attached" });
    };
    for (const button of [".close", "#welcomeDone", null, "dialog"]) {
      await reopen();
      await close(button);
      assert.deepEqual(await assertPreset(settings, "viewer"), viewer);
      await checkIcon(false, false);
    }
    await reopen();
    await clickWelcome('[name="badgeShowOwn"]');
    await close(".close");
    await assertPreset(settings, "viewer", ["badgeShowOwn"]);
    await reopen();
    await clickWelcome('[name="badgeShowOthers"]');
    await choose("viewer", ["badgeShowOthers"]);
    await choose("moderator", ["badgeShowOthers"]);
    await clickWelcome('[name="badgeShowOwn"]');
    await close("#welcomeDone");
    await assertPreset(settings, "moderator", ["badgeShowOwn", "badgeShowOthers"]);
    await checkIcon(true, false);
    console.log("PASS X, Done, Escape, native close, badge opt-ins and closing with Moderator selected");

    // A manual opt-in after setup survives both an update and a tab reload.
    await settings.evaluate(() => chrome.storage.local.set({ "kickmod:chatSearch": true, "kickmod:volumeBoost": true }));
    const custom = await audit(settings);
    await worker.evaluate(() => keepOldDefaults("update"));
    await page.reload();
    await checkIcon(true);
    assert.deepEqual(await audit(settings), custom);
    assert.equal(await welcome.count(), 0);
    assert.equal(custom.flags.chatSearch && custom.flags.volumeBoost, true);
    console.log("PASS update preserves manual choices and does not reopen setup");

    // Kick can reuse the same row and heading node while switching panels.
    const toolbar = page.locator("#toolbar");
    const actions = page.locator("[data-kickmod-actions], [data-kickmod-search], [data-kickmod-quick]");
    const searchPanel = page.locator("[data-kickmod-search-panel]");
    await page.locator("[data-kickmod-search]").click();
    await searchPanel.waitFor({ state: "attached" });
    await toolbar.locator("h2").evaluate((h) => { h.firstChild.data = "Chatters 0"; });
    await page.evaluate(() => new Promise(requestAnimationFrame));
    assert.equal(await actions.count(), 0);
    await searchPanel.waitFor({ state: "detached" });
    await toolbar.locator("h2").evaluate((h) => { h.textContent = "Chat"; });
    await checkIcon(true);
    await toolbar.locator(".ml-auto").evaluate((button) => { button.setAttribute("aria-label", "Close"); });
    await page.evaluate(() => new Promise(requestAnimationFrame));
    assert.equal(await actions.count(), 0);
    await toolbar.locator(".ml-auto").evaluate((button) => { button.setAttribute("aria-label", "Show active chatters"); });
    await checkIcon(true);

    // A matching title and toggle outside the island must not become a fallback.
    await toolbar.evaluate((row) => row.parentElement.replaceWith(row));
    await actions.first().waitFor({ state: "detached" });
    await toolbar.evaluate((row) => {
      const island = document.createElement("div");
      island.className = "@container/island";
      row.replaceWith(island);
      island.append(row);
    });
    await checkIcon(true);
    // Both secondary panels can also appear inside the island before the toolbar.
    await toolbar.evaluate((row) => {
      row.before(document.querySelector("#chat-settings-panel"), document.querySelector(".z-dropdown"));
      row.replaceChildren();
    });
    await actions.first().waitFor({ state: "detached" });
    const hasHeader = await worker.evaluate(async (url) => {
      const [tab] = await chrome.tabs.query({ url });
      const [frame] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: () =>
        Boolean(KickModChatTools.headerAbove(document.querySelector("#chatroom-messages")) || KickModChatTools.findHeader())
      });
      return frame.result;
    }, url);
    assert.equal(hasHeader, false);
    assert.equal(await actions.count(), 0);

    // An ordinary viewer gets no action button even with the manual setting enabled.
    await page.goto("https://kick.com/fixture");
    await checkIcon(false);
    assert.deepEqual(errors, []);
    console.log("PASS installed + empty storage, popup, options, backups, roles, island toolbar, secondary panels, manual changes, hotkeys, reset, dismissal");
  } finally {
    await ctx.close();
  }
}
run().catch((e) => { console.error(e); process.exitCode = 1; });
