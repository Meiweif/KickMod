/*
 * Step 2 of the zooming Short (v2): as compose-shorts.mjs, with an eased camera that moves into the
 * part of the interface being used, and a different transition at each cut. Needs the clips and focus
 * points of record-shorts-v2.mjs, ffmpeg and beat.mp3. Writes kickmod-shorts-v2.mp4.
 *
 *   node scripts/promo-video/compose-shorts-v2.mjs
 */
import { chromium } from "playwright";
import fs from "node:fs/promises";
import { execFileSync } from "node:child_process";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..", "..");
const { version } = JSON.parse(await fs.readFile(path.join(ROOT, "manifest.json"), "utf8"));
const ICON = pathToFileURL(path.join(ROOT, "icons", "icon128.png")).href;
const OUT = path.join(HERE, "kickmod-shorts-v2.mp4");
const FPS = 60;
const CLIPS = path.join(HERE, "clips", "shorts-hd");
const FOCUS = JSON.parse(await fs.readFile(path.join(CLIPS, "focus.json"), "utf8"));
const BOX = { x: 40, y: 400, w: 910, h: 1180 }; // ends at x 950 and y 1580: inside the safe zone
const SAFE = { left: 0, top: 160, right: 950, bottom: 1580 };

// when each part begins, and how it gives way to the next
const BEATS = [0, 2.5, 6.5, 10.5, 14, 18, 21, 22.5];
const CUTS = [["zoomin", 0.35], ["smoothleft", 0.3], ["circleopen", 0.35], ["slideup", 0.3], ["fadewhite", 0.25], ["fadeblack", 0.4]];

// camera moves per clip: [from s, to s, zoom, focus point]; between them it holds
const at = (name, dx = 0, dy = 0) => ({ x: FOCUS[name].x + dx, y: FOCUS[name].y + dy });
const centre = { x: 0.5, y: 0.5 };
const SEGMENTS = [
  { card: "hook" },
  {
    clip: "emotes",
    title: "1. Native 7TV Emotes<br><em>&amp; Fast Picker</em>",
    // into the 7 button, across to the search box, up to the emote, back out to see it in the input
    moves: [[0.15, 0.8, 1.35, at("button")], [1.0, 1.5, 1.35, at("search")], [2.15, 2.65, 1.35, at("cell")], [3.05, 3.75, 1, centre]]
  },
  {
    clip: "feed",
    title: "2. Live Ban Feed<br><em>&amp; Deleted Messages</em>",
    note: "Switch the public feed on in settings",
    // first the whole deleted line with its "(Deleted)" (as close as it can be: 1.1x), then in on the
    // notices, anchored left (x 0.4 at 1.25x) where their lines start
    moves: [[0.25, 0.9, 1.1, { x: 0.49, y: FOCUS.moderation.y }], [1.8, 2.5, 1.25, { x: 0.4, y: FOCUS.moderation.y + 0.08 }]]
  },
  {
    clip: "pause",
    title: "3. Hold Alt<br><em>to Freeze Chat</em>",
    key: { from: 0.8, to: 3.4 },
    moves: [[0.8, 1.2, 1.3, { x: 0.385, y: FOCUS.paused.y }], [3.35, 3.8, 1, centre]]
  },
  {
    clip: "analytics",
    title: "4. Live Moderation<br><em>Analytics</em>",
    // one slow drift upwards while the page scrolls
    start: { z: 1, x: 0.5, y: 0.58 },
    moves: [[0, 4.3, 1.12, { x: 0.5, y: 0.42 }]]
  },
  {
    clip: "popup",
    title: "5. Rank Badges<br><em>&amp; Nickname Glow</em>",
    // the popup's text spans most of its width: 1.17x is as close as it gets without cutting the badges
    moves: [[0.1, 0.7, 1.17, { x: 0.5, y: 0.5 }], [1.45, 2.05, 1.17, at("glow")]]
  },
  { card: "outro" }
];
SEGMENTS.forEach((segment, i) => {
  const from = i ? BEATS[i] - CUTS[i - 1][1] / 2 : 0;
  const to = i < CUTS.length ? BEATS[i + 1] + CUTS[i][1] / 2 : BEATS[i + 1];
  segment.length = Number((to - from).toFixed(4));
});

