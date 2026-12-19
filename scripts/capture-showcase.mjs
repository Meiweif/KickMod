/*
 * Captures the 10 website showcase screenshots from a real, live Kick channel with the unpacked
 * extension loaded. Local tooling only (git-ignored).
 *
 *   npm install --no-save playwright sharp
 *   npx playwright install chromium
 *   CHANNEL=xqc node scripts/capture-showcase.mjs      (or: node scripts/capture-showcase.mjs xqc)
 *
 * Options (env): HEADLESS_WAIT_MS (extra settle time), KEEP_OPEN=1 (leave the browser open at the end).
 * Nothing here logs in to Kick or touches tokens: it only reads the public channel page.
 */
import { chromium } from "playwright";
import sharp from "sharp";
import path from "node:path";
import fs from "node:fs/promises";
import fsSync from "node:fs";
import os from "node:os";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "website", "assets", "showcase");
const CHANNEL = (process.argv[2] || process.env.CHANNEL || "").trim().toLowerCase();
if (!/^[a-z0-9][a-z0-9_.-]{1,31}$/.test(CHANNEL)) {
  console.error("Pass a live channel: CHANNEL=xqc node scripts/capture-showcase.mjs");
  process.exit(1);
}
const SETTLE = Number(process.env.HEADLESS_WAIT_MS || 0);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ~16:10 like the website frame (nothing cropped); tight enough that chat, controls and badges read large
const VIEWPORT = { width: 1320, height: 830 };
const DEMO = "Meiweif"; // what every screenshot shows instead of the real channel
const FALLBACK_AVATAR =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff2bd6"/><stop offset="1" stop-color="#18e0ff"/></linearGradient><radialGradient id="b" cx=".5" cy=".4" r=".8"><stop offset="0" stop-color="#2a1250"/><stop offset="1" stop-color="#07040f"/></radialGradient></defs><rect width="128" height="128" fill="url(#b)"/><g stroke="url(#g)" stroke-width="1" opacity=".5"><path d="M0 100h128M0 112h128M0 124h128M20 90l-30 38M50 90l-14 38M78 90l14 38M108 90l30 38"/></g><path d="M64 14c-22 0-36 16-36 38v22c0 8 6 14 14 14h44c8 0 14-6 14-14V52c0-22-14-38-36-38z" fill="#0d0820" stroke="url(#g)" stroke-width="3"/><path d="M36 54h56v18c0 6-4 10-10 10H46c-6 0-10-4-10-10z" fill="url(#g)"/><path d="M40 60h48" stroke="#fff" stroke-opacity=".55" stroke-width="3" stroke-linecap="round"/><circle cx="46" cy="104" r="3" fill="#18e0ff"/><circle cx="82" cy="104" r="3" fill="#ff2bd6"/><path d="M28 40l-8-14M100 40l8-14" stroke="url(#g)" stroke-width="4" stroke-linecap="round"/></svg>'
  );
const AVATAR_FILE = "C:\\Users\\Kirill\\Downloads\\meigit.jpg";
const PLACEHOLDER_AVATAR = await (async () => {
  try {
    const small = await sharp(fsSync.readFileSync(AVATAR_FILE)).resize(256, 256, { fit: "cover" }).jpeg({ quality: 90 }).toBuffer();
    return `data:image/jpeg;base64,${small.toString("base64")}`;
  } catch {
    console.warn(`  (avatar ${AVATAR_FILE} not readable, using the built-in SVG)`);
    return FALLBACK_AVATAR;
  }
})();
const DEMO_TITLE = "Chilling & testing new chat tools | !kickmod";
const DEMO_VIEWERS = "159";
const FAKE_NAMES = [
  "pixel_fox", "nova_drift", "kairo_gg", "luna_byte", "zenith_tv", "orbit_runner", "mod_helper", "cinder_ash",
  "vex_wave", "mint_ghost", "turbo_tofu", "echo_lynx", "ravenclaw_rx", "sol_surfer", "glitch_pea", "byte_bard",
  "frost_pilot", "neon_nomad", "quartz_kid", "lofi_llama", "comet_chase", "ember_owl", "hexa_hawk", "ping_pong_pro"
];
const FAKE_TEXTS = [
  "chat is flying tonight", "that clutch was insane 🔥", "W stream", "no way he hit that", "GG GG GG",
  "first time catching a live, loving the vibe", "who else is here from the last VOD?", "this lobby is cracked",
  "clip that!", "the new HUD looks so clean", "Poland checking in 👋", "that rotation was perfect", "let's gooo",
  "can't wait for the finale", "mods are doing great work today", "lowkey the best chat on Kick", "ayo that dodge",
  "one more game one more game", "audio is crisp today", "he's cooking again 🍳", "sheeesh", "that was so smooth",
  "good luck in ranked!", "my cat just joined the stream 😂", "pog moment of the night"
];
// optional photo for the player: drop scripts/demo-stream.webp (or .jpg/.png) next to this file
const SCENE_IMAGE = await (async () => {
  for (const ext of ["webp", "jpg", "jpeg", "png"]) {
    try {
      const buf = await fs.readFile(path.join(path.dirname(fileURLToPath(import.meta.url)), `demo-stream.${ext}`));
      return `data:image/${ext === "jpg" ? "jpeg" : ext};base64,${buf.toString("base64")}`;
    } catch {}
  }
  return null;
})();
const CHAT = "#chatroom-messages";
const INPUT = '[data-testid="chat-input"]';

await fs.mkdir(OUT, { recursive: true });
const profile = await fs.mkdtemp(path.join(os.tmpdir(), "kickmod-showcase-"));

const context = await chromium.launchPersistentContext(profile, {
  headless: false,
  viewport: VIEWPORT,
  deviceScaleFactor: 2,
  locale: "en-US",
  extraHTTPHeaders: { "Accept-Language": "en-US,en;q=0.9" },
  args: [`--disable-extensions-except=${ROOT}`, `--load-extension=${ROOT}`, "--no-first-run", "--lang=en-US", "--mute-audio"]
});

