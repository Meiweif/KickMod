/*
 * Step 2 of the promo video: title cards, captions, rounded frames and crossfades around the clips of
 * record.mjs. Writes kickmod-promo.mp4 (1920x1080, 60 fps, H.264, no sound). Needs ffmpeg on PATH;
 * Inter comes from Google Fonts.
 *
 *   node scripts/promo-video/compose.mjs
 *
 * With --lang=ja (a folder name of video-locales.mjs) it uses clips/ja/ and writes
 * ja/kickmod-promo-final.mp4 with beat.mp3 already mixed in. --stills keeps a frame of each scene.
 */
import { chromium } from "playwright";
import fs from "node:fs/promises";
import { execFileSync } from "node:child_process";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { videoLocale } from "./video-locales.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..", "..");
const { version } = JSON.parse(await fs.readFile(path.join(ROOT, "manifest.json"), "utf8"));
const ICON = pathToFileURL(path.join(ROOT, "icons", "icon128.png")).href;
const LANG_NAME = process.argv.find((arg) => arg.startsWith("--lang="))?.slice(7);
const T = LANG_NAME ? videoLocale(LANG_NAME) : null;
const CLIPS = path.join(HERE, "clips", LANG_NAME || "");
const OUT = T ? path.join(HERE, LANG_NAME, "kickmod-promo-final.mp4") : path.join(HERE, "kickmod-promo.mp4");
const BEAT = path.join(HERE, "beat.mp3");
const FPS = 60;
const CARD = 3.6; // the outro
// the intro opens on the finished title card: its reveal (the first 1.9 s) is skipped, the card holds
const INTRO_FROM = 1.9;
const INTRO = 1.2 + 0.5; // the hold, then the crossfade
const SCENE = 8.3; // as record.mjs
const FADE = 0.5;

// box: where the clip sits on the 1920x1080 picture
const SCENES = [
  {
    clip: "emotes",
    box: { x: 1068, y: 40, w: 720, h: 1000 },
    kicker: "7TV EMOTES &amp; EMOJIS",
    title: "7TV emotes,<br><em>right in chat</em>",
    points: ["Global &amp; channel 7TV sets", "Search by name, insert in one click", "4 rank badges next to names"]
  },
  {
    clip: "modfeed",
    box: { x: 1068, y: 40, w: 720, h: 1000 },
    kicker: "FOR VIEWERS &amp; MODS",
    title: "See bans &amp;<br><em>deleted messages</em>",
    points: ["Public moderation feed, switch it on in settings", "Deleted messages stay readable", "Hold Alt to pause the chat"],
    key: { label: "Alt", from: 4.3, to: 6.9 }
  },
  {
    clip: "analytics",
    box: { x: 224, y: 218, w: 1472, h: 828 },
    wide: true,
    kicker: "REAL-TIME ANALYTICS",
    title: "Live stream stats &amp; <em>moderation log</em>",
    points: ["Activity charts", "Top moderators", "Searchable session log"]
  },
  {
    clip: "popup",
    box: { x: 1150, y: 40, w: 566, h: 1000 },
    kicker: "PERSONALIZATION",
    title: "Make it<br><em>yours</em>",
    points: ["Search any setting", "Nickname colours &amp; glow effects", "4 rank badges, unlocked as you watch"]
  }
];

// the same four scenes with the banners' words; the boxes mirror for right to left
if (T) {
  const lines = (headline) => `${headline[0]}<br><em>${headline[1]}</em>`;
  const words = [
    { kicker: T.emotes.badge, title: lines(T.emotes.headline), points: [T.emotes.points[0], T.emotes.points[1], T.emotes.points[3]] },
    { kicker: T.modfeed.badge, title: lines(T.modfeed.headline), points: [T.optIn, T.modfeed.points[1], T.modfeed.points[3]] },
    { kicker: T.analytics.badge, title: `${T.analytics.headline[0]}${T.htmlLang === "ja" ? "" : " "}<em>${T.analytics.headline[1]}</em>`, points: T.short },
    { kicker: T.custom.badge, title: lines(T.custom.headline), points: [T.search, T.custom.points[1], T.custom.points[0]] }
  ];
  SCENES.forEach((scene, i) => {
    Object.assign(scene, words[i]);
    if (T.rtl) scene.box = { ...scene.box, x: 1920 - scene.box.x - scene.box.w };
  });
}
const FONT = T && { ja: "Noto Sans JP", "zh-CN": "Noto Sans SC", ar: "Noto Sans Arabic" }[T.htmlLang];

