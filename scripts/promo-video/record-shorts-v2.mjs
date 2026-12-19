/*
 * Step 1 of the zooming Short (v2): the scenes of record-shorts.mjs at 2.7x device scale, so a 1.35x
 * camera zoom still shows real pixels, plus where each thing to zoom onto sits. Into clips/shorts-hd/.
 *
 *   node scripts/promo-video/record-shorts-v2.mjs      then      node scripts/promo-video/compose-shorts-v2.mjs
 */
import { chromium } from "playwright";
import fs from "node:fs/promises";
import { readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { EMOTES, CHAT, SPAM, ROLE_TEXT, setLines, messageId, history } from "./stage-data.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SOURCE = path.resolve(HERE, "..", "..");
const CLIPS = path.join(HERE, "clips", "shorts-hd");
const DSF = 2.7;
const CHANNEL = "kick";
const CARD_WIDTH = 455; // x2 = the card on the Short
const CARD_HEIGHT = 590;
const only = process.argv.slice(2);
const SAY = ["this clutch catJAM catJAM", "no way KEKW", "chat is flying W", "that was close monkaS"];
const SAY_LOVE = "love this stream Clap";
const MOD_CHAT = [...CHAT];
MOD_CHAT.splice(11, 0, SPAM);

const ROOT = await fs.mkdtemp(path.join(os.tmpdir(), "kickmod-ext-"));
const profile = await fs.mkdtemp(path.join(os.tmpdir(), "kickmod-video-"));
const frames = await fs.mkdtemp(path.join(os.tmpdir(), "kickmod-frames-"));
await fs.mkdir(CLIPS, { recursive: true });
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let context;

// ------------------------------------------------------------ the drawn pointer and human-like input

let pointer = { x: 200, y: 300 };

async function addPointer(page) {
  await page.evaluate(({ x, y }) => {
    const arrow = document.createElement("div");
    arrow.id = "demo-pointer";
    arrow.innerHTML =
      '<svg width="22" height="22" viewBox="0 0 22 22"><path d="M3 2l14 9.2-6.2 1.1 3.6 6.7-2.9 1.5-3.5-6.8L3 18.2z" fill="#fff" stroke="#000" stroke-width="1.3" stroke-linejoin="round"/></svg>';
    arrow.style.cssText = "position:fixed;left:0;top:0;z-index:2147483647;pointer-events:none;filter:drop-shadow(0 2px 3px rgba(0,0,0,.5))";
    const place = (px, py) => (arrow.style.transform = `translate(${px - 3}px, ${py - 2}px)`);
    place(x, y);
    document.documentElement.appendChild(arrow);
    addEventListener("mousemove", (event) => place(event.clientX, event.clientY), true);
    addEventListener(
      "mousedown",
      (event) => {
        const ring = document.createElement("div");
        ring.style.cssText = `position:fixed;left:${event.clientX - 16}px;top:${event.clientY - 16}px;width:32px;height:32px;border-radius:50%;border:2px solid #53fc18;z-index:2147483646;pointer-events:none`;
        document.documentElement.appendChild(ring);
        ring.animate([{ transform: "scale(.3)", opacity: 1 }, { transform: "scale(1.25)", opacity: 0 }], { duration: 420, easing: "ease-out" }).onfinish = () => ring.remove();
      },
      true
    );
  }, pointer);
  await page.mouse.move(pointer.x, pointer.y);
}

/** A curved, eased mouse movement. */
async function glide(page, to, ms = 800) {
  const from = pointer;
  const bend = { x: (from.x + to.x) / 2 + (to.y - from.y) * 0.14, y: (from.y + to.y) / 2 - (to.x - from.x) * 0.14 };
  const start = Date.now();
  for (let t = 0; t < 1; ) {
    t = Math.min(1, (Date.now() - start) / ms);
    const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    await page.mouse.move(
      (1 - e) * (1 - e) * from.x + 2 * (1 - e) * e * bend.x + e * e * to.x,
      (1 - e) * (1 - e) * from.y + 2 * (1 - e) * e * bend.y + e * e * to.y
    );
    await sleep(12);
  }
  pointer = to;
}

async function glideTo(page, locator, ms) {
  const box = await locator.boundingBox();
  await glide(page, { x: box.x + box.width / 2, y: box.y + box.height / 2 }, ms);
}

async function click(page) {
  await sleep(120);
  await page.mouse.down();
  await sleep(90);
  await page.mouse.up();
}

const type = async (page, text) => {
  for (const char of text) {
    await page.keyboard.type(char);
    await sleep(90 + Math.random() * 90);
  }
};

// ------------------------------------------------------------ focus points for the camera

const focus = {};
/** The centre of one or more things, as shares of the recorded crop (x, y in CSS px, size w x h). */
async function mark(name, crop, ...locators) {
  const boxes = [];
  for (const locator of locators) boxes.push(await locator.boundingBox({ timeout: 5000 }));
  const left = Math.min(...boxes.map((b) => b.x));
  const right = Math.max(...boxes.map((b) => b.x + b.width));
  const top = Math.min(...boxes.map((b) => b.y));
  const bottom = Math.max(...boxes.map((b) => b.y + b.height));
  focus[name] = { x: ((left + right) / 2 - crop.x) / crop.w, y: ((top + bottom) / 2 - crop.y) / crop.h };
}
const cssCrop = ([w, h, x, y]) => ({ x: x / DSF, y: y / DSF, w: w / DSF, h: h / DSF });

// ------------------------------------------------------------ recording

/** Run a scene while the screen is cast, and encode its frames at a steady 60 fps. */
async function record(page, name, crop, SECONDS, scene) {
  const cdp = await context.newCDPSession(page);
  const shots = [];
  cdp.on("Page.screencastFrame", (frame) => {
    const file = path.join(frames, `${name}-${shots.length}.jpg`);
    writeFileSync(file, Buffer.from(frame.data, "base64"));
    shots.push({ at: Date.now(), file });
    cdp.send("Page.screencastFrameAck", { sessionId: frame.sessionId }).catch(() => {});
  });
  await cdp.send("Page.startScreencast", { format: "jpeg", quality: 94, maxWidth: 4000, maxHeight: 4000, everyNthFrame: 1 });
  await sleep(300);
  const start = Date.now();
  const at = (seconds) => sleep(Math.max(0, start + seconds * 1000 - Date.now()));
  await scene(at);
  const used = (Date.now() - start) / 1000;
  await at(SECONDS + 0.2);
  await cdp.send("Page.stopScreencast");
  await cdp.detach();

  // the last frame before the start is what the screen showed at second 0
  let first = 0;
  while (first + 1 < shots.length && shots[first + 1].at <= start) first++;
  const list = [];
  for (let i = first; i < shots.length; i++) {
    const from = Math.max(start, shots[i].at);
    const to = i + 1 < shots.length ? shots[i + 1].at : start + (SECONDS + 0.2) * 1000;
    if (to > from) list.push(`file '${shots[i].file.replace(/\\/g, "/")}'`, `duration ${((to - from) / 1000).toFixed(4)}`);
  }
  list.push(list[list.length - 2]);
  const listFile = path.join(frames, `${name}.txt`);
  writeFileSync(listFile, list.join("\n"));
  // rounded down: one pixel too many would fall outside the frame
  const [w, h, x, y] = crop.map((value) => Math.floor(value / 2) * 2);
  const out = path.join(CLIPS, `${name}.mp4`);
  execFileSync("ffmpeg", ["-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", listFile, "-vf", `crop=${w}:${h}:${x}:${y},fps=60,format=yuv420p`, "-t", String(SECONDS), "-c:v", "libx264", "-preset", "slow", "-crf", "12", out]);
  console.log(`${name}: ${w}x${h}, ${shots.length - first} screen frames, actions took ${used.toFixed(1)}s of ${SECONDS}s`);
}

/** The window's inner size in CSS px (the screencast then has twice as many pixels). */
async function resize(page, width, height) {
  const cdp = await context.newCDPSession(page);
  const { windowId } = await cdp.send("Browser.getWindowForTarget");
  for (let i = 0; i < 3; i++) {
    const { bounds } = await cdp.send("Browser.getWindowBounds", { windowId });
    const inner = await page.evaluate(() => ({ w: innerWidth, h: innerHeight }));
    await cdp.send("Browser.setWindowBounds", { windowId, bounds: { width: bounds.width + width - inner.w, height: bounds.height + height - inner.h } });
    await sleep(250);
  }
  await cdp.detach();
  return page.evaluate(() => ({ w: innerWidth, h: innerHeight, dpr: devicePixelRatio }));
}

try {
  for (const item of ["manifest.json", "_locales", "assets", "background", "content", "icons", "lib", "pages", "popup"]) {
    await fs.cp(path.join(SOURCE, item), path.join(ROOT, item), { recursive: true });
  }
  context = await chromium.launchPersistentContext(profile, {
    channel: "chromium", // the full browser's headless mode, which loads extensions
    headless: true,
    viewport: null,
    locale: "en-US",
    args: [`--disable-extensions-except=${ROOT}`, `--load-extension=${ROOT}`, "--lang=en-US", "--mute-audio", "--no-first-run", `--force-device-scale-factor=${DSF}`, "--window-size=1400,800", "--screen-info={3900x2600}", "--hide-scrollbars"]
  });
  const worker = context.serviceWorkers()[0] || (await context.waitForEvent("serviceworker", { timeout: 20000 }));
  console.log("KickMod loaded");

  await worker.evaluate(
    async ({ emotes, users, lang }) => {
      const recent = ["catJAM", "KEKW", "PogU", "Clap", "EZ", "peepoHappy"];
      const channelSet = Object.entries(emotes).map(([n, [i, w, a]]) => ({ n, i, w, h: 32, ...(a ? { a: 1 } : {}) }));
      const realSets = KickMod7tv.sets;
      KickMod7tv.sets = async (slug) => {
        const real = await realSets(slug);
        return { global: real.global, channel: channelSet, failed: { global: real.failed.global, channel: false } };
      };
      // eslint-disable-next-line no-global-assign
      badgeSync = async () => ({ users });
      await chrome.storage.local.set({
        "kickmod:lang": lang,
        "kickmod:sevenTv": true,
        "kickmod:badgeShowOthers": true,
        "kickmod:badgeShowOwn": false,
        "kickmod:modLog": true,
        "kickmod:typingIndicator": true,
        "kickmod:altPause": true,
        "kickmod:hide": { connecting: true },
        "kickmod:7tvRecent": channelSet.filter((emote) => recent.includes(emote.n))
      });
    },
    {
      lang: "en",
      emotes: EMOTES,
      users: CHAT.filter((line) => line.tier !== undefined || line.style).map((line) => ({ username: line.name, badge: line.tier !== undefined, tier: line.tier ?? 0, color: line.style || null }))
    }
  );

  // ---------------------------------------------------------- Kick's chat, with this script as its server
  await context.route("https://api.kickmod.dev/**", (route) => route.abort());
  let socket = null;
  const rooms = new Set();
  await context.routeWebSocket(/realtime\..*kick\.com|pusher\.com/, (ws) => {
    ws.onMessage((data) => {
      String(data).split("\n").filter(Boolean).forEach((line) => {
        const request = JSON.parse(line);
        if (request.connect) {
          socket = ws;
          ws.send(JSON.stringify({ id: request.id, connect: { client: "demo", version: "5.0.0", ping: 25, pong: true } }));
        } else if (request.subscribe) {
          if (/^chatrooms?[._]\d+/.test(request.subscribe.channel)) rooms.add(request.subscribe.channel);
          ws.send(JSON.stringify({ id: request.id, subscribe: {} }));
        }
      });
    });
  });
  const send = (event, data) =>
    rooms.forEach((channel) => socket.send(JSON.stringify({ push: { channel, pub: { data: { event: `App\\Events\\${event}`, data: JSON.stringify(data) } } } })));
  let chatId = 0;
  let sent = 0;
  const say = (name, content) => {
    const line = CHAT.find((other) => other.name === name);
    const index = CHAT.indexOf(line);
    sent += 1;
    send("ChatMessageEvent", {
      id: messageId(200 + sent),
      chatroom_id: chatId,
      content,
      type: "message",
      created_at: new Date().toISOString(),
      metadata: { message_ref: String(Date.now()) },
      sender: { id: 1000 + index, username: name, slug: name.toLowerCase().replace(/_/g, "-"), identity: { color: line.color, badges: (line.roles || []).map((kind) => ({ type: kind, text: ROLE_TEXT[kind], ...(kind === "subscriber" ? { count: 3 } : {}) })) } }
    });
  };
  await context.route(/web\.kick\.com\/api\/v1\/chat\/(\d+)\/history/, (route) => {
    chatId = Number(/chat\/(\d+)\/history/.exec(route.request().url())[1]);
    route.fulfill({ json: history(chatId), headers: { "access-control-allow-origin": "https://kick.com", "access-control-allow-credentials": "true" } });
  });
  await context.route(/web\.kick\.com\/api\/v1\/channels\/\d+\/chat\/settings/, async (route) => {
    const response = await route.fetch();
    const body = await response.json().catch(() => null);
    if (body?.data?.followers_only_mode) body.data.followers_only_mode.enabled = false;
    await route.fulfill(body ? { response, json: body } : { response });
  });

  const page = context.pages()[0] || (await context.newPage());

  const column = () =>
    page.evaluate(() => {
      const list = document.querySelector("#chatroom-messages");
      const input = document.querySelector("#chat-input-wrapper");
      let box = list;
      while (box.parentElement && !box.contains(input)) box = box.parentElement;
      const width = box.getBoundingClientRect().width;
      while (box.parentElement && box.parentElement.getBoundingClientRect().width <= width + 2) box = box.parentElement;
      box.setAttribute("data-demo-column", "");
      const rect = box.getBoundingClientRect();
      return { x: rect.x, y: rect.y, width: rect.width, height: innerHeight - rect.y };
    });

  async function openChat(lines) {
    setLines(lines);
    rooms.clear();
    await page.goto(`https://kick.com/${CHANNEL}`, { waitUntil: "domcontentloaded" });
    await resize(page, 1400, 700);
    await page.waitForSelector(`#chatroom-messages [data-index="${lines.length - 1}"]`, { timeout: 60000 });
    await page.waitForSelector("#chatroom-messages .km-emote", { timeout: 60000 });
    await page.waitForSelector("#chatroom-messages .kickmod-user-badge", { timeout: 60000 });
    await page.locator("#onetrust-reject-all-handler").click({ timeout: 3000 }).catch(() => {});
    for (const label of [/reject/i, /decline/i, /necessary/i]) {
      await page.getByRole("button", { name: label }).first().click({ timeout: 800 }).catch(() => {});
    }
    await column();
    await page.evaluate((width) => {
      const box = document.querySelector("[data-demo-column]");
      const before = box.getBoundingClientRect().width;
      const same = [box, ...box.querySelectorAll("div")].filter((el) => Math.abs(el.getBoundingClientRect().width - before) < 2);
      for (let up = box.parentElement; up && Math.abs(up.getBoundingClientRect().width - before) < 2; up = up.parentElement) same.push(up);
      same.filter((el) => !el.closest("#chatroom-messages, #chat-input-wrapper")).forEach((el) => ["width", "min-width", "max-width"].forEach((prop) => el.style.setProperty(prop, `${width}px`, "important")));
      document.documentElement.style.setProperty("--chatroom-width", `${width}px`);
      const style = document.createElement("style");
      style.textContent = '#chatroom-messages [data-index] [style*="padding-block"] { padding-block: 2px !important; } [data-radix-popper-content-wrapper] { display: none !important; }';
      document.head.appendChild(style);
      const notice = [...document.querySelectorAll("span, p, div")].find((el) => el.children.length === 0 && /connection to chat failed/i.test(el.textContent));
      notice?.parentElement.style.setProperty("display", "none", "important");
      // the same line in another language: an icon and a sentence over the input
      let el = document.querySelector("#chat-input-wrapper");
      for (let depth = 0; el && depth < 3; depth++, el = el.parentElement) {
        for (let sib = el.previousElementSibling; sib; sib = sib.previousElementSibling) {
          const height = sib.getBoundingClientRect().height;
          if (height > 0 && height < 48 && sib.textContent.trim() && sib.querySelector("svg") && !sib.querySelector("#chatroom-messages, button")) {
            sib.style.setProperty("display", "none", "important");
          }
        }
      }
    }, CARD_WIDTH);
    await sleep(2500);
    await page.waitForFunction(() => [...document.querySelectorAll("#chatroom-messages img")].every((img) => img.complete && img.naturalWidth > 0), null, { timeout: 30000 });
    if (!rooms.size) throw new Error("Kick never subscribed to the chat on the demo socket");
    const top = (await column()).y;
    await resize(page, 1400, Math.round(top) + CARD_HEIGHT);
    await sleep(1500);
    const box = await column();
    console.log("chat column", box.width, "x", box.height);
    pointer = { x: box.x + box.width * 0.55, y: box.y + box.height * 0.62 };
    await addPointer(page);
    return [box.width * DSF, box.height * DSF, box.x * DSF, box.y * DSF];
  }

  const wanted = (name) => !only.length || only.includes(name);

  if (wanted("emotes")) {
    const crop = await openChat(CHAT);
    const button = page.locator("#chat-input-wrapper .km-7tv-button");
    await button.click();
    await page.waitForSelector(".km-7tv-panel .km-7tv-cell img[src]", { timeout: 30000 });
    await sleep(3500);
    await button.click();
    await sleep(600);
    await record(page, "emotes", crop, 4.35, async (at) => {
      say("luna_plays", SAY[0]);
      await at(0.35);
      say("TurboNova", SAY[1]);
      await mark("button", cssCrop(crop), button);
      await glideTo(page, button, 550);
      await click(page);
      await at(1.35);
      await mark("search", cssCrop(crop), page.locator(".km-7tv-search"), button);
      await type(page, "KEKW");
      await at(2.35);
      const cell = page.locator('.km-7tv-panel .km-7tv-cell[data-name="kekw"]:visible').first();
      await mark("cell", cssCrop(crop), cell);
      await glideTo(page, cell, 450);
      await click(page);
    });
  }

  const person = (username, id) => ({ id, username, slug: username.replace(/_/g, "-") });
  const mod = person("mod_helper", 2);
  const ban = (id, name, n) => send("UserBannedEvent", { id, user: person(name, n), banned_by: mod, permanent: true });
  const timeout = (id, name, n) => send("UserBannedEvent", { id, user: person(name, n), banned_by: mod, permanent: false, duration: 10, expires_at: new Date(Date.now() + 600000).toISOString() });
  const rest = async () => {
    // the pointer rests under the chat: over a message it would open tooltips
    const box = await column();
    pointer = { x: box.x + box.width * 0.55, y: box.y + box.height - 28 };
    await page.mouse.move(pointer.x, pointer.y);
  };

  if (wanted("feed")) {
    const crop = await openChat(MOD_CHAT);
    await rest();
    await record(page, "feed", crop, 4.35, async (at) => {
      await at(0.5);
      send("MessageDeletedEvent", { id: "demo-delete", message: { id: messageId(MOD_CHAT.indexOf(SPAM)) }, aiModerated: false, violatedRules: [] });
      await at(1.3);
      ban("demo-ban", "spam_bot_404", 11);
      await at(2.2);
      timeout("demo-timeout", "caps_lock_kid", 12);
      await at(2.7);
      await mark("moderation", cssCrop(crop), page.locator("[data-km-deleted]").first(), page.getByText("caps_lock_kid").last());
      await at(3.3);
      say("VortexGG", SAY[2]);
    });
  }

  if (wanted("pause")) {
    const crop = await openChat(MOD_CHAT);
    await rest();
    ban("earlier-ban", "spam_bot_404", 11);
    await sleep(1500);
    await record(page, "pause", crop, 3.85, async (at) => {
      await at(0.3);
      say("VortexGG", SAY[2]);
      await at(0.8);
      await page.keyboard.down("Alt");
      await at(1.1);
      await mark("paused", cssCrop(crop), page.getByText("Chat paused").first());
      await at(1.2);
      say("zenith_pro", "W W W");
      await at(1.6);
      timeout("demo-timeout", "caps_lock_kid", 12);
      await at(2.0);
      say("solar_flare", SAY[3]);
      await at(2.4);
      ban("demo-ban-2", "link_dropper", 14);
      await at(2.8);
      say("neon_drifter", SAY_LOVE);
      await at(3.4);
      await page.keyboard.up("Alt");
    });
  }

  if (wanted("analytics")) {
    await context.route(/kick\.com\/api\/v[12]\/channels\//, (route) =>
      route.fulfill({ headers: { "access-control-allow-origin": "*" }, json: { id: 1, slug: "turbonova", chatroom: { id: 1 }, user: { username: "TurboNova" } } })
    );
    await context.route(/web\.kick\.com\//, (route) => route.abort());
    const stats = await context.newPage();
    await stats.goto(new URL("pages/kick-statistics.html?channel=turbonova", worker.url().replace(/background\/.*$/, "")).href);
    const STATS = { w: 492, h: Math.round((492 * CARD_HEIGHT) / CARD_WIDTH) };
    console.log("window", await resize(stats, STATS.w, STATS.h));
    await sleep(3000);
    await stats.evaluate(`(${readFileSync(path.join(HERE, "stage-session.js"), "utf8").replace(/^\/\/.*\n/, "")})({})`);
    await stats.addStyleTag({ content: "* { scrollbar-width: none !important; }" });
    // the fixed footer is left out of the framing: it would hide a quarter of the small screen
    await stats.addStyleTag({ content: ".bottom-bar { display: none !important; }" });
    await sleep(3500);
    pointer = { x: 360, y: 520 };
    await addPointer(stats);
    const scrollTo = (selector, ms) =>
      stats.evaluate(
        ({ selector, ms }) =>
          new Promise((resolve) => {
            const root = document.scrollingElement;
            const from = root.scrollTop;
            const to = Math.min(root.scrollHeight - innerHeight, from + document.querySelector(selector).getBoundingClientRect().top - 90);
            const start = performance.now();
            const step = (now) => {
              const t = Math.min(1, (now - start) / ms);
              root.scrollTop = from + (to - from) * (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
              t < 1 ? requestAnimationFrame(step) : resolve();
            };
            requestAnimationFrame(step);
          }),
        { selector, ms }
      );
    await record(stats, "analytics", [STATS.w * DSF, STATS.h * DSF, 0, 0], 4.3, async (at) => {
      await at(0.1);
      await scrollTo(".chart-panel", 500);
      const chart = await stats.locator("#activityChart").boundingBox();
      await glide(stats, { x: chart.x + chart.width * 0.74, y: chart.y + chart.height * 0.4 }, 500);
      await at(1.4);
      await scrollTo(".log-panel .table-wrap", 2600);
    });
    await stats.close();
  }

  if (wanted("popup")) {
    await worker.evaluate(() =>
      chrome.storage.local.set({ "kickmod:badgeShowOwn": true, "kickmod:nameColorOn": true, "kickmod:nameColor": "fx:aurora", "kickmod:activeSeconds": 9 * 24 * 3600, "kickmod:wheelVolume": true })
    );
    const popup = await context.newPage();
    await popup.goto(new URL("popup/popup.html", worker.url().replace(/background\/.*$/, "")).href);
    console.log("window", await resize(popup, 520, CARD_HEIGHT));
    // the 340px popup zoomed to the card's width: drawn by the browser at that size, so it stays sharp
    const zoom = CARD_WIDTH / 340;
    await popup.addStyleTag({ content: `* { scrollbar-width: none !important; } body::-webkit-scrollbar { display: none; } body { zoom: ${zoom}; max-height: ${CARD_HEIGHT / zoom}px !important; }` });
    await popup.waitForSelector("#tierRoadmap > *", { state: "attached" });
    await sleep(1500);
    const scroll = (target, ms) =>
      popup.evaluate(
        ({ target, ms, zoom }) =>
          new Promise((resolve) => {
            const root = [document.body, document.scrollingElement].find((el) => el.scrollHeight > el.clientHeight + 1);
            const from = root.scrollTop;
            const to = from + document.querySelector(target).getBoundingClientRect().top / zoom - 10;
            const start = performance.now();
            const step = (now) => {
              const t = ms ? Math.min(1, (now - start) / ms) : 1;
              root.scrollTop = from + (to - from) * (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
              t < 1 ? requestAnimationFrame(step) : resolve();
            };
            requestAnimationFrame(step);
          }),
        { target, ms, zoom }
      );
    await scroll(".card.appearance", 0);
    await sleep(500);
    const box = await popup.locator("body").boundingBox();
    pointer = { x: box.x + 330, y: 470 };
    await addPointer(popup);
    await record(popup, "popup", [CARD_WIDTH * DSF, CARD_HEIGHT * DSF, Math.max(0, box.x) * DSF, 0], 3.35, async (at) => {
      const view = { x: Math.max(0, box.x), y: 0, w: CARD_WIDTH, h: CARD_HEIGHT };
      await mark("badges", view, popup.locator("#tierRoadmap"));
      await at(0.65);
      await worker.evaluate(() => chrome.storage.local.set({ "kickmod:activeSeconds": 31 * 24 * 3600 }));
      await at(1.4);
      await scroll("#effectsTitle", 450);
      await mark("glow", view, popup.locator("#effectSwatches"), popup.locator(".chat-preview"));
      await glideTo(popup, popup.locator("#effectSwatches button").nth(1), 300);
      await click(popup);
      await at(2.45);
      await glideTo(popup, popup.locator("#effectSwatches button").nth(4), 300);
      await click(popup);
    });
    await popup.close();
  }
  const file = path.join(CLIPS, "focus.json");
  const before = JSON.parse(await fs.readFile(file, "utf8").catch(() => "{}"));
  await fs.writeFile(file, JSON.stringify({ ...before, ...focus }, null, 1));
  console.log(Object.entries(focus).map(([k, v]) => `${k} ${v.x.toFixed(2)},${v.y.toFixed(2)}`).join(" | "));
} finally {
  await context?.close();
  for (const dir of [profile, ROOT, frames]) await fs.rm(dir, { recursive: true, force: true }).catch(() => {});
}