/** ffmpeg expressions for an eased camera: the corners of the window the output is taken from. */
function camera({ start = { z: 1, x: 0.5, y: 0.5 }, moves }) {
  const track = (first, values) =>
    moves.reduce((expr, [from, to], i) => {
      const step = values[i] - (i ? values[i - 1] : first);
      if (Math.abs(step) < 1e-4) return expr;
      const p = `clip((on/${FPS}-${from})/${(to - from).toFixed(3)},0,1)`;
      // cubic ease in and out
      return `${expr}+(${step.toFixed(4)})*if(lt(${p},0.5),4*pow(${p},3),1-pow(2-2*${p},3)/2)`;
    }, String(first));
  const z = track(start.z, moves.map((m) => m[2]));
  const cx = track(start.x, moves.map((m) => m[3].x));
  const cy = track(start.y, moves.map((m) => m[3].y));
  // the window never leaves the picture
  const left = `clip((${cx})*W-W/(${z})/2,0,W-W/(${z}))`;
  const top = `clip((${cy})*H-H/(${z})/2,0,H-H/(${z}))`;
  const right = `${left}+W/(${z})`;
  const bottom = `${top}+H/(${z})`;
  const corners = { x0: left, y0: top, x1: right, y1: top, x2: left, y2: bottom, x3: right, y3: bottom };
  return `perspective=${Object.entries(corners).map(([k, v]) => `${k}='${v}'`).join(":")}:interpolation=cubic:sense=source:eval=frame`;
}

const BASE = `<!doctype html><meta charset="utf-8">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@500;600;700;800;900&display=block">
<style>
* { box-sizing: border-box; margin: 0; padding: 0; }
body { width: 1080px; height: 1920px; overflow: hidden; position: relative; font-family: Inter, sans-serif; color: #fff; -webkit-font-smoothing: antialiased; }
.bg {
  background:
    radial-gradient(760px 900px at 50% 50%, rgba(83, 252, 24, 0.16), transparent 72%),
    radial-gradient(560px 460px at 0% 102%, rgba(83, 252, 24, 0.08), transparent 72%),
    linear-gradient(rgba(255, 255, 255, 0.022) 1px, transparent 1px) 0 0 / 54px 54px,
    linear-gradient(90deg, rgba(255, 255, 255, 0.022) 1px, transparent 1px) 0 0 / 54px 54px,
    #090c0e;
}
em { font-style: normal; color: #53fc18; }
h1, p, span, strong, b { will-change: transform; }
.shadow, .edge { position: absolute; left: ${BOX.x}px; top: ${BOX.y}px; width: ${BOX.w}px; height: ${BOX.h}px; border-radius: 30px; }
.shadow { background: #0b0e11; box-shadow: 0 30px 90px rgba(0, 0, 0, 0.7), 0 0 80px rgba(83, 252, 24, 0.14); }
.edge { border: 3px solid rgba(255, 255, 255, 0.14); }
.top { position: absolute; left: ${BOX.x}px; width: ${BOX.w}px; top: 170px; height: 215px; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; }
.top h1 { font-size: 70px; line-height: 1.12; font-weight: 800; letter-spacing: -0.03em; white-space: nowrap; text-shadow: 0 4px 24px rgba(0, 0, 0, 0.6); }
.note, .key { position: absolute; left: ${BOX.x}px; width: ${BOX.w}px; display: flex; justify-content: center; }
.note span { padding: 12px 28px; border-radius: 999px; background: rgba(9, 12, 14, 0.94); border: 2px solid rgba(83, 252, 24, 0.5); font-size: 32px; font-weight: 700; color: #e4e9ee; }
/* a third line under a shorter headline block, clear of the card */
.top.short { height: 160px; top: 162px; }
.top.short h1 { font-size: 62px; }
.note, .key { top: 324px; height: 66px; align-items: center; }
.key { gap: 18px; font-size: 32px; font-weight: 700; color: #e4e9ee; }
.key b { padding: 4px 34px; border-radius: 14px; border: 3px solid #53fc18; border-bottom-width: 8px; background: #12181c; color: #53fc18; font-size: 36px; font-weight: 800; box-shadow: 0 0 44px rgba(83, 252, 24, 0.45); }
.card { position: absolute; left: 130px; width: 820px; top: 160px; height: 1420px; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; }
.brand { display: flex; align-items: center; gap: 30px; }
.brand img { width: 176px; height: 176px; margin: -8px; clip-path: inset(8px round 36px); }
strong { display: block; font-size: 112px; line-height: 1.05; font-weight: 800; letter-spacing: -0.035em; }
strong i { font-style: normal; background: linear-gradient(135deg, #53fc18, #22c55e); -webkit-background-clip: text; background-clip: text; color: transparent; }
.pill { display: inline-block; margin-top: 10px; padding: 6px 22px; border-radius: 999px; border: 2px solid rgba(83, 252, 24, 0.42); background: rgba(83, 252, 24, 0.1); color: #53fc18; font-size: 32px; font-weight: 700; }
.hook { margin-top: 110px; font-size: 108px; line-height: 1.1; font-weight: 900; letter-spacing: -0.035em; }
.free { margin-top: 100px; font-size: 62px; line-height: 1.25; font-weight: 800; letter-spacing: -0.02em; }
.site { margin-top: 56px; padding: 22px 56px; border-radius: 999px; background: #53fc18; color: #07110a; font-size: 58px; font-weight: 800; }
@keyframes breathe { from { transform: scale(0.9); opacity: 0.6; } to { transform: scale(1.12); opacity: 1; } }
@keyframes swell { from { transform: scale(1); } to { transform: scale(1.045); } }
.halo { position: absolute; width: 1400px; height: 1400px; left: -160px; top: 170px; background: radial-gradient(closest-side, rgba(83, 252, 24, 0.17), transparent); animation: breathe 2.6s ease-in-out both; }
.card.alive { animation: swell 2.7s linear both; }
</style>`;