const FX = ["aurora", "ember", "tide", "orchid", "ultraviolet", "glacier"];
const BADGE_USERS = FAKE_NAMES.map((username, i) => ({
  username, badge: true, tier: i % 4, color: i % 5 === 4 ? "#7df9c2" : `fx:${FX[i % FX.length]}`
}));
// ---------- the mocked KickMod backend (typing list); everything else is Kick's real page ----------
await context.route("https://api.kickmod.dev/**", (route) => {
  const url = route.request().url();
  if (url.includes("/users") && route.request().method() === "GET") {
    return route.fulfill({ json: { users: BADGE_USERS }, headers: { "access-control-allow-origin": "*" } });
  }
  if (url.includes("/typing") && route.request().method() === "GET") {
    return route.fulfill({ json: { users: ["mod_helper"] }, headers: { "access-control-allow-origin": "*" } });
  }
  return route.fulfill({ json: { ok: true }, headers: { "access-control-allow-origin": "*" } });
});

// ---------- extension handles ----------
let worker = context.serviceWorkers()[0] || (await context.waitForEvent("serviceworker", { timeout: 20000 }));
const extId = new URL(worker.url()).host;
const setStore = (values) => worker.evaluate((v) => chrome.storage.local.set(v), values);
await setStore({
  "kickmod:lang": "en",
  "kickmod:modLog": true,
  "kickmod:typingIndicator": true,
  "kickmod:followCounter": true,
  "kickmod:altPause": true,
  "kickmod:headerButton": true,
  "kickmod:playerControls": true,
  "kickmod:wheelVolume": true,
  "kickmod:badgeShowOwn": true,
  "kickmod:badgeShowOthers": true,
  "kickmod:ownName": "meiweif"
});

const page = context.pages()[0] || (await context.newPage());

// ---------- open the channel ----------
await page.goto(`https://kick.com/${CHANNEL}`, { waitUntil: "domcontentloaded" });
await page.waitForSelector(`${CHAT} [data-index]`, { timeout: 60000 }).catch(() => {
  throw new Error(`No chat appeared for "${CHANNEL}". Is the channel live, and did Kick show a bot check? Solve it in the window and re-run.`);
});
await page.waitForSelector("video", { timeout: 60000 }).catch(() => {});

// cookie / consent banners and other overlays out of the way
await page.addStyleTag({
  content: `[id*="cookie" i],[class*="cookie" i],[id*="consent" i],[class*="consent" i],[data-testid*="cookie" i]{display:none!important}`
});
for (const label of [/reject/i, /decline/i, /necessary/i]) {
  await page.getByRole("button", { name: label }).first().click({ timeout: 1500 }).catch(() => {});
}
await prepare();
await page.mouse.move(VIEWPORT.width / 2, VIEWPORT.height / 2);
await sleep(2500 + SETTLE);

