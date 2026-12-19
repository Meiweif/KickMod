/*
 * Step 1 of the store banners: real screenshots of KickMod (dev tool; scripts/ is not in the store ZIPs).
 *
 *   node scripts/promo-banners/capture.mjs      then      node scripts/promo-banners/render.mjs
 *   node scripts/promo-banners/capture.mjs [channel] --ru      the same shots in Russian, as *-ru.png
 *   node scripts/promo-banners/capture.mjs [channel] --set=ja  a set from locales.mjs, as *-ja.png
 *   needs: npm install --no-save playwright && npx playwright install chromium
 *
 * Real: Kick's chat page, its rows, the extension's emotes, badges, picker, statistics page and popup.
 * Staged inside this throwaway browser: every chat user and message, the badge/typing server answers,
 * the channel's 7TV set, the moderation events, and the statistics session's numbers and log.
 * The third shot is an ordinary viewer's chat. Nothing logs in to Kick.
 */
import { chromium } from "playwright";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { LOCALE_SETS, LOG_EN } from "./locales.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SOURCE = path.resolve(HERE, "..", ".."); // the extension folder
const args = process.argv.slice(2);
const RU = args.includes("--ru");
const SET_NAME = args.find((arg) => arg.startsWith("--set="))?.slice(6);
const SET = SET_NAME ? LOCALE_SETS[SET_NAME] : null;
if (SET_NAME && !SET) {
  throw new Error(`No set "${SET_NAME}" in locales.mjs`);
}
const LANG = SET ? SET.lang : RU ? "ru" : "en";
const LOCALE = SET ? SET.browser : RU ? "ru-RU" : "en-US";
const SUFFIX = SET ? SET_NAME : RU ? "ru" : "";
const CHANNEL = (args.find((arg) => !arg.startsWith("--")) || "kick").toLowerCase();
const shotFile = (name) => path.join(HERE, SUFFIX ? name.replace(/\.png$/, `-${SUFFIX}.png`) : name);
// the clock of the English statistics shot, so both languages show the same times
const STATS_NOW = new Date(2026, 11, 3, 20, 21, 2);
const CARD_WIDTH = 460; // the chat column, in CSS px (Kick's own is 340)
const UI_SCALE = 1.25;
const DENSITY = 2;
const TALL = { width: 1400, height: 1200 }; // first layout; the height is then fitted to the messages

// name, [7TV id, 1x width, animated]
const EMOTES = {
  KEKW: ["01F61B1440000991F7SWQNMVX7", 32],
  Pepega: ["01EZTD6KQ800012PTN006Q50PV", 32],
  catJAM: ["01F6MQ33FG000FFJ97ZB8MWV52", 32, 1],
  PogU: ["01F6M3N17G000B5V5G2M2RYJN7", 32],
  OMEGALUL: ["01M35KZ5SVTB12V1B95Y4FEA1Q", 32],
  GIGACHAD: ["01F6MZGCNG000255K4X1K7NTHR", 32, 1],
  aware: ["01FFWH9WV80000JT8GHDKHJNZC", 35, 1],
  FeelsStrongMan: ["01F604RDP8000B1Q26TYT3H5PQ", 32],
  Clap: ["01F6NE9AER000CKKT9BSDYGT0J", 32, 1],
  W: ["01GM9KFF4G000BYX6NYFV0K5MZ", 32, 1],
  peepoHappy: ["01F6RC8C1G0003SBEQ3QZTEE99", 43],
  monkaS: ["01F78CHJ2G0005TDSTZFBDGMK4", 32],
  EZ: ["01F9FS6EEG0006XXD6DX0K9Y04", 32],
  Sadge: ["01EZPG1FN80001SNAW00ADK2DY", 42],
  LULW: ["01F22WE74G000F9Q0G00A2DE8N", 28],
  POGGERS: ["01F6P0803G000898NRWSAKGYXT", 32]
};

