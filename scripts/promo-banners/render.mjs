/*
 * Step 2 of the store banners: the 1280x800 opaque PNGs (English here, other languages in their folders) from the screenshots of capture.mjs.
 *
 *   node scripts/promo-banners/render.mjs
 *
 * Writes banner-N-*.html (open one in a browser to adjust it) and banner-N-*.png beside this file.
 * Inter comes from Google Fonts, so this needs the network.
 */
import { chromium } from "playwright";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { LOCALE_SETS } from "./locales.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..", "..");
const { version } = JSON.parse(await fs.readFile(path.join(ROOT, "manifest.json"), "utf8"));

// shots: [file, width on the banner, extra style]
const BANNERS = [
  {
    file: "banner-1-hero",
    suite: true, // the overview: its own layout, see suitePage
    headline: ["All-in-One Chat", "&amp; Mod Suite for Kick"],
    subtitle: "The all-in-one browser extension for smoother stream viewing, effortless moderation, and full chat customization.",
    tags: ["7TV Emotes &amp; Picker", "Public Mod Feed", "Live Analytics", "Alt Chat Pause", "Settings Search"]
  },
  {
    file: "banner-2-7tv",
    badge: "7TV EMOTES &amp; EMOJIS",
    headline: ["7TV Emotes &amp;", "Fast Chat Search"],
    points: ["Global &amp; channel 7TV emote sets", "Instant search across emotes &amp; emojis", "Recently used history", "One-click insert into chat"],
    shots: [["shot-2-picker.png", 552]]
  },
  {
    file: "banner-3-modfeed",
    shotLeft: true,
    long: true, // long bullets: smaller text, narrower chat
    badge: "FOR VIEWERS &amp; MODS",
    headline: ["See Bans, Timeouts", "&amp; Deleted Messages"],
    points: ["Visible to every viewer — no mod role needed", "Deleted messages stay readable instead of vanishing", "Zero scroll jumps when messages are removed", "Hold-Alt chat pause"],
    shots: [["shot-3-modfeed.png", 524]]
  },
  {
    file: "banner-4-analytics",
    wide: true,
    badge: "REAL-TIME ANALYTICS",
    headline: ["Live Stream Stats", "&amp; Moderation Log"],
    points: ["Real-time chat &amp; ban activity charts", "Deleted messages saved in your session log", "Searchable moderator action log", "Top active moderators overview"],
    shots: [["shot-4-analytics.png", 672]]
  },
  {
    file: "banner-5-customization",
    shotLeft: true,
    badge: "PERSONALIZATION &amp; CLEANER KICK",
    headline: ["Badges, Colours,", "Hotkeys &amp; Clean UI"],
    points: ["4 unlockable rank badges (Scout → Godmode)", "Custom nickname colours &amp; glow effects", "Custom keyboard hotkeys for any toggle", "Hide clutter on Home &amp; channel pages"],
    shots: [["shot-5-popup-tiers.png", 304, "margin-top:-56px"], ["shot-5-popup-colors.png", 304, "margin-top:150px"]]
  }
];

// the Russian set, written to ru/; with the Russian screenshots (capture.mjs --ru)
const BANNERS_RU = [
  {
    file: "banner-1-hero",
    suite: true,
    headline: ["Всё для чата", "и модерации на Kick"],
    subtitle: "Расширение для комфортного просмотра стримов, удобной работы модераторов и&nbsp;полной настройки чата под себя.",
    tags: ["Смайлы и пикер 7TV", "Публичная лента банов", "Живая аналитика", "Пауза чата по Alt", "Поиск по настройкам"]
  },
  {
    file: "banner-2-7tv",
    badge: "СМАЙЛЫ 7TV И ЭМОДЗИ",
    headline: ["Смайлы 7TV", "и удобный поиск в чате"],
    points: ["Глобальные и канальные наборы 7TV", "Мгновенный поиск по смайлам и эмодзи", "История недавно использованных", "Вставка в сообщение в один клик"],
    shots: [["shot-2-picker-ru.png", 552]]
  },
  {
    file: "banner-3-modfeed",
    shotLeft: true,
    long: true, // long bullets: smaller text, narrower chat
    badge: "ДЛЯ ЗРИТЕЛЕЙ И МОДЕРАТОРОВ",
    headline: ["Видно баны, тайм-ауты", "и удалённые сообщения"],
    points: ["Доступно всем зрителям — даже без прав модератора", "Удалённые сообщения не исчезают и остаются читаемыми", "Никаких скачков чата при удалении сообщений", "Пауза чата по Alt"],
    shots: [["shot-3-modfeed-ru.png", 524]]
  },
  {
    file: "banner-4-analytics",
    wide: true,
    badge: "АНАЛИТИКА В РЕАЛЬНОМ ВРЕМЕНИ",
    headline: ["Статистика стрима", "и лог модерации"],
    points: ["Графики активности чата и банов в эфире", "Удалённые сообщения в журнале сессии", "Журнал действий модераторов с поиском", "Рейтинг самых активных модераторов"],
    shots: [["shot-4-analytics-ru.png", 672]]
  },
  {
    file: "banner-5-customization",
    shotLeft: true,
    badge: "ПЕРСОНАЛИЗАЦИЯ И ЧИСТЫЙ KICK",
    headline: ["Значки, цвета ников,", "хоткеи и чистый UI"],
    points: ["4 открываемых ранговых значка (Scout → Godmode)", "Кастомные цвета и эффекты никнеймов", "Горячие клавиши для любых функций", "Скрытие лишних блоков на главной и каналах"],
    shots: [["shot-5-popup-tiers-ru.png", 304, "margin-top:-56px"], ["shot-5-popup-colors-ru.png", 304, "margin-top:150px"]]
  }
];

