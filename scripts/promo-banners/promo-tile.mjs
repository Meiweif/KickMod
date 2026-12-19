/*
 * The Chrome Web Store's small promo tile (440x280, opaque) in all eight languages.
 *
 *   node scripts/promo-banners/promo-tile.mjs
 *
 * Writes promo-tile-440x280.html and .png here (English) and in each language's folder. Only the
 * three words of the tagline differ. Inter and the Noto fonts come from Google Fonts.
 */
import { chromium } from "playwright";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const { version } = JSON.parse(await fs.readFile(path.resolve(HERE, "..", "..", "manifest.json"), "utf8"));
const NAME = "promo-tile-440x280";

const TILES = [
  { dir: "", lang: "en", tags: ["7TV Emotes", "Mod Feed", "Live Analytics"] },
  { dir: "ru", lang: "ru", tags: ["Смайлы 7TV", "Лента банов", "Аналитика"] },
  { dir: "tr", lang: "tr", tags: ["7TV İfadeleri", "Ban Akışı", "Canlı Analiz"] },
  { dir: "es", lang: "es", tags: ["Emotes 7TV", "Feed de Bans", "Analíticas"] },
  { dir: "pl", lang: "pl", tags: ["Emotki 7TV", "Kanał Banów", "Analityka"] },
  { dir: "ja", lang: "ja", font: "Noto Sans JP", tags: ["7TVエモート", "公開BAN通知", "ライブ分析"] },
  { dir: "zh_CN", lang: "zh-CN", font: "Noto Sans SC", tags: ["7TV 表情", "公开封禁", "实时分析"] },
  { dir: "ar", lang: "ar", font: "Noto Sans Arabic", rtl: true, tags: ["رموز 7TV", "سجل الحظر", "تحليلات مباشرة"] }
];

const page = ({ dir, lang, font, rtl, tags }) => {
  const up = dir ? "../" : "";
  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<title>${NAME}</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@500;600;700;800&display=block">
${font ? `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=${font.replace(/ /g, "+")}:wght@600&display=block">
` : ""}<style>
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
${font ? `<style>p { font-family: Inter, "${font}", sans-serif; line-height: 18px; }</style>` : ""}
</head>
<body>
<div class="brand">
  <span class="mark"><img src="${up}../../icons/icon128.png" alt=""></span>
  <div><strong>Kick<i>Mod</i></strong><span class="pill">v${version}</span></div>
</div>
<p${rtl ? ' dir="rtl"' : ""}>${tags.join(" <b>•</b> ")}</p>
</body>
</html>
`;
};

const browser = await chromium.launch();
try {
  const tab = await browser.newPage({ viewport: { width: 440, height: 280 }, deviceScaleFactor: 1 });
  for (const tile of TILES) {
    const folder = path.join(HERE, tile.dir);
    await fs.mkdir(folder, { recursive: true });
    const file = path.join(folder, `${NAME}.html`);
    await fs.writeFile(file, page(tile));
    await tab.goto(pathToFileURL(file).href, { waitUntil: "networkidle" });
    const result = await tab.evaluate(async (font) => {
      await document.fonts.ready;
      await document.images[0].decode();
      const line = document.querySelector("p");
      // a longer tagline gets smaller until the pill keeps a margin on both sides
      for (let size = 15; size > 12 && line.getBoundingClientRect().width > 408; ) {
        size -= 0.5;
        line.style.fontSize = `${size}px`;
      }
      const loaded = async (family, text) => {
        const faces = await document.fonts.load(`600 15px "${family}"`, text);
        return faces.length > 0 && faces.every((face) => face.status === "loaded");
      };
      const box = line.getBoundingClientRect();
      const problems = [];
      if (!(await loaded("Inter", "Kick"))) problems.push("Inter did not load");
      if (font && !(await loaded(font, line.textContent))) problems.push(`${font} did not load`);
      if (box.left < 12 || box.right > 428 || box.height > 44) problems.push("tagline does not fit");
      return { problems, width: Math.round(box.width), size: getComputedStyle(line).fontSize };
    }, tile.font || null);
    const png = path.join(folder, `${NAME}.png`);
    await tab.screenshot({ path: png, omitBackground: false });
    const head = await fs.readFile(png);
    console.log(`${tile.dir || "en"}: ${head.readUInt32BE(16)}x${head.readUInt32BE(20)}, ${head[24] * 3}-bit, colour type ${head[25]}, pill ${result.width}px at ${result.size}${result.problems.length ? ` | ${result.problems.join(", ")}` : ""}`);
  }
} finally {
  await browser.close();
}
