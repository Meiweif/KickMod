/*
 * Store/banner screenshots of Kick's real chat with the unpacked KickMod extension.
 * Dev tool only: scripts/ is not part of the store ZIPs.
 *
 *   node scripts/promo-demo/capture-real-chat.mjs [offline-channel]     (default: kick)
 *   needs: npm install --no-save playwright && npx playwright install chromium
 *
 * Writes real-chat-7tv.png, real-chat-picker.png and real-chat-modfeed.png next to this file.
 * The chat column is CARD_WIDTH CSS px wide and shown at UI_SCALE: on a 1280x800 banner place it at
 * half the PNG's size (600 px wide). The PNGs are 2x of that.
 *
 * The page, chat rows, emote rendering, badges and picker are all real. What is staged, inside
 * this throwaway browser only:
 *   - Kick's chat history answer holds the invented messages below, and Kick draws them itself;
 *   - the live chat socket is answered by this script, so no real message can arrive; the deletion,
 *     ban, timeout and unban in the third shot are events this script sends over it;
 *   - the third shot also marks the page as a moderator's, for the typing line. In real use that
 *     line is for moderators only, and the public feed for everyone else: they never show together;
 *   - KickMod's badge list and the channel's 7TV set are answered by the extension's worker from
 *     the lists below (nothing is sent to the badge server).
 * Nothing logs in to Kick.
 */
import { chromium } from "playwright";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..", ".."); // the extension folder
const CHANNEL = (process.argv[2] || "kick").toLowerCase();
const CARD_WIDTH = 480; // the chat column, in CSS px (Kick's own is 340)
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

// the third shot: fewer messages (the notices and the pause pill need the room), one of them about to be deleted
const SPAM = { name: "promo_guy77", color: "#DEB2FF", text: "FREE SKINS!! check my profile now" };
const MOD_CHAT = CHAT.filter((line) => !["night_crawler", "luna_plays", "Kira_99", "dusk_walker", "zenith_pro", "neon_drifter"].includes(line.name));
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

const profile = await fs.mkdtemp(path.join(os.tmpdir(), "kickmod-promo-"));
let context;
try {
  // an argument array reaches Chromium as it is: spaces and backslashes in ROOT need no quoting
  context = await chromium.launchPersistentContext(profile, {
    headless: false,
    viewport: TALL,
    // the same pixels as zooming the page to UI_SCALE, without disturbing Kick's list measurements
    deviceScaleFactor: UI_SCALE * DENSITY,
    locale: "en-US",
    args: [`--disable-extensions-except=${ROOT}`, `--load-extension=${ROOT}`, "--lang=en-US", "--mute-audio", "--no-first-run"]
  });

  const worker =
    context.serviceWorkers()[0] ||
    (await context.waitForEvent("serviceworker", { timeout: 20000 }).catch(() => {
      throw new Error(`KickMod did not load from ${ROOT}`);
    }));
  console.log(`KickMod loaded from ${ROOT}`);

  await worker.evaluate(
    async ({ emotes, users }) => {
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
        "kickmod:lang": "en",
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
        (el) => el.children.length === 0 && /connection to chat failed/i.test(el.textContent)
      );
      notice?.parentElement.style.setProperty("display", "none", "important");
    }, CARD_WIDTH);
    await page.waitForTimeout(1500);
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
    await page.screenshot({ path: path.join(HERE, name), clip });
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
  await shoot("real-chat-7tv.png");

  await page.locator("#chat-input-wrapper .km-7tv-button").click({ timeout: 15000 });
  await page.waitForSelector(".km-7tv-panel .km-7tv-cell img[src]", { timeout: 30000 });
  await page.mouse.move(300, 500);
  await page.waitForTimeout(4000); // visible cells load their pictures
  await shoot("real-chat-picker.png");

  // 3: moderation feed, a deleted message, the Alt pause and the typing line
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
  // all three notices have to be in before the page is marked as a moderator's below
  await page.waitForFunction(() => document.documentElement.getAttribute("data-km-modlog-status") === "unban: written", null, { timeout: 15000 });
  await page.waitForTimeout(800);
  // the typing line is for moderators: KickMod recognises one by Kick's mod buttons in the chat
  await page.evaluate(() => {
    const marker = document.createElement("div");
    marker.style.cssText = "--chatroom-mod-actions-display:none;display:none";
    document.querySelector("#chatroom-messages").appendChild(marker);
  });
  await page.waitForSelector("[data-km-typing]", { timeout: 20000 });
  await picturesIn("#chatroom-messages img");
  await page.waitForTimeout(1500);
  await page.keyboard.down("Alt"); // KickMod's pause, and its "Chat paused" pill
  await page.waitForSelector("[data-kickmod-paused]", { state: "attached", timeout: 10000 });
  await page.waitForTimeout(800);
  await shoot("real-chat-modfeed.png");
  await page.keyboard.up("Alt");
} finally {
  await context?.close();
  await fs.rm(profile, { recursive: true, force: true }).catch(() => {});
}