/** The same five layouts for a set of locales.mjs. */
const bannersOf = (name, set) => {
  const shot = (file, width, style) => [`${file}-${name}.png`, width, style];
  return [
    { file: "banner-1-hero", suite: true, ...set.hero },
    { file: "banner-2-7tv", ...set.emotes, shots: [shot("shot-2-picker", 552)] },
    { file: "banner-3-modfeed", shotLeft: true, long: true, ...set.modfeed, shots: [shot("shot-3-modfeed", 524)] },
    { file: "banner-4-analytics", wide: true, ...set.analytics, shots: [shot("shot-4-analytics", 672)] },
    {
      file: "banner-5-customization",
      shotLeft: true,
      ...set.custom,
      shots: [shot("shot-5-popup-tiers", 304, "margin-top:-56px"), shot("shot-5-popup-colors", 304, "margin-top:150px")]
    }
  ].map((banner) => ({
    ...banner,
    lang: name === "zh_CN" ? "zh-CN" : set.lang,
    rtl: Boolean(set.rtl),
    suffix: name,
    fit: true,
    dir: name,
    up: "../"
  }));
};

// what Inter does not draw
const SCRIPT_FONTS = { ja: "Noto+Sans+JP", "zh-CN": "Noto+Sans+SC", ar: "Noto+Sans+Arabic" };

const CHECK = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="12" fill="#53fc18"/><path d="M6.5 12.4l3.6 3.6 7.4-7.6" fill="none" stroke="#0b0e11" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';

const brand = (up) => `<div class="brand"><img src="${up}../../icons/icon128.png" alt=""><strong>KickMod</strong><span class="pill">v${version}</span></div>`;

const head = (banner) => `<!doctype html>
<html lang="${banner.lang}"${banner.rtl ? ' dir="rtl"' : ""}>
<head>
<meta charset="utf-8">
<title>${banner.file}</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@500;600;700;800&display=block">
${SCRIPT_FONTS[banner.lang] ? `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=${SCRIPT_FONTS[banner.lang]}:wght@500;600;700;800&display=block">\n` : ""}<link rel="stylesheet" href="${banner.up}banner.css">
</head>`;

// the statistics page behind, the popup in front of its lower left
const suitePage = (banner) => `${head(banner)}
<body class="suite">
<section class="copy">
  ${brand(banner.up)}
  <h1>${banner.headline[0]}<br><em>${banner.headline[1]}</em></h1>
  <p class="subtitle">${banner.subtitle}</p>
  <ul class="tags">
${banner.tags.map((tag) => `    <li>${tag}</li>`).join("\n")}
  </ul>
  <span class="domain">kickmod.dev</span>
</section>
<figure class="window back"><img src="${banner.up}shot-4-analytics${banner.suffix ? `-${banner.suffix}` : banner.lang === "ru" ? "-ru" : ""}.png" alt=""></figure>
<figure class="window front"><img src="${banner.up}shot-5-popup${banner.suffix ? `-${banner.suffix}` : banner.lang === "ru" ? "-ru" : ""}.png" alt=""></figure>
</body>
</html>
`;

const page = (banner) => `${head(banner)}
<body class="${banner.shotLeft ? "shot-left" : "shot-right"}${banner.shots.length > 1 ? " pair" : ""}${banner.wide ? " wide" : ""}${banner.long ? " long" : ""}">
<section class="copy">
  <span class="pill badge">${banner.badge}</span>
  <h1>${banner.headline[0]}<br><em>${banner.headline[1]}</em></h1>
  <ul>
${banner.points.map((point) => `    <li>${CHECK}<span>${point}</span></li>`).join("\n")}
  </ul>