// name, Kick colour, Kick role badges, KickMod badge tier (0 Scout .. 3 Godmode), KickMod name style
// the order is the chat order: the tiers sit on rows 2, 6, 10 and 14
const CHAT = [
  { name: "night_crawler", color: "#BC66FF", roles: ["subscriber"], text: "this round is insane PogU" },
  { name: "pixel_nomad", color: "#FFD899", roles: ["subscriber"], tier: 0, style: "#7df9c2", text: "already clipped that EZ" },
  { name: "luna_plays", color: "#FF9D00", roles: ["subscriber"], text: "catJAM catJAM this song" },
  { name: "Kira_99", color: "#FBCFD8", text: "first time here, hi chat peepoHappy" },
  { name: "dusk_walker", color: "#B9D6F6", text: "1v4?? no shot monkaS" },
  { name: "VortexGG", color: "#31D6C2", roles: ["vip"], tier: 1, style: "fx:tide", text: "he's got this, trust Clap" },
  { name: "skyline_77", color: "#72ACFF", text: "BEHIND YOU Pepega" },
  { name: "alex_stream", color: "#93EBE0", roles: ["verified"], text: "OMEGALUL he turned around", reply: "skyline_77" },
  { name: "frostbite_tv", color: "#1475E1", roles: ["subscriber"], style: "fx:glacier", text: "clip it clip it clip it" },
  { name: "ShadowByte", color: "#75FD46", roles: ["moderator"], tier: 2, style: "fx:aurora", text: "enjoy the clutch everyone Clap" },
  { name: "zenith_pro", color: "#FF7CFF", text: "W W W" },
  { name: "solar_flare", color: "#FFD76A", roles: ["subscriber"], text: "you said it was over KEKW" },
  { name: "neon_drifter", color: "#FF8FCF", style: "fx:orchid", text: "love this stream Clap" },
  { name: "TurboNova", color: "#FF9D00", roles: ["founder"], tier: 3, style: "fx:ember", text: "THAT FLICK GIGACHAD" },
  { name: "cyber_punk", color: "#C6E56B", roles: ["og"], style: "fx:ultraviolet", text: "GG @TurboNova W" }
];

// --ru: the same people and emotes, in Russian
const CHAT_RU = {
  night_crawler: "этот раунд просто безумие PogU",
  pixel_nomad: "уже клипнул этот момент EZ",
  luna_plays: "catJAM catJAM эта музыка",
  Kira_99: "первый раз тут, привет чат peepoHappy",
  dusk_walker: "1 в 4?? без шансов monkaS",
  VortexGG: "он затащит, верю Clap",
  skyline_77: "СЗАДИ ТЕБЯ Pepega",
  alex_stream: "OMEGALUL он развернулся",
  frostbite_tv: "клипай клипай клипай",
  ShadowByte: "всем приятного просмотра Clap",
  zenith_pro: "W W W",
  solar_flare: "а вы говорили всё кончено KEKW",
  neon_drifter: "обожаю этот стрим Clap",
  TurboNova: "ВОТ ЭТО ФЛИК GIGACHAD",
  cyber_punk: "ГГ @TurboNova W"
};
if (RU || SET) {
  CHAT.forEach((line) => (line.text = (SET ? SET.chat : CHAT_RU)[line.name]));
}

// the third shot: fewer messages (the notices and the pause pill need the room), one of them about to be deleted
const SPAM = { name: "promo_guy77", color: "#DEB2FF", text: SET ? SET.spam : RU ? "БЕСПЛАТНЫЕ СКИНЫ!!" : "FREE SKINS!! check my profile now" };
const MOD_CHAT = CHAT.filter((line) => !["night_crawler", "luna_plays", "Kira_99", "dusk_walker", "zenith_pro", "neon_drifter"].includes(line.name) && !(SET?.shortFeed && line.name === "frostbite_tv"));
MOD_CHAT.splice(6, 0, SPAM);
let lines = CHAT; // what the next page load gets
const messageId = (i) => `00000000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`;

const ROLE_TEXT = { subscriber: "Subscriber", moderator: "Moderator", vip: "VIP", og: "OG", verified: "Verified channel", founder: "Founder" };