const brand = `<div class="brand"><img src="${ICON}" alt=""><div><strong>Kick<i>Mod</i></strong><span class="pill">v${version}</span></div></div>`;
const CARDS = {
  // complete from the very first frame: only the glow and a slow zoom move
  hook: `<div class="halo"></div><div class="card alive">${brand}<h1 class="hook">5 Upgrades<br>Kick.com<br><em>Was Missing</em></h1></div>`,
  outro: `<div class="halo"></div><div class="card">${brand}<p class="free">Free on Chrome, Edge,<br>Opera &amp; Firefox</p><p class="site">kickmod.dev</p></div>`
};

const work = await fs.mkdtemp(path.join(os.tmpdir(), "kickmod-short-"));
const ffmpeg = (args) => execFileSync("ffmpeg", ["-y", "-v", "error", ...args], { stdio: ["ignore", "inherit", "inherit"] });
const H264 = ["-r", String(FPS), "-c:v", "libx264", "-pix_fmt", "yuv420p", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv"];
const TO_YUV = "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p";

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  async function show(html) {
    const file = path.join(work, "page.html");
    await fs.writeFile(file, `${BASE}${html}`);
    await page.goto(pathToFileURL(file).href, { waitUntil: "networkidle" });
    await page.evaluate(async () => {
      await Promise.all([...document.images].map((img) => img.decode()));
      if (document.body.innerText.trim() && !(await document.fonts.load("900 40px Inter")).length) throw new Error("Inter did not load");
      await document.fonts.ready;
    });
    const outside = await page.evaluate((safe) =>
      [...document.querySelectorAll("h1, .brand, .free, .site, .note span, .key b")]
        .filter((el) => {
          const r = el.getBoundingClientRect();
          return r.left < safe.left || r.top < safe.top || r.right > safe.right || r.bottom > safe.bottom;
        })
        .map((el) => el.textContent.trim().slice(0, 40)), SAFE);
    if (outside.length) console.log(`outside the safe zone: ${outside.join(" | ")}`);
  }
  const still = async (name, html) => {
    await show(html);
    const file = path.join(work, `${name}.png`);
    await page.screenshot({ path: file, omitBackground: true });
    return file;
  };

  const mask = path.join(work, "mask.png");
  await page.setContent(`<body style="margin:0;background:#000"><div style="width:${BOX.w}px;height:${BOX.h}px;border-radius:30px;background:#fff"></div></body>`);
  await page.screenshot({ path: mask, clip: { x: 0, y: 0, width: BOX.w, height: BOX.h } });
  const back = await still("back", `<body class="bg"><div class="shadow"></div></body>`);
  const edge = await still("edge", `<body><div class="edge"></div></body>`);

  const parts = [];
  for (const segment of SEGMENTS) {
    const name = segment.card || segment.clip;
    const out = path.join(work, `${name}.mp4`);
    parts.push({ out, length: segment.length });
    if (segment.card) {
      await show(`<body class="bg">${CARDS[name]}</body>`);
      await page.evaluate(() => document.getAnimations().forEach((animation) => animation.pause()));
      const folder = path.join(work, name);
      await fs.mkdir(folder);
      for (let frame = 0; frame < Math.round(segment.length * FPS); frame++) {
        await page.evaluate((ms) => document.getAnimations().forEach((animation) => (animation.currentTime = ms)), (frame * 1000) / FPS);
        await page.screenshot({ path: path.join(folder, `${String(frame).padStart(4, "0")}.png`) });
      }
      ffmpeg(["-framerate", String(FPS), "-i", path.join(folder, "%04d.png"), "-vf", TO_YUV, ...H264, "-crf", "12", out]);
      console.log(`card ${name}`);
      continue;
    }
    const loop = (file) => ["-loop", "1", "-framerate", String(FPS), "-i", file];
    const title = await still(`${name}-title`, `<body><div class="top${segment.note || segment.key ? " short" : ""}"><h1>${segment.title}</h1></div></body>`);
    const inputs = [...loop(back), "-i", path.join(CLIPS, `${name}.mp4`), ...loop(mask), ...loop(edge), ...loop(title)];
    const graph = [
      `[0:v]format=rgb24[back]`,
      // the camera moves on the full-resolution picture, then it is scaled to the card
      `[1:v]scale=in_color_matrix=bt601:in_range=tv,format=gbrp,${camera(segment)},scale=${BOX.w}:${BOX.h}:flags=lanczos,format=rgba[clip]`,
      `[2:v]format=gray[mask]`,
      `[clip][mask]alphamerge[round]`,
      `[back][round]overlay=${BOX.x}:${BOX.y}:format=rgb:shortest=1[a]`,
      `[a][3:v]overlay=format=rgb[b]`,
      // the headline drops into place
      `[4:v]format=rgba,fade=t=in:st=0.1:d=0.25:alpha=1[words]`,
      `[b][words]overlay=x=0:y='-46*pow(1-min(max((t-0.1)/0.35,0),1),3)':format=rgb[c]`
    ];
    let last = "c";
    let index = 5;
    for (const [html, when] of [
      [segment.note && `<body><div class="note"><span>${segment.note}</span></div></body>`, `between(t,0.4,${segment.length})`],
      [segment.key && `<body><div class="key"><b>Alt</b><span>held down</span></div></body>`, segment.key && `between(t,${segment.key.from},${segment.key.to})`]
    ]) {
      if (!html) continue;
      inputs.push(...loop(await still(`${name}-extra${index}`, html)));
      graph.push(`[${last}][${index}:v]overlay=format=rgb:enable='${when}'[e${index}]`);
      last = `e${index}`;
      index++;
    }
    graph.push(`[${last}]${TO_YUV}[out]`);
    ffmpeg([...inputs, "-filter_complex", graph.join(";"), "-map", "[out]", "-t", String(segment.length), ...H264, "-crf", "12", out]);
    console.log(`cut ${name}`);
  }

  const graph = [];
  let label = "0:v";
  let length = parts[0].length;
  for (let i = 1; i < parts.length; i++) {
    const [transition, fade] = CUTS[i - 1];
    graph.push(`[${label}][${i}:v]xfade=transition=${transition}:duration=${fade}:offset=${(length - fade).toFixed(4)}[x${i}]`);
    label = `x${i}`;
    length += parts[i].length - fade;
  }
  const silent = path.join(work, "silent.mp4");
  ffmpeg([...parts.flatMap(({ out }) => ["-i", out]), "-filter_complex", graph.join(";"), "-map", `[${label}]`, ...H264,
    "-preset", "slow", "-b:v", "12M", "-maxrate", "18M", "-bufsize", "24M", "-profile:v", "high", silent]);
  const total = length.toFixed(3);
  ffmpeg(["-i", silent, "-ss", "00:00:14", "-i", path.join(HERE, "beat.mp3"),
    "-filter_complex", `[1:a]atrim=duration=${total},asetpts=PTS-STARTPTS,volume=0.40,afade=t=in:st=0:d=0.5,afade=t=out:st=${(length - 1.5).toFixed(3)}:d=1.5[a]`,
    "-map", "0:v", "-map", "[a]", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-ac", "2", "-t", total, "-shortest", "-movflags", "+faststart", OUT]);
  console.log(`wrote ${OUT} (${total}s)`);
} finally {
  await browser.close();
  await fs.rm(work, { recursive: true, force: true }).catch(() => {});
}