// ---------- self-contained demo environment (applied before every screenshot; safe to repeat) ----------
// Everything real is replaced in place: the streamer's name/avatar/title/viewer count, the live video
// (a synthetic canvas scene) and every chatter's name and message. Rows keep Kick's own DOM nodes
// (only text is rewritten) so KickMod's features still run on real chat markup.
async function prepare(viewers = DEMO_VIEWERS) {
  await page.evaluate(
    ({ real, demo, avatar, title, viewers, names, texts, sceneImg }) => {
      window.__kmViewers = viewers;
      const esc = real.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      // whole words that contain the channel slug (xqc, xQc, xqcow, xqcow1 ...), never a leftover letter
      const re = new RegExp(`[\\w-]*${esc}[\\w-]*`, "gi");
      const hash = (s) => [...String(s)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
      const fakeSet = new Set(names.map((n) => n.toLowerCase()));
      window.__kmMap ||= {};

      // 1. no left navigation / recommended channels
      if (!document.getElementById("km-demo-style")) {
        const st = document.createElement("style");
        st.id = "km-demo-style";
        st.textContent = `#sidebar-wrapper,[data-testid="sidebar"],[id*="cookie" i],[class*="cookie" i],[id*="consent" i]{display:none!important}`;
        document.head.appendChild(st);
      }
      const side = [...document.querySelectorAll("aside,nav,div")].find((el) => {
        if (el.style.display === "none") return false;
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        return r.left <= 1 && r.width > 40 && r.width < 340 && r.height > innerHeight * 0.7 &&
          (cs.position === "fixed" || cs.position === "sticky") && !el.querySelector("#chatroom-messages, video");
      });
      if (side) {
        const w = Math.round(side.getBoundingClientRect().width);
        side.style.setProperty("display", "none", "important");
        document.querySelectorAll("body *").forEach((el) => {
          const cs = getComputedStyle(el);
          if (el.getBoundingClientRect().height <= innerHeight * 0.5) return;
          for (const prop of ["marginLeft", "paddingLeft"]) {
            if (Math.abs(parseFloat(cs[prop]) - w) <= 1) el.style.setProperty(prop === "marginLeft" ? "margin-left" : "padding-left", "0px", "important");
          }
          if (cs.position !== "static" && Math.abs(parseFloat(cs.left) - w) <= 1) el.style.setProperty("left", "0px", "important");
        });
      }

      // 2. synthetic stream scene instead of the live video (no facecam, no real broadcast)
      const v = document.querySelector("video");
      if (v && !document.querySelector("[data-km-scene]")) {
        v.style.setProperty("opacity", "0", "important");
        const c = document.createElement("canvas");
        c.setAttribute("data-km-scene", "");
        c.style.cssText = "position:absolute;pointer-events:none;background:#070b14";
        if (getComputedStyle(v.parentElement).position === "static") v.parentElement.style.position = "relative";
        v.after(c);
        const rnd = (() => { let s = 1337; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();
        const photo = sceneImg ? Object.assign(new Image(), { src: sceneImg }) : null;
        const hues = ["255,60,170", "40,210,255", "255,170,60", "150,90,255", "80,255,200"];
        const bokeh = Array.from({ length: 46 }, () => ({
          x: rnd(), y: 0.25 + rnd() * 0.6, r: 0.01 + rnd() * rnd() * 0.07, c: hues[(rnd() * hues.length) | 0], a: 0.1 + rnd() * 0.28, p: rnd() * 6
        }));
        const drops = Array.from({ length: 170 }, () => ({ x: rnd(), y: rnd(), l: 0.02 + rnd() * 0.04, s: 0.5 + rnd() * 0.9 }));
        const towers = (n, minH, maxH, wMin, wMax) => {
          let x = -0.02;
          return Array.from({ length: n }, () => { const w = wMin + rnd() * (wMax - wMin); const b = { x, w, h: minH + rnd() * (maxH - minH), s: rnd() }; x += w + rnd() * 0.01; return b; });
        };
        const far = towers(22, 0.18, 0.5, 0.03, 0.06), near = towers(11, 0.3, 0.68, 0.06, 0.12);
        const signs = Array.from({ length: 9 }, () => ({ x: 0.04 + rnd() * 0.92, y: 0.25 + rnd() * 0.3, h: 0.04 + rnd() * 0.1, c: hues[(rnd() * hues.length) | 0] }));
        let cache = null;
        const buildBackdrop = (w, h) => {
          const bg = document.createElement("canvas");
          bg.width = w; bg.height = h;
          const g = bg.getContext("2d");
          const hor = h * 0.62;
          let grd = g.createLinearGradient(0, 0, 0, hor);
          grd.addColorStop(0, "#070a16"); grd.addColorStop(0.55, "#1a1636"); grd.addColorStop(1, "#4a2650");
          g.fillStyle = grd; g.fillRect(0, 0, w, h);
          const block = (list, color, win, blur) => {
            g.save(); g.filter = `blur(${blur}px)`;
            list.forEach((b) => {
              const bx = b.x * w, bw = b.w * w, bh = b.h * h;
              g.fillStyle = color; g.fillRect(bx, hor - bh, bw, bh + 2);
              for (let y = hor - bh + 8; y < hor - 6; y += 11) for (let x = bx + 4; x < bx + bw - 4; x += 9)
                if (((x * 7 + y * 13 + b.s * 997) | 0) % 4 === 0) { g.fillStyle = win; g.fillRect(x, y, 3, 5); }
            });
            g.restore();
          };
          block(far, "#121830", "rgba(255,200,120,.35)", 1.6);
          signs.forEach((s) => {
            g.save(); g.shadowColor = `rgb(${s.c})`; g.shadowBlur = 38; g.fillStyle = `rgba(${s.c},.85)`;
            g.fillRect(s.x * w, s.y * h, w * 0.006, s.h * h); g.restore();
          });
          block(near, "#090c1c", "rgba(120,220,255,.45)", 0.8);
          grd = g.createLinearGradient(0, hor, 0, h);
          grd.addColorStop(0, "#161326"); grd.addColorStop(1, "#05060c");
          g.fillStyle = grd; g.fillRect(0, hor, w, h - hor);
          g.save(); g.filter = "blur(7px)"; g.globalCompositeOperation = "lighter";
          signs.forEach((s) => { g.fillStyle = `rgba(${s.c},.22)`; g.fillRect(s.x * w - 6, hor, w * 0.02, (h - hor) * (0.4 + s.h * 4)); });
          g.restore();
          const haze = g.createRadialGradient(w * 0.5, hor, 0, w * 0.5, hor, w * 0.55);
          haze.addColorStop(0, "rgba(255,120,190,.22)"); haze.addColorStop(1, "rgba(255,120,190,0)");
          g.fillStyle = haze; g.fillRect(0, 0, w, h);
          return bg;
        };
        const draw = (t) => {
          const dpr = devicePixelRatio || 1;
          const w = v.offsetWidth, h = v.offsetHeight;
          if (!w || !h) return requestAnimationFrame(draw);
          Object.assign(c.style, { left: v.offsetLeft + "px", top: v.offsetTop + "px", width: w + "px", height: h + "px" });
          if (c.width !== Math.round(w * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); cache = null; }
          const g = c.getContext("2d");
          g.setTransform(dpr, 0, 0, dpr, 0, 0);
          const sec = t / 1000;
          if (photo?.complete && photo.naturalWidth) {
            const k = Math.max(w / photo.naturalWidth, h / photo.naturalHeight) * 1.04;
            const iw = photo.naturalWidth * k, ih = photo.naturalHeight * k;
            g.drawImage(photo, (w - iw) / 2 + Math.sin(sec * 0.15) * 6, (h - ih) / 2, iw, ih);
          } else {
            cache ||= buildBackdrop(Math.round(w), Math.round(h));
            g.drawImage(cache, 0, 0, w, h);
            // out-of-focus lights (depth of field), gently breathing
            g.save(); g.globalCompositeOperation = "lighter";
            bokeh.forEach((b) => {
              const r = b.r * w, a = b.a * (0.75 + 0.25 * Math.sin(sec * 0.8 + b.p));
              const rg = g.createRadialGradient(b.x * w, b.y * h, 0, b.x * w, b.y * h, r);
              rg.addColorStop(0, `rgba(${b.c},${a})`); rg.addColorStop(0.7, `rgba(${b.c},${a * 0.55})`); rg.addColorStop(1, `rgba(${b.c},0)`);
              g.fillStyle = rg; g.beginPath(); g.arc(b.x * w, b.y * h, r, 0, 7); g.fill();
            });
            g.restore();
            // rain
            g.strokeStyle = "rgba(190,215,255,.28)"; g.lineWidth = 1;
            drops.forEach((d) => {
              const y = ((d.y + sec * d.s * 0.9) % 1.1) * h, x = (d.x * w + y * 0.12) % w, len = d.l * h;
              g.beginPath(); g.moveTo(x, y); g.lineTo(x - len * 0.12, y - len); g.stroke();
            });
          }
          // lens vignette (no text or tags: Kick's own player UI draws its LIVE badge)
          const vg = g.createRadialGradient(w / 2, h / 2, h * 0.35, w / 2, h / 2, h * 0.95);
          vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(0,0,0,.55)");
          g.fillStyle = vg; g.fillRect(0, 0, w, h);
          requestAnimationFrame(draw);
        };
        requestAnimationFrame(draw);
      }

      // 3. everything else, now and whenever Kick re-renders
      const swapAll = () => {
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        for (let n = walker.nextNode(); n; n = walker.nextNode()) {
          if (n.parentElement?.closest("script,style,#chatroom-messages,[data-km-scene]")) continue;
          if (re.test(n.nodeValue)) n.nodeValue = n.nodeValue.replace(re, demo);
          re.lastIndex = 0;
        }
        document.title = document.title.replace(re, demo);
        document.querySelectorAll("[aria-label],[title],[alt],a[href]").forEach((el) => {
          if (el.closest("#chatroom-messages")) return;
          for (const attr of ["aria-label", "title", "alt"]) {
            const val = el.getAttribute(attr);
            if (val && re.test(val)) el.setAttribute(attr, val.replace(re, demo));
            re.lastIndex = 0;
          }
          const href = el.getAttribute("href");
          if (href && re.test(href)) el.setAttribute("href", href.replace(re, demo.toLowerCase()));
          re.lastIndex = 0;
        });
        // avatars outside the chat (header, profile, dialogs) -> stylised demo avatar
        document.querySelectorAll("img").forEach((img) => {
          if (img.closest("#chatroom-messages")) return;
          const r = img.getBoundingClientRect();
          const round = /rounded-full|avatar/i.test(`${img.className} ${img.parentElement?.className}`);
          if (round && r.width >= 20 && r.width <= 120 && img.src !== avatar) {
            img.removeAttribute("srcset"); img.src = avatar;
          }
          if (img.src === avatar) img.dataset.kmDemo = "1";
        });
        // social links (Instagram, X, YouTube, Discord ...) under the bio: no leftover handles
        document.querySelectorAll("a[href]").forEach((a) => {
          if (a.closest("#chatroom-messages")) return;
          if (!/^https?:\/\/(www\.|m\.)?(instagram|twitter|x|youtube|youtu|discord|tiktok|facebook|twitch|reddit|snapchat|threads)\.(com|gg|be|tv)\//i.test(a.href)) return;
          let box = a;
          while (box.parentElement && box.parentElement.children.length === 1) box = box.parentElement;
          const row = box.parentElement && [...box.parentElement.children].every((k) => k.querySelector("a[href]") || k.tagName === "A") ? box.parentElement : box;
          row.style.setProperty("display", "none", "important");
        });
        // stream title + viewer count
        const setText = (el, text) => {
          const t = [...el.childNodes].find((n) => n.nodeType === 3 && n.nodeValue.trim()) ||
            (el.firstElementChild ? null : el.appendChild(document.createTextNode("")));
          if (t && t.nodeValue !== text) t.nodeValue = text;
        };
        const vid = document.querySelector("video");
        const vb = vid ? vid.getBoundingClientRect().bottom : 0;
        const chatLeft = document.querySelector("#chatroom-messages")?.getBoundingClientRect().left ?? innerWidth;
        const inHeader = (r) => r.width > 0 && r.top >= vb - 5 && r.top < vb + 300 && r.right <= chatLeft + 4;
        // stream title: Kick renders it as a flex row of emoji <img>s and text spans under the channel name.
        // The whole row is replaced by one plain text span (the old children stay hidden, never removed).
        let titleBox = document.querySelector("[data-km-title]");
        if (!titleBox) {
          const emoji = [...document.querySelectorAll("img")].find((i) => {
            const r = i.getBoundingClientRect();
            return !i.closest("#chatroom-messages, button, [data-km-scene]") && inHeader(r) && r.width <= 30 &&
              (/\p{Extended_Pictographic}/u.test(i.alt || "") || /emoji/i.test(i.src));
          });
          if (emoji) {
            let c = emoji.parentElement;
            while (c.parentElement && c.textContent.trim().length < 6 && c.parentElement.getBoundingClientRect().height < 60) c = c.parentElement;
            titleBox = c;
          }
        }
        if (!titleBox) {
          const nameEl = [...document.querySelectorAll("body *")].find(
            (el) => !el.children.length && el.textContent.trim() === demo && inHeader(el.getBoundingClientRect()) && !el.closest("a[href*='/categor']")
          );
          const nameBox = nameEl?.getBoundingClientRect();
          titleBox = [...document.querySelectorAll("body *")]
            .filter((el) => {
              if (el === nameEl || el.closest("#chatroom-messages, button, [data-km-scene], [data-kickmod-counter]")) return false;
              const own = [...el.childNodes].filter((n) => n.nodeType === 3 && n.nodeValue.trim()).map((n) => n.nodeValue.trim()).join(" ");
              const r = el.getBoundingClientRect();
              return own.length >= 6 && inHeader(r) && (!nameBox || r.top >= nameBox.bottom - 6) && !el.closest("a[href*='/categor']") &&
                !/^\d[\d.,]*\s?[KkMm]?$/.test(own);
            })
            .sort((x, y) => x.getBoundingClientRect().top - y.getBoundingClientRect().top || x.getBoundingClientRect().left - y.getBoundingClientRect().left)[0] || null;
        }
        if (titleBox) {
          titleBox.dataset.kmTitle = "1";
          let own = titleBox.querySelector(":scope > [data-km-title-text]");
          if (!own) {
            own = document.createElement("span");
            own.setAttribute("data-km-title-text", "");
            titleBox.appendChild(own);
          }
          if (own.textContent !== title) own.textContent = title;
          [...titleBox.children].forEach((ch) => { if (ch !== own && ch.style.display !== "none") ch.style.setProperty("display", "none", "important"); });
          [...titleBox.childNodes].filter((n) => n.nodeType === 3 && n.nodeValue).forEach((n) => (n.nodeValue = ""));
        }
        // game category link (next to the language and 18+ pills): removed
        document.querySelectorAll('a[href*="/category/"], a[href*="/categories/"]').forEach((a) => {
          if (a.closest("#chatroom-messages") || !inHeader(a.getBoundingClientRect())) return;
          a.style.setProperty("display", "none", "important");
        });
        // viewer count: Kick puts the number and "watching" in separate nodes, so find the number by its neighbour
        const isNum = /^\d[\d.,]*\s?[KkMm]?$/;
        const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        for (let n = tw.nextNode(); n; n = tw.nextNode()) {
          const p = n.parentElement;
          if (!p || p.closest("#chatroom-messages, script, style, [data-km-scene], [data-kickmod-counter]")) continue;
          const val = n.nodeValue.trim();
          if (!isNum.test(val) && !p.hasAttribute("data-km-viewers")) continue;
          let box = p, near = false;
          for (let k = 0; k < 3 && box; k += 1, box = box.parentElement) {
            if (/watching/i.test(box.textContent) && box.textContent.length < 40) { near = true; break; }
          }
          if (near) { if (n.nodeValue !== window.__kmViewers) n.nodeValue = window.__kmViewers; p.dataset.kmViewers = "1"; }
        }

        // chat: every real name and message becomes a fictional one (text only, Kick's nodes stay)
        const chat = document.querySelector("#chatroom-messages");
        chat?.querySelectorAll("[data-index]").forEach((row) => {
          if (/new messages|новые сообщения/i.test(row.textContent)) return; // Kick's own divider stays untouched
          const btn = row.querySelector("button.font-bold[title]");
          if (btn) {
            const current = btn.title;
            if (!fakeSet.has(current.toLowerCase())) btn.dataset.kmReal = current;
            const realName = btn.dataset.kmReal || current;
            const fake = names[hash(realName.toLowerCase()) % names.length];
            window.__kmMap[realName.toLowerCase()] = fake;
            if (btn.title !== fake) btn.title = fake;
            [...btn.childNodes].filter((n) => n.nodeType === 3).forEach((n, i) => {
              const want = i === 0 ? fake : "";
              if (n.nodeValue !== want) n.nodeValue = want;
            });
          }
          const text = texts[(Number(row.dataset.index) * 7 + hash(row.dataset.index)) % texts.length];
          const w = document.createTreeWalker(row, NodeFilter.SHOW_TEXT);
          const free = [];
          for (let n = w.nextNode(); n; n = w.nextNode()) {
            const s = n.nodeValue.trim();
            if (!s || n.parentElement.closest("button.font-bold[title], svg, [role=tooltip]") || n.parentElement.closest(".bg-surface-bg-highest.rounded")) continue;
            if (/^\d{1,2}:\d{2}(\s?[AP]M)?$/i.test(s) || s === ":") continue;
            free.push(n);
          }
          free.forEach((n, i) => { const want = i === 0 ? text : ""; if (n.nodeValue !== want) n.nodeValue = want; });
          row.querySelectorAll(".chat-entry-content img").forEach((img) => (img.style.display = "none"));
        });

        // dialogs (user card): real names -> fictional ones
        document.querySelectorAll('[role="dialog"]').forEach((dlg) => {
          const w = document.createTreeWalker(dlg, NodeFilter.SHOW_TEXT);
          for (let n = w.nextNode(); n; n = w.nextNode()) {
            Object.entries(window.__kmMap).forEach(([r, f]) => {
              const rx = new RegExp(r.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi");
              if (rx.test(n.nodeValue)) n.nodeValue = n.nodeValue.replace(rx, f);
            });
          }
        });
      };
      swapAll();
      if (!window.__kmDemoObs) {
        let queued = false;
        window.__kmDemoObs = new MutationObserver(() => {
          if (queued) return;
          queued = true;
          requestAnimationFrame(() => { queued = false; swapAll(); });
        });
        window.__kmDemoObs.observe(document.body, { childList: true, subtree: true, characterData: true });
      }
    },
    { real: CHANNEL, demo: DEMO, avatar: PLACEHOLDER_AVATAR, title: DEMO_TITLE, viewers, names: FAKE_NAMES, texts: FAKE_TEXTS, sceneImg: SCENE_IMAGE }
  );
}

// ---------- helpers ----------
const shots = [];
// Each shot is a tight 16:10 crop on the feature, taken from the live page with the extension running.
const ASPECT = 1.6;
const MIN_WIDTH = { header: 820, notices: 520, input: 520, pause: 520, flow: 520, badges: 0, roles: 0, card: 640, player: 760, hotkey: 560 };
function computeClip(args) {
  return page.evaluate(({ kind, vw, vh, aspect, minW, input }) => {
    const R = (el) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return r.width && r.height ? { l: r.left, t: r.top, r: r.right, b: r.bottom } : null;
    };
    const U = (list) => {
      const l = list.filter(Boolean);
      return l.length ? { l: Math.min(...l.map((x) => x.l)), t: Math.min(...l.map((x) => x.t)), r: Math.max(...l.map((x) => x.r)), b: Math.max(...l.map((x) => x.b)) } : null;
    };
    const chatEl = document.querySelector("#chatroom-messages");
    const chat = R(chatEl);
    const rows = [...(chatEl?.querySelectorAll("[data-index]") || [])].filter((r) => R(r));
    const inputBox = R(document.querySelector(input)?.parentElement);
    const band = (t, b) => (chat ? { l: chat.l, r: chat.r, t, b } : null);
    const lowerChat = () => band(Math.max(chat?.t ?? 0, (inputBox?.t ?? chat?.b ?? vh) - 330), (inputBox?.b ?? chat?.b ?? vh) + 10);
    const around = (list, pad) => { const u = U(list.map(R)); return u && chat ? band(u.t - pad, u.b + pad) : null; };
    // the newest consecutive rows (that match) whose height still fits one chat-width 16:10 crop
    const fit = (match) => {
      const maxH = (chat.r - chat.l) / aspect - 14;
      const picked = [];
      for (let i = rows.length - 1; i >= 0; i -= 1) {
        const u = U([...picked, rows[i]].map(R));
        if (u.b - u.t > maxH) break;
        picked.unshift(rows[i]);
      }
      const hit = picked.filter(match);
      return hit.length ? U(hit.map(R)) : null;
    };
    let box = null, chatOnly = false;
    if (kind === "header") {
      const avatar = [...document.querySelectorAll("img[data-km-demo]")].find((i) => !i.closest("#chatroom-messages"));
      box = U([R(document.querySelector("[data-km-title]")), R(document.querySelector("[data-kickmod-counter]")), R(document.querySelector('[data-km-viewers="1"]')), R(avatar)]);
    } else if (kind === "notices") {
      box = around([...document.querySelectorAll("#chatroom-messages [data-index] > div > .rounded.bg-surface-bg-highest")], 80);
    } else if (kind === "input") {
      box = inputBox && chat ? band(inputBox.t - 230, inputBox.b + 16) : null;
    } else if (kind === "pause") {
      box = U([lowerChat(), R(document.querySelector("[data-kickmod-paused]"))]);
    } else if (kind === "flow") {
      box = lowerChat();
    } else if (kind === "badges" && chat) {
      // strictly the chat column: only the newest rows, no player
      const u = fit((r) => r.querySelector(".kickmod-user-badge"));
      box = u && band(u.t - 4, u.b + 4);
      chatOnly = true;
    } else if (kind === "roles" && chat) {
      const u = fit((r) => r.querySelector('[data-km-role], [data-testid^="identity-badge-"]'));
      box = u && band(u.t - 4, u.b + 4);
      chatOnly = true;
    } else if (kind === "card") {
      box = U([R(document.querySelector("[data-km-card]")), lowerChat()]);
    } else if (kind === "player") {
      const v = R(document.querySelector("video"));
      const vol = R(document.querySelector("[data-kickmod-volume]"));
      const base = v && { l: v.l + (v.r - v.l) * 0.12, r: v.l + (v.r - v.l) * 0.88, t: v.t + (v.b - v.t) * 0.3, b: v.b };
      box = U([base, vol]);
    } else if (kind === "hotkey") {
      const note = R(document.querySelector("[data-kickmod-hotkey]"));
      box = U([note, chat && { l: chat.l, r: chat.r, t: chat.t, b: chat.t + 420 }]);
    }
    if (!box && chat && (kind === "badges" || kind === "roles")) { box = lowerChat(); chatOnly = true; }
    box ||= { l: 0, t: 0, r: vw, b: vh };
    // pad, grow to 16:10 (never narrower than the minimum), centre, keep inside the viewport
    const pad = chatOnly ? 0 : 16;
    const w = box.r - box.l + pad * 2, h = box.b - box.t + pad * 2;
    let cw = chatOnly ? Math.max(chat.r - chat.l, h * aspect) : Math.max(minW, w, h * aspect);
    cw = Math.min(cw, vw, vh * aspect);
    const ch = cw / aspect;
    const cx = (box.l + box.r) / 2, cy = (box.t + box.b) / 2;
    const x = Math.min(Math.max(0, cx - cw / 2), vw - cw);
    const y = Math.min(Math.max(0, cy - ch / 2), vh - ch);
    return { x, y, width: cw, height: ch };
  }, args);
}
async function shoot(n, note, kind) {
  const file = path.join(OUT, `${String(n).padStart(2, "0")}.webp`);
  await prepare(String(164 + (n - 1) * 2)); // 164 on shot 1, creeping up to 182 on shot 10
  await sleep(120);
  const c = await computeClip({ kind, vw: VIEWPORT.width, vh: VIEWPORT.height, aspect: ASPECT, minW: MIN_WIDTH[kind] ?? 560, input: INPUT });
  // whole pixels, strictly inside the viewport: page.screenshot throws on anything outside
  const x = Math.max(0, Math.floor(c.x)), y = Math.max(0, Math.floor(c.y));
  const width = Math.max(100, Math.min(Math.floor(c.width), VIEWPORT.width - x));
  const height = Math.max(62, Math.min(Math.round(width / ASPECT), VIEWPORT.height - y));
  const png = await page.screenshot({ type: "png", animations: "allow", clip: { x, y, width, height } });
  // sharp drops all metadata (EXIF/ICC/XMP) unless withMetadata() is called
  await sharp(png).webp({ quality: 90, effort: 6 }).toFile(file);
  shots.push(file);
  console.log(`  ${String(n).padStart(2, "0")}.webp  ${note}  [${width}x${height} @ ${x},${y}]`);
}
const dispatchBan = (kind, by, user, extra = {}) =>
  page.evaluate(
    ({ kind, by, user, extra }) => {
      const sock = new WebSocket("wss://ws-us2.pusher.com/app/32cbd69e4b950bf97679?protocol=7&client=js&version=8.4.0");
      const lifted = kind === "unban" || kind === "remove_timeout";
      const data = {
        id: String(Math.random()),
        user: { id: 1, username: user, slug: user },
        [lifted ? "unbanned_by" : "banned_by"]: { id: 2, username: by, slug: by },
        permanent: kind === "ban" || kind === "unban",
        ...extra
      };
      const event = lifted ? "App\\Events\\UserUnbannedEvent" : "App\\Events\\UserBannedEvent";
      sock.dispatchEvent(new MessageEvent("message", { data: JSON.stringify({ event, data: JSON.stringify(data) }) }));
      setTimeout(() => sock.close(), 100);
    },
    { kind, by, user, extra }
  );
// the notices are Kick's own rows: switching the feed off takes them out again
const clearNotices = () =>
  page.evaluate(async () => {
    const root = document.documentElement;
    if (root.hasAttribute("data-km-modlog")) {
      root.removeAttribute("data-km-modlog");
      await new Promise((resolve) => setTimeout(resolve, 100));
      root.setAttribute("data-km-modlog", "");
    }
  });
const withFakeModActions = (on) =>
  page.evaluate(
    ([on, chat]) => {
      document.querySelector("[data-km-fake-mod]")?.remove();
      if (on) {
        const d = document.createElement("div");
        d.setAttribute("data-km-fake-mod", "");
        d.setAttribute("style", "--chatroom-mod-actions-display:none;display:none");
        document.querySelector(chat)?.appendChild(d);
      }
    },
    [on, CHAT]
  );
const settingsTab = async (hash) => {
  const tab = await context.newPage();
  await tab.setViewportSize(VIEWPORT);
  await tab.goto(`chrome-extension://${extId}/popup/popup.html${hash || ""}`);
  return tab;
};

console.log(`Capturing https://kick.com/${CHANNEL} -> ${path.relative(ROOT, OUT)}`);

// 01 analytics: the ban/timeout badge under Follow (fed by an open statistics tab for the channel)
// the worker answers the counter's question itself: realistic numbers, no statistics tab needed
await worker.evaluate(() => {
  // eslint-disable-next-line no-global-assign
  channelCounts = async () => ({ found: true, bans: 14, timeouts: 38 });
});
await page.bringToFront();
await sleep(3800); // the counter polls every 3 s
// if the page's own statistics never connected (quiet chat), paint the badge by hand so the shot is not empty
if (!(await page.locator("[data-kickmod-counter]").count())) {
  await page.evaluate(() => {
    const follow = document.querySelector('[data-testid="follow-button"], [data-testid="unfollow-button"]');
    if (!follow) return;
    const host = document.createElement("span");
    host.setAttribute("data-kickmod-counter", "");
    host.style.cssText = `position:absolute;z-index:5;pointer-events:none;top:${follow.offsetTop + follow.offsetHeight + 4}px;left:${follow.offsetLeft + follow.offsetWidth}px;transform:translateX(-100%)`;
    const root = host.attachShadow({ mode: "open" });
    root.innerHTML = `<style>span{display:block;white-space:nowrap;padding:2px 10px;font:600 11px/16px -apple-system,"Segoe UI",sans-serif;color:#f4f6f8;background:#1b2026;border:1px solid rgba(83,252,24,.3);border-radius:9999px}</style><span>Bans: 14 · Timeouts: 38</span>`;
    follow.parentElement.style.position ||= "relative";
    follow.parentElement.appendChild(host);
  });
}
await shoot(1, "live ban/timeout counter on the channel header", "header");

// 02 public mod notices inline
await dispatchBan("ban", "mod_helper", "kick_user");
await sleep(700);
await dispatchBan("timeout", "Meiweif", "spam_bot", { permanent: false, duration: 10 });
await sleep(700);
await dispatchBan("unban", "mod_helper", "username");
await sleep(1400);
await shoot(2, "inline ban / timeout / unban rows", "notices");

// 03 moderator typing indicator in the empty message box
await withFakeModActions(true);
await page.locator(INPUT).first().scrollIntoViewIfNeeded().catch(() => {});
await sleep(5500); // typing list is polled every 4 s
await page.locator(INPUT).first().hover().catch(() => {});
await shoot(3, "'mod_helper is typing…' in the message box", "input");
await withFakeModActions(false);

// 04 Alt-key pause: hold Alt over the chat
await clearNotices();
await page.mouse.move(VIEWPORT.width - 200, VIEWPORT.height / 2);
await page.keyboard.down("Alt");
await sleep(2500);
await shoot(4, "chat frozen while Alt is held", "pause");
await page.keyboard.up("Alt");
await sleep(1500);

// 05 smooth scroll tuned: enable it and capture the chat mid-flow
await setStore({ "kickmod:smooth": true });
await page.mouse.move(VIEWPORT.width / 2, VIEWPORT.height / 2);
await sleep(2500);
await shoot(5, "smooth chat scrolling enabled", "flow");

// 06 badges + animated nicknames: the mocked badge server says every chatter runs KickMod, so the
// extension itself draws the K tier badges and the Aurora / Ember / Tide ... name effects on real rows
await setStore({ "kickmod:badgeShowOthers": true });
await sleep(3000);
await shoot(6, "K badges + animated nickname effects", "badges");

// 07 role frames: real role badges on the newest rows; KickMod's own highlighter draws the frames
await setStore({ "kickmod:highlight": { broadcaster: true, moderator: true, vip: true, og: true, staff: true } });
await page.evaluate((chatSel) => {
  const chat = document.querySelector(chatSel);
  const cw = chat.getBoundingClientRect().width, maxH = cw / 1.6 - 18;
  const rows = [...chat.querySelectorAll("[data-index]")].filter((r) => r.getBoundingClientRect().height > 0);
  const picked = [];
  let top = Infinity, bottom = 0;
  for (let i = rows.length - 1; i >= 0; i -= 1) {
    const r = rows[i].getBoundingClientRect();
    if (Math.max(bottom, r.bottom) - Math.min(top, r.top) > maxH) break;
    top = Math.min(top, r.top); bottom = Math.max(bottom, r.bottom);
    picked.unshift(rows[i]);
  }
  const roles = [
    ["subscriber", "#53FC18", "M10 1.7l2.5 5.1 5.6.8-4 4 .9 5.6-5-2.7-5 2.7.9-5.6-4-4 5.6-.8z"],
    ["moderator", "#00aeff", "M15.5 2.5l2 2-9 9-2.2-.2-.2-2.2zM4 14.5l-2 2 1.5 1.5 2-2z"],
    ["vip", "#ffaf00", "M10 2l7 6-7 10L3 8z"],
    ["broadcaster", "#e838d0", "M3 5h10v10H3zM14 8l4-2.5v9L14 12z"],
    ["og", "#00fff2", "M10 2a8 8 0 100 16 8 8 0 000-16zm0 4a4 4 0 110 8 4 4 0 010-8z"]
  ];
  picked.slice(-5).forEach((row, i) => {
    const btn = row.querySelector("button.font-bold[title]");
    if (!btn) return;
    row.querySelectorAll("[data-km-fake]").forEach((x) => x.remove());
    const [id, color, d] = roles[i % roles.length];
    const badge = document.createElement("span");
    badge.setAttribute("data-testid", `identity-badge-${id}`);
    badge.setAttribute("data-km-fake", "");
    badge.className = "inline-flex align-middle mr-1";
    badge.innerHTML = `<svg viewBox="0 0 20 20" width="16" height="16" class="inline-block h-4 w-4"><path fill="${color}" d="${d}"/></svg>`;
    btn.before(badge);
  });
}, CHAT);
await sleep(1600);
await shoot(7, "role-coloured message frames", "roles");

// 08 user card with moderator tools. KickMod's quick-timeout presets, default ban reason and history are
// settings of the extension acting on Kick's own mod icons (a viewer without mod rights never sees them),
// so this card is staged in KickMod's look instead of opening a real viewer's profile.
await page.evaluate((avatar) => {
  document.querySelector("[data-km-card]")?.remove();
  const chat = document.querySelector("#chatroom-messages").getBoundingClientRect();
  const card = document.createElement("div");
  card.setAttribute("data-km-card", "");
  const K = '<svg viewBox="0 0 18 18" width="14" height="14" style="display:block;fill:#0b0e11"><path d="M5 4h2.8v3.6L11 4h3.3l-4.2 4.7 4.4 5.3h-3.4l-3.3-4.2v4.2H5z"/></svg>';
  const chip = (t, c) => `<span style="padding:2px 8px;border-radius:99px;font-size:11px;font-weight:700;color:${c};border:1px solid ${c}55;background:${c}18">${t}</span>`;
  const stat = (n, l, c) => `<div style="flex:1;padding:8px 6px;border-radius:10px;background:#14181c;border:1px solid #222a30;text-align:center"><div style="font-size:18px;font-weight:800;color:${c}">${n}</div><div style="font-size:10.5px;color:#8b98a3">${l}</div></div>`;
  const hist = (icon, text, who) => `<div style="display:flex;gap:8px;padding:6px 0;border-top:1px solid #1c2227;font-size:12px;color:#c9d3da"><span>${icon}</span><span style="flex:1">${text}</span><span style="color:#6f7d88">${who}</span></div>`;
  const q = (t, on) => `<span style="flex:1;text-align:center;padding:6px 0;border-radius:8px;font-size:12px;font-weight:700;${on ? "background:#53fc18;color:#0b0e11;box-shadow:0 0 14px rgba(83,252,24,.45)" : "background:#14181c;color:#d5dde3;border:1px solid #2a3239"}">${t}</span>`;
  card.style.cssText = `position:fixed;z-index:2147483000;width:330px;left:${Math.max(12, chat.left - 330 - 14)}px;bottom:${Math.max(12, innerHeight - chat.bottom + 90)}px;padding:14px;border-radius:16px;background:#0d1012;border:1px solid rgba(83,252,24,.4);box-shadow:0 24px 70px rgba(0,0,0,.7),0 0 0 1px rgba(83,252,24,.1);font:13px/1.35 -apple-system,"Segoe UI",sans-serif;color:#eef3f6`;
  card.innerHTML = `
    <div style="display:flex;gap:10px;align-items:center">
      <img src="${avatar}" style="width:42px;height:42px;border-radius:50%;object-fit:cover;border:2px solid #53fc18">
      <div style="flex:1"><div style="display:flex;gap:6px;align-items:center;font-weight:800;font-size:15px"><span style="display:inline-grid;place-items:center;width:16px;height:16px;border-radius:22%;background:linear-gradient(135deg,#8dff4f,#19d9c3)">${K}</span>kairo_gg</div>
      <div style="display:flex;gap:5px;margin-top:5px">${chip("VIP", "#ffaf00")}${chip("Sub · 8 mo", "#53fc18")}${chip("Pulse", "#19d9c3")}</div></div>
    </div>
    <div style="display:flex;gap:8px;margin:12px 0 6px">${stat("128", "Messages", "#eef3f6")}${stat("2", "Timeouts", "#ffb020")}${stat("0", "Bans", "#53fc18")}</div>
    <div style="font-size:10.5px;letter-spacing:.08em;color:#6f7d88;margin:8px 0 2px">HISTORY</div>
    ${hist("⏳", "Timed out · 10 min", "mod_helper · 3 d")}${hist("⏳", "Timed out · 1 min", "Meiweif · 2 w")}
    <div style="font-size:10.5px;letter-spacing:.08em;color:#6f7d88;margin:10px 0 6px">QUICK TIMEOUT</div>
    <div style="display:flex;gap:6px">${q("1m")}${q("5m")}${q("10m", true)}${q("1h")}${q("1d")}</div>
    <div style="display:flex;gap:8px;align-items:center;margin-top:10px"><span style="padding:7px 14px;border-radius:8px;font-weight:800;font-size:12.5px;background:#ff4d5e;color:#fff">Ban</span><span style="font-size:11.5px;color:#8b98a3">Default reason: <b style="color:#d5dde3">Spam</b></span></div>`;
  document.body.appendChild(card);
}, PLACEHOLDER_AVATAR);
await sleep(600);
await shoot(8, "user card with KickMod moderator tools", "card");

// 09 player: the card must be gone first, then hover for the KickMod controls and Shift + wheel for volume
await page.evaluate(() => document.querySelectorAll('[data-km-card], [role="dialog"]').forEach((e) => e.remove()));
await page.keyboard.press("Escape");
await sleep(500);
const video = page.locator("video").first();
const box = await video.boundingBox().catch(() => null);
if (box) {
  await page.evaluate(() => { const v = document.querySelector("video"); if (v) v.volume = 0.7; });
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await sleep(800);
  await page.keyboard.down("Shift");
  await page.mouse.wheel(0, -100);
  await page.keyboard.up("Shift");
  await sleep(150);
}
await shoot(9, "player controls + volume overlay", "player");
await sleep(2200);

// 10 hotkeys + declutter: bind keys, hide clutter, then press one to show the corner note
await setStore({
  "kickmod:hotkeys": { smooth: "Alt+S", "hide:quickEmotes": "Alt+E" },
  "kickmod:featureNames": { smooth: "Smooth chat", "hide:quickEmotes": "Hide quick emotes" },
  "kickmod:hide": { pinnedBanner: true, connecting: true, quickEmotes: true, followersOnly: true }
});
await page.reload({ waitUntil: "domcontentloaded" });
await page.waitForSelector(`${CHAT} [data-index]`, { timeout: 60000 });
await page.mouse.move(VIEWPORT.width / 2, VIEWPORT.height / 2);
await sleep(3500);
await page.keyboard.press("Alt+S");
await sleep(350);
await shoot(10, "custom hotkey note + decluttered chat", "hotkey");

console.log(`\nDone: ${shots.length} files in ${OUT}`);
if (process.env.KEEP_OPEN) await new Promise(() => {});
await context.close();
await fs.rm(profile, { recursive: true, force: true }).catch(() => {});
