/*
 * Step 2 of the vertical Short: hook, captions, framed clips, slide transitions and the beat.
 * Writes kickmod-shorts.mp4 (1080x1920, 60 fps, about 22.5 s). Needs ffmpeg and beat.mp3.
 *
 *   node scripts/promo-video/compose-shorts.mjs
 *
 * Words and cards stay out of the top 160, bottom 340 and right 130 px, where Shorts draws its own.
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
const OUT = path.join(HERE, "kickmod-shorts.mp4");
const FPS = 60;
const FADE = 0.3;
const BOX = { x: 40, y: 400, w: 910, h: 1180 }; // ends at x 950 and y 1580: inside the safe zone
const SAFE = { left: 0, top: 160, right: 950, bottom: 1580 };

// each cut starts FADE/2 before its time and ends FADE/2 after, so the cuts land on the beat sheet
const SEGMENTS = [
  { card: "hook", length: 2.65 },
  { clip: "emotes", length: 4.3, title: "1. Native 7TV Emotes<br><em>&amp; Fast Picker</em>" },
  { clip: "feed", length: 4.3, title: "2. Live Ban Feed<br><em>&amp; Deleted Messages</em>", note: "Switch the public feed on in settings" },
  { clip: "pause", length: 3.8, title: "3. Hold Alt<br><em>to Freeze Chat</em>", key: { from: 0.8, to: 3.4 } },
  { clip: "analytics", length: 4.3, title: "4. Live Moderation<br><em>Analytics</em>" },
  { clip: "popup", length: 3.3, title: "5. Rank Badges<br><em>&amp; Nickname Glow</em>" },
  { card: "outro", length: 1.65 }
];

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
.card.alive { animation: swell 2.65s linear both; }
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
    const inputs = [...loop(back), "-i", path.join(HERE, "clips", "shorts", `${name}.mp4`), ...loop(mask), ...loop(edge), ...loop(title)];
    const graph = [
      `[0:v]format=rgb24[back]`,
      `[1:v]scale=${BOX.w}:${BOX.h}:flags=lanczos:in_color_matrix=bt601:in_range=tv,format=rgba[clip]`,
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
    // slides between the five cuts, fades into the first and into the end card
    const transition = i === 1 || i === parts.length - 1 ? "fade" : "slideleft";
    graph.push(`[${label}][${i}:v]xfade=transition=${transition}:duration=${FADE}:offset=${(length - FADE).toFixed(3)}[x${i}]`);
    label = `x${i}`;
    length += parts[i].length - FADE;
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
