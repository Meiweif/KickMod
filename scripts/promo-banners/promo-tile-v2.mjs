/*
 * The alternative small promo tile, to compare with promo-tile.mjs: 440x280, opaque.
 *
 *   node scripts/promo-banners/promo-tile-v2.mjs
 *
 * Writes promo-tile-440x280-v2.html and .png beside this file. Inter comes from Google Fonts.
 */
import { chromium } from "playwright";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const { version } = JSON.parse(await fs.readFile(path.resolve(HERE, "..", "..", "manifest.json"), "utf8"));
const NAME = "promo-tile-440x280-v2";

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${NAME}</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@500;600;700;800&display=block">
<style>
* { box-sizing: border-box; margin: 0; padding: 0; }
body {
  width: 440px; height: 280px; overflow: hidden; position: relative;
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  font-family: Inter, "Segoe UI", system-ui, sans-serif; color: #fff;
  -webkit-font-smoothing: antialiased;
  /* the first tile's colour and glows; its grid at 0.032 softened to 0.0065 */
  background:
    radial-gradient(260px 180px at 50% 46%, rgba(83, 252, 24, 0.2), transparent 72%),
    radial-gradient(200px 130px at 0% 104%, rgba(83, 252, 24, 0.1), transparent 72%),
    linear-gradient(rgba(255, 255, 255, 0.0065) 1px, transparent 1px) 0 0 / 22px 22px,
    linear-gradient(90deg, rgba(255, 255, 255, 0.0065) 1px, transparent 1px) 0 0 / 22px 22px,
    #090c0e;
}
.brand { display: flex; align-items: center; gap: 16px; }
.mark { position: relative; width: 84px; height: 84px; }
/* 84px of visible tile: the file's faint dark square around it is clipped away */
.mark img { position: absolute; left: -4px; top: -4px; width: 92px; height: 92px; clip-path: inset(4.4px round 19px); }
strong { display: block; font-size: 50px; line-height: 1.08; font-weight: 800; letter-spacing: -0.03em; }
strong i {
  font-style: normal; padding-right: 0.04em;
  background: linear-gradient(135deg, #53fc18, #22c55e); -webkit-background-clip: text; background-clip: text;
  color: transparent; filter: drop-shadow(0 0 10px rgba(83, 252, 24, 0.35));
}
.pill {
  display: inline-block; margin: 7px 0 0 2px; padding: 2px 9px; border-radius: 999px;
  border: 1px solid rgba(83, 252, 24, 0.3); background: rgba(83, 252, 24, 0.07);
  color: #53fc18; font-size: 12px; font-weight: 600;
}
p {
  position: relative; margin-top: 30px; padding: 9px 18px; border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.09); background: rgba(255, 255, 255, 0.04);
  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.45);
  font-size: 15px; font-weight: 600; color: #f3f4f6; white-space: nowrap;
}
p b { color: #53fc18; margin: 0 4px; }
/* text on its own layer is smoothed in grey: coloured fringes would stay in the picture */
strong, .pill, p { will-change: transform; }
</style>
</head>
<body>
<div class="brand">
  <span class="mark"><img src="../../icons/icon128.png" alt=""></span>
  <div><strong>Kick<i>Mod</i></strong><span class="pill">v${version}</span></div>
</div>
<p>7TV Emotes <b>•</b> Mod Feed <b>•</b> Live Analytics</p>
</body>
</html>
`;

const file = path.join(HERE, `${NAME}.html`);
await fs.writeFile(file, html);
const browser = await chromium.launch();
try {
  const tab = await browser.newPage({ viewport: { width: 440, height: 280 }, deviceScaleFactor: 1 });
  await tab.goto(pathToFileURL(file).href, { waitUntil: "networkidle" });
  const inter = await tab.evaluate(async () => {
    await document.fonts.ready;
    await document.images[0].decode();
    const faces = await document.fonts.load("800 20px Inter");
    return faces.length > 0 && faces.every((face) => face.status === "loaded");
  });
  const png = path.join(HERE, `${NAME}.png`);
  await tab.screenshot({ path: png, omitBackground: false });
  const head = await fs.readFile(png);
  console.log(`${NAME}.png ${head.readUInt32BE(16)}x${head.readUInt32BE(20)}, ${head[24] * 3}-bit, colour type ${head[25]}${inter ? "" : " | Inter did not load"}`);
} finally {
  await browser.close();
}