// other scripts: their font after Inter, no tightened letters; right to left swaps the physical sides
const LOCAL_STYLE = !T
  ? ""
  : `${FONT ? `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=${FONT.replace(/ /g, "+")}:wght@500;600;700;800&display=block">` : ""}
<style>
${FONT ? `body { font-family: Inter, "${FONT}", sans-serif; } h1, .line, .kicker { letter-spacing: 0; }` : ""}
h1 { font-size: 68px; } li { font-size: 29px; }
${T.rtl ? `
h1 { line-height: 1.35; }
.copy { left: auto; right: 130px; }
.wide { right: 224px; }
.wide ul { right: auto; left: 0; }
.key { left: auto; right: 130px; }
strong, .pill, .site { direction: ltr; }` : ""}
</style>`;

const BASE = `<!doctype html><meta charset="utf-8">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@500;600;700;800&display=block">
<style>
* { box-sizing: border-box; margin: 0; padding: 0; }
body { width: 1920px; height: 1080px; overflow: hidden; position: relative; font-family: Inter, sans-serif; color: #fff; -webkit-font-smoothing: antialiased; }
.bg {
  background:
    radial-gradient(900px 700px at var(--gx, 72%) 48%, rgba(83, 252, 24, 0.15), transparent 70%),
    radial-gradient(760px 520px at 2% 104%, rgba(83, 252, 24, 0.08), transparent 72%),
    linear-gradient(rgba(255, 255, 255, 0.022) 1px, transparent 1px) 0 0 / 48px 48px,
    linear-gradient(90deg, rgba(255, 255, 255, 0.022) 1px, transparent 1px) 0 0 / 48px 48px,
    #090c0e;
}
em { font-style: normal; color: #53fc18; }
h1, p, span, strong, li { will-change: transform; }
.shadow, .edge { position: absolute; border-radius: 22px; }
.shadow { background: #0b0e11; box-shadow: 0 40px 100px rgba(0, 0, 0, 0.65), 0 0 90px rgba(83, 252, 24, 0.1); }
.edge { border: 2px solid rgba(255, 255, 255, 0.13); }
.copy { position: absolute; left: 130px; top: 0; height: 1080px; width: 860px; display: flex; flex-direction: column; justify-content: center; }
.kicker { align-self: flex-start; padding: 9px 19px; border-radius: 999px; border: 1.5px solid rgba(83, 252, 24, 0.42); background: rgba(83, 252, 24, 0.12); color: #53fc18; font-size: 22px; font-weight: 700; letter-spacing: 0.09em; }
h1 { margin-top: 34px; font-size: 76px; line-height: 1.14; font-weight: 800; letter-spacing: -0.03em; }
ul { list-style: none; margin-top: 52px; display: grid; gap: 28px; }
li { display: flex; align-items: center; gap: 18px; font-size: 31px; font-weight: 600; color: #e4e9ee; white-space: nowrap; }
li::before { content: ""; flex: none; width: 13px; height: 13px; border-radius: 50%; background: #53fc18; box-shadow: 0 0 16px #53fc18; }
.wide { left: 224px; width: 1472px; height: 218px; display: block; padding-top: 38px; }
.wide .kicker { display: inline-block; font-size: 18px; padding: 6px 15px; }
.wide h1 { margin-top: 12px; font-size: 52px; white-space: nowrap; }
.wide ul { position: absolute; right: 0; top: 40px; display: flex; gap: 34px; margin: 0; }
.wide li { font-size: 22px; gap: 11px; }
.wide li::before { width: 10px; height: 10px; }
.key { position: absolute; display: flex; align-items: center; gap: 18px; left: 130px; bottom: 80px; font-size: 28px; font-weight: 600; color: #e4e9ee; }
.key b { padding: 18px 34px; border-radius: 16px; border: 2px solid #53fc18; border-bottom-width: 7px; background: #12181c; color: #53fc18; font-size: 34px; box-shadow: 0 0 40px rgba(83, 252, 24, 0.35); }
.card { display: flex; flex-direction: column; align-items: center; justify-content: center; --gx: 50%; }
.brand { display: flex; align-items: center; gap: 46px; }
.brand img { width: 232px; height: 232px; margin: -11px; clip-path: inset(11px round 47px); }
strong { display: block; font-size: 148px; line-height: 1.05; font-weight: 800; letter-spacing: -0.035em; }
strong i { font-style: normal; background: linear-gradient(135deg, #53fc18, #22c55e); -webkit-background-clip: text; background-clip: text; color: transparent; }
.pill { display: inline-block; margin-top: 12px; padding: 7px 24px; border-radius: 999px; border: 2px solid rgba(83, 252, 24, 0.42); background: rgba(83, 252, 24, 0.1); color: #53fc18; font-size: 30px; font-weight: 700; }
.line { margin-top: 78px; font-size: 52px; font-weight: 700; letter-spacing: -0.015em; }
.site { margin-top: 44px; padding: 16px 44px; border-radius: 999px; border: 2px solid rgba(255, 255, 255, 0.12); background: rgba(255, 255, 255, 0.045); font-size: 40px; font-weight: 700; color: #53fc18; }
@keyframes rise { from { opacity: 0; transform: translateY(46px); } to { opacity: 1; transform: none; } }
@keyframes pop { from { opacity: 0; transform: scale(0.82); } to { opacity: 1; transform: none; } }
@keyframes breathe { from { opacity: 0.35; transform: scale(0.85); } to { opacity: 1; transform: scale(1.12); } }
.halo { position: absolute; width: 1300px; height: 900px; left: 310px; top: 90px; background: radial-gradient(closest-side, rgba(83, 252, 24, 0.13), transparent); animation: breathe 3.6s ease-in-out both; }
.card .brand img { animation: pop 0.9s cubic-bezier(0.16, 1, 0.3, 1) both; }
.card .brand div { animation: rise 0.9s cubic-bezier(0.16, 1, 0.3, 1) 0.18s both; }
.card .line { animation: rise 0.9s cubic-bezier(0.16, 1, 0.3, 1) 0.55s both; }
.card .site { animation: rise 0.9s cubic-bezier(0.16, 1, 0.3, 1) 0.9s both; }
</style>${LOCAL_STYLE}${T ? `<script>document.documentElement.lang = "${T.htmlLang}"; document.documentElement.dir = "${T.rtl ? "rtl" : "ltr"}";</script>` : ""}`;

const card = (inner) => `${BASE}<body class="bg card"><div class="halo"></div>
<div class="brand"><img src="${ICON}" alt=""><div><strong>Kick<i>Mod</i></strong><span class="pill">v${version}</span></div></div>
${inner}</body>`;
const gap = T?.htmlLang === "ja" ? "" : " ";
const tagline = T ? `${T.hero.headline[0]}${gap}<em>${T.hero.headline[1]}</em>` : "All-in-One Chat &amp; Mod Suite <em>for Kick</em>";
const available = T ? T.outro : "Available for Chrome, Edge, Opera &amp; Firefox";
const CARDS = {
  intro: card(`<p class="line">${tagline}</p>`),
  outro: card(`<p class="line">${available}</p><p class="site">kickmod.dev</p>`)
};

const rect = ({ x, y, w, h }) => `left:${x}px;top:${y}px;width:${w}px;height:${h}px`;

const work = await fs.mkdtemp(path.join(os.tmpdir(), "kickmod-compose-"));
const ffmpeg = (args) => execFileSync("ffmpeg", ["-y", "-v", "error", ...args], { stdio: ["ignore", "inherit", "inherit"] });
// every segment is encoded the same way, in BT.709
const H264 = ["-r", String(FPS), "-c:v", "libx264", "-pix_fmt", "yuv420p", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv"];
const TO_YUV = "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p";

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  async function show(html) {
    const file = path.join(work, "page.html");
    await fs.writeFile(file, html);
    await page.goto(pathToFileURL(file).href, { waitUntil: "networkidle" });
    await page.evaluate(async () => {
      await Promise.all([...document.images].map((img) => img.decode()));
      if (document.body.innerText.trim()) {
        const faces = await document.fonts.load("800 40px Inter");
        if (!faces.length) throw new Error("Inter did not load");
      }
      await document.fonts.ready;
    });
    // longer languages: smaller text until every line has room
    await page.evaluate(() => {
      const shrink = (selector, floor, outside) => {
        const items = [...document.querySelectorAll(selector)];
        for (let size = items.length && parseFloat(getComputedStyle(items[0]).fontSize); size > floor && items.some(outside); ) {
          size -= 1;
          items.forEach((el) => (el.style.fontSize = `${size}px`));
        }
      };
      const copy = document.querySelector(".copy");
      if (copy) {
        const out = (el) => {
          const r = el.getBoundingClientRect();
          const c = copy.getBoundingClientRect();
          return r.right > c.right + 1 || r.left < c.left - 1 || el.scrollWidth > el.clientWidth + 1;
        };
        const list = copy.querySelector("ul");
        if (copy.classList.contains("wide")) {
          const heading = copy.querySelector("h1");
          shrink("h1", 36, out);
          // the points share the top row with the headline's badge
          shrink(".wide li", 16, () => list.getBoundingClientRect().width > 1472 - copy.querySelector(".kicker").offsetWidth - 40 || list.getBoundingClientRect().bottom > heading.getBoundingClientRect().top);
        } else {
          // a headline is two lines: a wrapped third one is as bad as an overflow
          shrink("h1", 44, (el) => out(el) || el.getBoundingClientRect().height > parseFloat(getComputedStyle(el).lineHeight) * 2 + 2);
          shrink("li", 21, out);
        }
      }
      shrink(".card .line", 30, (el) => el.getBoundingClientRect().width > 1720 || el.getBoundingClientRect().height > 110);
    });
  }
  const still = async (name, html, options = {}) => {
    await show(html);
    const file = path.join(work, `${name}.png`);
    await page.screenshot({ path: file, ...options });
    return file;
  };

  // title cards, one screenshot per frame: their animations are set to each frame's time
  for (const [name, html] of Object.entries(CARDS)) {
    await show(html);
    await page.evaluate(() => document.getAnimations().forEach((animation) => animation.pause()));
    const folder = path.join(work, name);
    await fs.mkdir(folder);
    const [from, length] = name === "intro" ? [INTRO_FROM, INTRO] : [0, CARD];
    for (let frame = 0; frame < Math.round(length * FPS); frame++) {
      await page.evaluate((ms) => document.getAnimations().forEach((animation) => (animation.currentTime = ms)), from * 1000 + (frame * 1000) / FPS);
      await page.screenshot({ path: path.join(folder, `${String(frame).padStart(4, "0")}.png`) });
    }
    ffmpeg(["-framerate", String(FPS), "-i", path.join(folder, "%04d.png"), "-vf", TO_YUV, ...H264, "-crf", "12", path.join(work, `${name}.mp4`)]);
    console.log(`card ${name}`);
  }

  for (const scene of SCENES) {
    const { box, clip } = scene;
    const back = await still(`${clip}-back`, `${BASE}<body class="bg" style="--gx:${scene.wide ? "50%" : T?.rtl ? "26%" : "74%"}"><div class="shadow" style="${rect(box)}"></div></body>`);
    const edge = await still(`${clip}-edge`, `${BASE}<body><div class="edge" style="${rect(box)}"></div></body>`, { omitBackground: true });
    const copy = await still(
      `${clip}-copy`,
      `${BASE}<body><div class="copy${scene.wide ? " wide" : ""}"><span class="kicker">${scene.kicker}</span><h1>${scene.title}</h1><ul>${scene.points.map((point) => `<li>${point}</li>`).join("")}</ul></div></body>`,
      { omitBackground: true }
    );
    const wrong = await page.evaluate(() =>
      [...document.querySelectorAll("h1, li, .kicker")].filter((el) => {
        const r = el.getBoundingClientRect();
        const c = document.querySelector(".copy").getBoundingClientRect();
        return r.right > c.right + 1 || r.left < c.left - 1 || el.scrollWidth > el.clientWidth + 1;
      }).map((el) => el.textContent)
    );
    if (wrong.length) console.log(`${clip}: does not fit: ${wrong.join(" | ")}`);
    const mask = path.join(work, `${clip}-mask.png`);
    await page.setContent(`<body style="margin:0;background:#000"><div style="width:${box.w}px;height:${box.h}px;border-radius:22px;background:#fff"></div></body>`);
    await page.screenshot({ path: mask, clip: { x: 0, y: 0, width: box.w, height: box.h } });
    const inputs = ["-loop", "1", "-framerate", String(FPS), "-i", back, "-i", path.join(CLIPS, `${clip}.mp4`), "-loop", "1", "-framerate", String(FPS), "-i", mask, "-loop", "1", "-framerate", String(FPS), "-i", edge, "-loop", "1", "-framerate", String(FPS), "-i", copy];
    const graph = [
      `[0:v]format=rgb24[back]`,
      `[1:v]scale=${box.w}:${box.h}:flags=lanczos:in_color_matrix=bt601:in_range=tv,format=rgba[clip]`,
      `[2:v]format=gray[mask]`,
      `[clip][mask]alphamerge[round]`,
      `[back][round]overlay=${box.x}:${box.y}:format=rgb:shortest=1[a]`,
      `[a][3:v]overlay=format=rgb[b]`,
      // the words slide up and fade in
      `[4:v]format=rgba,fade=t=in:st=0.25:d=0.6:alpha=1[words]`,
      `[b][words]overlay=x=0:y='34*pow(1-min(max((t-0.25)/0.6,0),1),3)':format=rgb[c]`
    ];
    let last = "c";
    if (scene.key) {
      const key = await still(`${clip}-key`, `${BASE}<body><div class="key"><b>${scene.key.label}</b>${T ? T.held : "held down"}</div></body>`, { omitBackground: true });
      inputs.push("-loop", "1", "-framerate", String(FPS), "-i", key);
      graph.push(`[c][5:v]overlay=format=rgb:enable='between(t,${scene.key.from},${scene.key.to})'[d]`);
      last = "d";
    }
    graph.push(`[${last}]${TO_YUV}[out]`);
    ffmpeg([...inputs, "-filter_complex", graph.join(";"), "-map", "[out]", "-t", String(SCENE), ...H264, "-crf", "12", path.join(work, `${clip}.mp4`)]);
    console.log(`scene ${clip}`);
  }

  // crossfade the six segments into one film
  const parts = [["intro", INTRO], ...SCENES.map((scene) => [scene.clip, SCENE]), ["outro", CARD]];
  const graph = [];
  let label = "0:v";
  let length = parts[0][1];
  for (let i = 1; i < parts.length; i++) {
    graph.push(`[${label}][${i}:v]xfade=transition=fade:duration=${FADE}:offset=${(length - FADE).toFixed(3)}[x${i}]`);
    label = `x${i}`;
    length += parts[i][1] - FADE;
  }
  const silent = T ? path.join(work, "silent.mp4") : OUT;
  ffmpeg([
    ...parts.flatMap(([name]) => ["-i", path.join(work, `${name}.mp4`)]),
    "-filter_complex", graph.join(";"), "-map", `[${label}]`, ...H264,
    "-preset", "slow", "-b:v", "12M", "-maxrate", "18M", "-bufsize", "24M", "-profile:v", "high", "-movflags", "+faststart", silent
  ]);
  if (T) {
    // the same mix as the English final: the beat from 14 s, quiet, faded in and out
    const total = length.toFixed(3);
    await fs.mkdir(path.dirname(OUT), { recursive: true });
    ffmpeg([
      "-i", silent, "-ss", "00:00:14", "-i", BEAT,
      "-filter_complex", `[1:a]atrim=duration=${total},asetpts=PTS-STARTPTS,volume=0.35,afade=t=in:st=0:d=1.0,afade=t=out:st=${(length - 2.5).toFixed(3)}:d=2.5[a]`,
      "-map", "0:v", "-map", "[a]", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-ac", "2", "-t", total, "-shortest", "-movflags", "+faststart", OUT
    ]);
  }
  if (process.argv.includes("--stills")) {
    // one frame from the intro, each scene and the outro, to look over
    const times = [0, 6, 15, 22, 30, 35];
    for (const [i, time] of times.entries()) {
      ffmpeg(["-ss", String(time), "-i", OUT, "-frames:v", "1", "-vf", "scale=640:360", path.join(CLIPS, `still-${i}.png`)]);
    }
    ffmpeg([...times.flatMap((_, i) => ["-i", path.join(CLIPS, `still-${i}.png`)]), "-filter_complex", "xstack=inputs=6:layout=0_0|646_0|0_366|646_366|0_732|646_732:fill=magenta", "-frames:v", "1", path.join(CLIPS, "sheet.png")]);
  }
  console.log(`wrote ${OUT} (${length.toFixed(1)}s)`);
} finally {
  await browser.close();
  await fs.rm(work, { recursive: true, force: true }).catch(() => {});
}