</section>
<section class="shots">
${banner.shots.map(([file, width, style]) => `  <figure style="${style || ""}"><img src="${banner.up}${file}" width="${width}" alt=""></figure>`).join("\n")}
</section>
</body>
</html>
`;

const browser = await chromium.launch();
try {
  const tab = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  const sets = [
    ...BANNERS.map((banner) => ({ ...banner, lang: "en", dir: "", up: "" })),
    ...BANNERS_RU.map((banner) => ({ ...banner, lang: "ru", dir: "ru", up: "../" })),
    ...Object.entries(LOCALE_SETS).flatMap(([name, set]) => bannersOf(name, set))
  ];
  for (const banner of sets) {
    await fs.mkdir(path.join(HERE, banner.dir), { recursive: true });
    const html = path.join(HERE, banner.dir, `${banner.file}.html`);
    await fs.writeFile(html, (banner.suite ? suitePage : page)(banner));
    await tab.goto(pathToFileURL(html).href, { waitUntil: "networkidle" });
    if (banner.fit) {
      // longer languages: smaller text until every line is inside its column
      await tab.evaluate(async () => {
        await document.fonts.ready;
        const column = document.querySelector(".copy");
        const shrink = (selector, floor) => {
          const items = [...document.querySelectorAll(selector)];
          const outside = (el) => {
            const r = el.getBoundingClientRect();
            const c = column.getBoundingClientRect();
            return r.right > c.right + 0.5 || r.left < c.left - 0.5 || el.scrollWidth > el.clientWidth + 1;
          };
          for (let size = items.length && parseFloat(getComputedStyle(items[0]).fontSize); size > floor && items.some(outside); ) {
            size -= 0.5;
            items.forEach((el) => (el.style.fontSize = `${size}px`));
          }
        };
        // a taller screenshot (longer words wrap) is shown a little narrower
        await Promise.all([...document.images].map((img) => img.decode()));
        document.querySelectorAll("body:not(.pair) .shots figure img").forEach((img) => {
          for (let r = img.parentElement.getBoundingClientRect(); img.width > 200 && (r.top < 12 || r.bottom > 788); r = img.parentElement.getBoundingClientRect()) {
            img.width -= 4;
          }
        });
        shrink("h1", 28);
        shrink(".copy ul:not(.tags) li span", 15);
        shrink(".badge", 11);
      });
    }
    const problems = await tab.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all([...document.images].map((img) => img.decode()));
      const outside = [...document.querySelectorAll("figure, h1, li span, .tags li, .subtitle, .domain, .brand, .badge")].filter((el) => {
        const r = el.getBoundingClientRect();
        const column = el.closest(".copy")?.getBoundingClientRect();
        return r.left < 0 || r.top < 0 || r.right > 1280 || r.bottom > 800 || (!el.matches(".pair figure") && el.scrollWidth > el.clientWidth + 1) || (column && (r.right > column.right + 0.5 || r.left < column.left - 0.5));
      });
      // a forced line break gives two lines; any more means the headline wrapped
      const title = document.querySelector("h1");
      const wrapped = title.getBoundingClientRect().height > parseFloat(getComputedStyle(title).lineHeight) * 2 + 1;
      const lang = document.documentElement.lang;
      const sample = { ru: "Ёжи", tr: "ğşİ", pl: "łżę" }[lang] || "Ag";
      const loaded = await Promise.all([500, 600, 800].map((weight) => document.fonts.load(`${weight} 20px Inter`, sample)));
      const inter = loaded.every((faces) => faces.length && faces.every((face) => face.status === "loaded"));
      // Japanese, Chinese and Arabic: the web font for them must have loaded for the page's own text
      const family = { ja: "Noto Sans JP", "zh-CN": "Noto Sans SC", ar: "Noto Sans Arabic" }[lang];
      const script = family ? await document.fonts.load(`700 20px "${family}"`, document.body.innerText) : null;
      const scriptMissing = script && !(script.length && script.every((face) => face.status === "loaded"));
      return [...outside.map((el) => `${el.tagName} "${el.textContent.trim().slice(0, 30)}" does not fit`), ...(wrapped ? ["headline wraps"] : []), ...(inter ? [] : ["Inter did not load"]), ...(scriptMissing ? [`${family} did not load`] : [])];
    });
    const png = path.join(HERE, banner.dir, `${banner.file}.png`);
    await tab.screenshot({ path: png, omitBackground: false });
    // PNG header: width, height, bit depth, colour type (2 = RGB without alpha)
    const head = await fs.readFile(png);
    console.log(`${banner.dir ? `${banner.dir}/` : ""}${banner.file}.png ${head.readUInt32BE(16)}x${head.readUInt32BE(20)}, ${head[24] * 3}-bit, colour type ${head[25]}${problems.length ? ` | ${problems.join(", ")}` : ""}`);
  }
} finally {
  await browser.close();
}