/** Kick's chat history answer, for the channel Kick is asking about. */
function history(chatId) {
  const start = Date.now() - lines.length * 4000;
  const messages = lines.map((line, i) => {
    const metadata = { message_ref: String(start + i * 4000) };
    if (line.reply !== undefined) {
      const to = lines.findIndex((other) => other.name === line.reply);
      metadata.original_sender = { id: 1000 + to, username: lines[to].name };
      metadata.original_message = { id: messageId(to), content: lines[to].text };
    }
    return {
      id: messageId(i),
      chat_id: chatId,
      user_id: 1000 + i,
      content: line.text,
      type: line.reply === undefined ? "message" : "reply",
      metadata: JSON.stringify(metadata),
      sender: {
        id: 1000 + i,
        slug: line.name.toLowerCase().replace(/_/g, "-"),
        username: line.name,
        identity: {
          color: line.color,
          badges: (line.roles || []).map((type) => ({ type, text: ROLE_TEXT[type], ...(type === "subscriber" ? { count: 3 } : {}) })),
          badges_v2: []
        }
      },
      created_at: new Date(start + i * 4000).toISOString(),
      thread_parent_id: null
    };
  });
  // Kick sends the newest first
  return { data: { messages: messages.reverse(), cursor: "0", pinned_message: null }, message: "OK" };
}

const extensionUrl = (worker, file) => new URL(file, worker.url().replace(/background\/.*$/, "")).href;

const LOG_RU = {
  "FREE SKINS!! check my profile now": "БЕСПЛАТНЫЕ СКИНЫ!! заходи в профиль",
  "WHY IS NOBODY ANSWERING ME": "ПОЧЕМУ МНЕ НИКТО НЕ ОТВЕЧАЕТ",
  "cheap followers, link in bio": "дешёвые подписчики по ссылке в био",
  "this streamer is so bad lol": "стример вообще играть не умеет",
  "click here to claim your prize": "жми сюда и забирай приз",
  "he loses the next round btw": "кстати, следующий раунд он сольёт",
  "wrong chat, sorry": "ой, не тот чат",
  "W W W W W W W W W W W W": "W W W W W W W W W W W W",
  "go left, no, LEFT": "иди налево, да НАЛЕВО же",
  "I am giving away 100 subs, DM me": "раздаю 100 подписок, пиши в личку",
  "unfollowing right now": "всё, отписываюсь",
  "HELLOOOOO": "АУУУУУ",
  "100x coin launching tonight": "сегодня запуск монеты на 100 иксов",
  "my number is in my bio": "мой номер в профиле",
  "pasta pasta pasta": "паста паста паста",
  "get viewers cheap": "накрутка зрителей недорого",
  "did you all see what happened": "вы все видели, что случилось?",
  "ratio": "рейшио",
  "you should have bought armor": "надо было броню брать",
  "can i get mod": "дайте модерку"
};

/** The statistics page, with an invented 45 minute session put into its own tracker. */
async function analytics(context, worker) {
  const cors = { "access-control-allow-origin": "*" };
  await context.route(/kick\.com\/api\/v[12]\/channels\//, (route) =>
    route.fulfill({ headers: cors, json: { id: 1, slug: "turbonova", chatroom: { id: 1 }, user: { username: "TurboNova" } } })
  );
  await context.route(/web\.kick\.com\//, (route) => route.abort());
  const page = await context.newPage();
  await page.clock.setFixedTime(STATS_NOW);
  await page.setViewportSize({ width: 1110, height: 1300 });
  await page.goto(extensionUrl(worker, "pages/kick-statistics.html?channel=turbonova"));
  await page.addStyleTag({ content: "*::-webkit-scrollbar { display: none !important; } * { scrollbar-width: none !important; }" });
  await page.waitForTimeout(3000);
  await page.evaluate((translated) => {
    const real = KickModTracker.getChannelData;
    KickModTracker.getChannelData = (slug) => ({ ...real(slug), connection: "connected" });
    const session = KickModTracker.getPageSession("turbonova");
    const now = Date.now();
    const MINUTES = 45;
    session.startedAt = now - MINUTES * 60000 + 40000;
    // [minutes ago, type, target, moderator, timeout minutes, message, unbanned]
    const log = [
      [1, "ban", "spam_bot_404", "ShadowByte", 0, "FREE SKINS!! check my profile now"],
      [2, "timeout", "caps_lock_kid", "mod_helper", 10, "WHY IS NOBODY ANSWERING ME"],
      [3, "delete", "promo_guy77", "unknown", 0, "cheap followers, link in bio"],
      [5, "timeout", "salty_viewer", "ShadowByte", 60, "this streamer is so bad lol"],
      [6, "ban", "link_dropper", "luna_mod", 0, "click here to claim your prize"],
      [8, "timeout", "spoiler_sam", "mod_helper", 5, "he loses the next round btw"],
      [11, "ban", "sleepy_otter", "ShadowByte", 0, "wrong chat, sorry", true],
      [13, "delete", "emote_flood", "unknown", 0, "W W W W W W W W W W W W"],
      [15, "timeout", "backseat_bob", "pixel_mod", 5, "go left, no, LEFT"],
      [18, "ban", "gift_scam_77", "mod_helper", 0, "I am giving away 100 subs, DM me"],
      [21, "timeout", "angry_andy", "ShadowByte", 30, "unfollowing right now"],
      [23, "timeout", "caps_lock_kid", "luna_mod", 5, "HELLOOOOO"],
      [26, "ban", "crypto_king9", "ShadowByte", 0, "100x coin launching tonight"],
      [28, "delete", "night_crawler", "unknown", 0, "my number is in my bio"],
      [30, "timeout", "copy_paster", "mod_helper", 10, "pasta pasta pasta"],
      [33, "ban", "view_bot_ad", "pixel_mod", 0, "get viewers cheap"],
      [35, "timeout", "drama_fan", "ShadowByte", 5, "did you all see what happened"],
      [38, "ban", "troll_9000", "luna_mod", 0, "ratio"],
      [40, "timeout", "backseat_bob", "mod_helper", 10, "you should have bought armor"],
      [43, "timeout", "first_timer", "ShadowByte", 1, "can i get mod"]
    ];
    const buckets = new Map();
    for (let i = 0; i < MINUTES; i++) {
      const messages = Math.round(120 + 55 * Math.sin(i / 5) + 28 * Math.sin(i / 1.7) + (i > 31 && i < 37 ? 90 : 0));
      buckets.set(String(i), { bans: 0, timeouts: 0, messages });
    }
    log.slice().reverse().forEach(([ago, type, target, moderator, minutes, lastMessage, unbanned], i) => {
      const createdAt = now - ago * 60000 + 20000;
      const record = { id: `demo-${i}`, actionType: type, target, moderator, lastMessage: translated[lastMessage] || lastMessage, createdAt };
      if (type === "timeout") record.durationSeconds = minutes * 60;
      if (unbanned) record.unbannedAt = createdAt + 120000;
      (type === "delete" ? session.deletions : session.actions).push(record);
      if (type !== "delete") {
        buckets.get(String(Math.min(MINUTES - 1, MINUTES - ago)))[type === "ban" ? "bans" : "timeouts"] += 1;
      }
    });
    // a few busier minutes, so the bars differ
    [[9, 2], [24, 3], [34, 4]].forEach(([minute, extra]) => (buckets.get(String(minute)).timeouts += extra - 1));
    session.minuteBuckets = buckets;
    session.messageCount = [...buckets.values()].reduce((sum, b) => sum + b.messages, 0);
    session.chatters = new Set(Array.from({ length: 1284 }, (_, i) => i));
    session.wordMeta = new Map([["W", 640], ["clutch", 410], ["KEKW", 388], ["clip", 275], ["GG", 214]].map(([w, n]) => [w, { display: w, totalHits: n }]));
    session.revision = 1;
    window.dispatchEvent(new Event("resize"));
  }, SET ? Object.fromEntries(LOG_EN.map((text, i) => [text, SET.log[i]])) : RU ? LOG_RU : {});
  await page.setViewportSize({ width: 1110, height: 1600 });
  await page.waitForTimeout(4000);
  // down to the fourth log row, so the banner can show the text as large as possible
  const bottom = await page.evaluate(() => document.querySelectorAll("#logBody tr")[3].getBoundingClientRect().bottom);
  await page.screenshot({ path: shotFile("shot-4-analytics.png"), clip: { x: 0, y: 0, width: 1110, height: Math.ceil(bottom) + 6 } });
  console.log(`saved shot-4-analytics.png: 1110x${Math.ceil(bottom) + 6} css`);
  await page.close();
}

/** The popup, unfolded to its full height: its search and switches, then its appearance card. */
async function popup(context, worker) {
  await worker.evaluate(() =>
    chrome.storage.local.set({
      "kickmod:badgeShowOwn": true,
      "kickmod:nameColorOn": true,
      "kickmod:nameColor": "fx:aurora",
      "kickmod:activeSeconds": 9 * 24 * 3600,
      "kickmod:wheelVolume": true,
      "kickmod:smoothScroll": true
    })
  );
  const page = await context.newPage();
  await page.setViewportSize({ width: 340, height: 2400 });
  await page.goto(extensionUrl(worker, "popup/popup.html"));
  await page.addStyleTag({ content: "body { max-height: none !important; overflow: hidden !important; }" });
  await page.waitForSelector("#tierRoadmap li, #tierRoadmap > *", { state: "attached" });
  await page.waitForTimeout(1500);
  const rect = (selector) => page.locator(selector).first().boundingBox();
  // each crop ends after a whole row: search to the typing switch, the badge card to the name preview
  const crop = async (name, first, last) => {
    const top = await rect(first);
    const end = await rect(last);
    const height = Math.ceil(end.y + end.height - top.y + 16);
    await page.screenshot({ path: shotFile(name), clip: { x: 8, y: top.y - 8, width: 324, height } });
    return height;
  };
  const left = await crop("shot-5-popup.png", ".search", ".setting:has(#typingToggle)");
  const right = await crop("shot-5-popup-badges.png", ".card.appearance", ".chat-preview");
  await crop("shot-5-popup-tiers.png", ".card.appearance .tier", ".card.appearance .tier");
  const colors = ".card.appearance .appearance-block:has(#colorToggle)";
  await crop("shot-5-popup-colors.png", colors, colors);
  console.log(`saved popup shots: ${left} and ${right} css tall`);
  await page.close();
}

const profile = await fs.mkdtemp(path.join(os.tmpdir(), "kickmod-promo-"));
let context;
// Chromium's extension switches get a copy at a path without spaces
const ROOT = await fs.mkdtemp(path.join(os.tmpdir(), "kickmod-ext-"));
try {
  for (const item of ["manifest.json", "_locales", "assets", "background", "content", "icons", "lib", "pages", "popup"]) {
    await fs.cp(path.join(SOURCE, item), path.join(ROOT, item), { recursive: true });
  }
  // an argument array reaches Chromium as it is: spaces and backslashes in ROOT need no quoting
  context = await chromium.launchPersistentContext(profile, {
    headless: false,
    viewport: TALL,
    // the same pixels as zooming the page to UI_SCALE, without disturbing Kick's list measurements
    deviceScaleFactor: UI_SCALE * DENSITY,
    locale: LOCALE,
    args: [`--disable-extensions-except=${ROOT}`, `--load-extension=${ROOT}`, `--lang=${LOCALE}`, "--mute-audio", "--no-first-run"]
  });

  const worker =
    context.serviceWorkers()[0] ||
    (await context.waitForEvent("serviceworker", { timeout: 20000 }).catch(() => {
      throw new Error(`KickMod did not load from ${ROOT}`);
    }));
  console.log(`KickMod loaded from ${ROOT}`);

  await worker.evaluate(
    async ({ emotes, users, lang }) => {
      const recent = ["catJAM", "KEKW", "PogU", "Clap", "EZ", "peepoHappy"];
      const channelSet = Object.entries(emotes).map(([n, [i, w, a]]) => ({ n, i, w, h: 32, ...(a ? { a: 1 } : {}) }));
      const realSets = KickMod7tv.sets;
      KickMod7tv.sets = async (slug) => {
        const real = await realSets(slug); // the real global set
        return { global: real.global, channel: channelSet, failed: { global: real.failed.global, channel: false } };
      };
      // eslint-disable-next-line no-global-assign
      badgeSync = async () => ({ users });
      // eslint-disable-next-line no-global-assign
      typingRequest = async () => ({ users: ["mod_helper"] });
      await chrome.storage.local.set({
        "kickmod:lang": lang,
        "kickmod:sevenTv": true,
        "kickmod:badgeShowOthers": true,
        "kickmod:badgeShowOwn": false,
        "kickmod:modLog": true,
        "kickmod:typingIndicator": true,
        "kickmod:altPause": true,
        // KickMod's own switch: no "Connecting to chatroom..." line
        "kickmod:hide": { connecting: true },
        "kickmod:7tvRecent": channelSet.filter((emote) => recent.includes(emote.n))
      });
    },
    {
      lang: LANG,
      emotes: EMOTES,
      users: CHAT.filter((line) => line.tier !== undefined || line.style).map((line) => ({
        username: line.name,
        badge: line.tier !== undefined,
        tier: line.tier ?? 0,
        color: line.style || null
      }))
    }
  );

  await context.route("https://api.kickmod.dev/**", (route) => route.abort());
  // no live chat: this script is the server, speaking Kick's realtime protocol (one JSON per line)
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
          if (/^chatrooms?[._]\d+/.test(request.subscribe.channel)) {
            rooms.add(request.subscribe.channel);
          }
          ws.send(JSON.stringify({ id: request.id, subscribe: {} }));
        }
      });
    });
  });
  const send = (event, data) =>
    rooms.forEach((channel) =>
      socket.send(JSON.stringify({ push: { channel, pub: { data: { event: `App\\Events\\${event}`, data: JSON.stringify(data) } } } }))
    );
  let served = false;
  await context.route(/web\.kick\.com\/api\/v1\/chat\/(\d+)\/history/, (route) => {
    served = true;
    const chatId = Number(/chat\/(\d+)\/history/.exec(route.request().url())[1]);
    route.fulfill({
      json: history(chatId),
      headers: { "access-control-allow-origin": "https://kick.com", "access-control-allow-credentials": "true" }
    });
  });
  // no "Followers only" line over the input
  await context.route(/web\.kick\.com\/api\/v1\/channels\/\d+\/chat\/settings/, async (route) => {
    const response = await route.fetch();
    const body = await response.json().catch(() => null);
    if (body?.data?.followers_only_mode) {
      body.data.followers_only_mode.enabled = false;
    }
    await route.fulfill(body ? { response, json: body } : { response });
  });

  const page = context.pages()[0] || (await context.newPage());

  // the chat column: from its header down to the bottom of the window
  const column = () =>
    page.evaluate(() => {
      const list = document.querySelector("#chatroom-messages");
      const input = document.querySelector("#chat-input-wrapper");
      let box = list;
      while (box.parentElement && !box.contains(input)) {
        box = box.parentElement;
      }
      const width = box.getBoundingClientRect().width;
      // the header sits in a parent that is no wider than the column
      while (box.parentElement && box.parentElement.getBoundingClientRect().width <= width + 2) {
        box = box.parentElement;
      }
      box.setAttribute("data-demo-column", "");
      const rect = box.getBoundingClientRect();
      const rows = [...list.querySelectorAll("[data-index]")].map((row) => row.getBoundingClientRect());
      return {
        x: rect.x,
        y: rect.y,
        width: rect.width,
        listHeight: list.clientHeight,
        content: Math.max(...rows.map((r) => r.bottom)) - Math.min(...rows.map((r) => r.top))
      };
    });

  /** Widen Kick's chat column and tighten the rows a little. */
  async function widen() {
    await column(); // marks it
    await page.evaluate((width) => {
      const box = document.querySelector("[data-demo-column]");
      const before = box.getBoundingClientRect().width;
      // the column and every wrapper that has its width
      const same = [box, ...box.querySelectorAll("div")].filter((el) => Math.abs(el.getBoundingClientRect().width - before) < 2);
      for (let up = box.parentElement; up && Math.abs(up.getBoundingClientRect().width - before) < 2; up = up.parentElement) {
        same.push(up);
      }
      same
        .filter((el) => !el.closest("#chatroom-messages, #chat-input-wrapper"))
        .forEach((el) => ["width", "min-width", "max-width"].forEach((prop) => el.style.setProperty(prop, `${width}px`, "important")));
      document.documentElement.style.setProperty("--chatroom-width", `${width}px`);
      const style = document.createElement("style");
      // also no Kick tooltips: one can stay open over a shot
      style.textContent =
        '#chatroom-messages [data-index] [style*="padding-block"] { padding-block: 2px !important; }' +
        "[data-radix-popper-content-wrapper] { display: none !important; }";
      document.head.appendChild(style);
      // Kick's own connection line over the input: only the staged socket puts it there
      const notice = [...document.querySelectorAll("span, p, div")].find(
        (el) => el.children.length === 0 && /connection to chat failed|не удалось подключиться к чату/i.test(el.textContent)
      );
      notice?.parentElement.style.setProperty("display", "none", "important");
    }, CARD_WIDTH);
    await page.waitForTimeout(1500);
    if (SET) {
      // the same line in a language the pattern above does not know: an icon and a sentence over the input
      const hidden = await page.evaluate(() => {
        const found = [];
        let el = document.querySelector("#chat-input-wrapper");
        for (let depth = 0; el && depth < 3; depth++, el = el.parentElement) {
          for (let sib = el.previousElementSibling; sib; sib = sib.previousElementSibling) {
            const height = sib.getBoundingClientRect().height;
            const text = sib.textContent.trim();
            if (height > 0 && height < 48 && text && sib.querySelector("svg") && !sib.querySelector("#chatroom-messages, button")) {
              sib.style.setProperty("display", "none", "important");
              found.push(text);
            }
          }
        }
        return found;
      });
      console.log(`hidden over the input: ${hidden.join(" | ") || "nothing"}`);
    }
    const box = await column();
    if (Math.abs(box.width - CARD_WIDTH) > 2) {
      throw new Error(`The chat column is ${box.width}px wide, not ${CARD_WIDTH}px`);
    }
  }

  const picturesIn = (selector) =>
    page.waitForFunction(
      (css) => [...document.querySelectorAll(css)].every((img) => img.complete && img.naturalWidth > 0),
      selector,
      { timeout: 30000 }
    );

  async function open(chat) {
    lines = chat;
    served = false;
    rooms.clear();
    await page.setViewportSize(TALL);
    await page.goto(`https://kick.com/${CHANNEL}`, { waitUntil: "domcontentloaded" });
    const need = (selector, what) =>
      page.waitForSelector(selector, { timeout: 60000 }).catch(async () => {
        await page.screenshot({ path: path.join(os.tmpdir(), "kickmod-promo-failed.png") });
        throw new Error(`${what} never appeared (history served: ${served}). See kickmod-promo-failed.png in the temp folder.`);
      });
    await need(`#chatroom-messages [data-index="${chat.length - 1}"]`, `The ${chat.length} demo messages`);
    await need("#chatroom-messages .km-emote", "KickMod's 7TV emotes");
    await need("#chatroom-messages .kickmod-user-badge", "KickMod's badges");
    for (const label of [/reject/i, /decline/i, /necessary/i]) {
      await page.getByRole("button", { name: label }).first().click({ timeout: 1000 }).catch(() => {});
    }
    await page.mouse.move(300, 500); // nothing hovered in the chat
    await widen();
    await picturesIn("#chatroom-messages img");
  }

  /** Make the window just tall enough for the messages, so no empty space is left over the input. */
  async function fit() {
    const box = await column();
    const height = Math.round(TALL.height - (box.listHeight - box.content - 14));
    await page.setViewportSize({ width: TALL.width, height });
    await page.waitForTimeout(2000);
    return height;
  }

  async function shoot(name) {
    const box = await column(); // measured per shot: Kick may re-lay out the column
    const { height } = page.viewportSize();
    const clip = { x: box.x, y: box.y, width: box.width, height: height - box.y };
    await page.screenshot({ path: shotFile(name), clip });
    const size = (value) => Math.round(value * UI_SCALE);
    console.log(`saved ${name}: ${size(clip.width)}x${size(clip.height)} on the banner, 2x in the file`);
  }

  const report = async () => {
    const found = await page.evaluate(() => {
      const chat = document.querySelector("#chatroom-messages");
      return {
        rows: chat.querySelectorAll("[data-index]").length,
        emotes: chat.querySelectorAll(".km-emote").length,
        badges: [...chat.querySelectorAll(".kickmod-user-badge")].map(
          (badge) => `${["Scout", "Hyper", "Mod", "Godmode"][badge.dataset.kmTier]}:${badge.nextElementSibling.textContent}`
        )
      };
    });
    console.log(`rows ${found.rows}, 7TV emotes ${found.emotes}, badges ${found.badges.join(", ")}`);
  };

  // 1 and 2: the chat, then the picker over it
  await open(CHAT);
  const cardHeight = await fit();
  await report();
  await shoot("shot-1-chat.png");

  await page.locator("#chat-input-wrapper .km-7tv-button").click({ timeout: 15000 });
  await page.waitForSelector(".km-7tv-panel .km-7tv-cell img[src]", { timeout: 30000 });
  await page.mouse.move(300, 500);
  await page.waitForTimeout(4000); // visible cells load their pictures
  await shoot("shot-2-picker.png");

  // 3: moderation feed, a deleted message and the Alt pause
  await open(MOD_CHAT);
  await page.setViewportSize({ width: TALL.width, height: cardHeight });
  await page.waitForTimeout(2500);
  if (!rooms.size) {
    throw new Error("Kick never subscribed to the chat on the demo socket");
  }
  const person = (username, id) => ({ id, username, slug: username.replace(/_/g, "-") });
  const mod = person("mod_helper", 2);
  send("MessageDeletedEvent", { id: "demo-delete", message: { id: messageId(MOD_CHAT.indexOf(SPAM)) }, aiModerated: false, violatedRules: [] });
  await page.waitForTimeout(800);
  send("UserBannedEvent", { id: "demo-ban", user: person("spam_bot_404", 11), banned_by: mod, permanent: true });
  await page.waitForTimeout(800);
  send("UserBannedEvent", {
    id: "demo-timeout", user: person("caps_lock_kid", 12), banned_by: mod, permanent: false,
    duration: 10, expires_at: new Date(Date.now() + 600000).toISOString()
  });
  await page.waitForTimeout(800);
  send("UserUnbannedEvent", { id: "demo-unban", user: person("sleepy_otter", 13), unbanned_by: mod, permanent: true });
  await page.waitForSelector("[data-km-deleted]", { timeout: 15000 });
  // all three notices have to be in before the shot
  await page.waitForFunction(() => document.documentElement.getAttribute("data-km-modlog-status") === "unban: written", null, { timeout: 15000 });
  await page.waitForTimeout(800);
  await picturesIn("#chatroom-messages img");
  await page.waitForTimeout(1500);
  await page.keyboard.down("Alt"); // KickMod's pause, and its "Chat paused" pill
  await page.waitForSelector("[data-kickmod-paused]", { state: "attached", timeout: 10000 });
  await page.waitForTimeout(800);
  await shoot("shot-3-modfeed.png");
  await page.keyboard.up("Alt");
  await context.newPage(); // the browser quits with its last tab
  await page.close();
  await analytics(context, worker);
  await popup(context, worker);
} finally {
  await context?.close();
  await fs.rm(profile, { recursive: true, force: true }).catch(() => {});
  await fs.rm(ROOT, { recursive: true, force: true }).catch(() => {});
}
