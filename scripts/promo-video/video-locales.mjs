/*
 * What the localized videos say. Headlines, bullets, chat and log messages are the banners' own
 * (../promo-banners/locales.mjs, and the Russian ones inside capture.mjs and render.mjs); here are only
 * the lines the video has and the banners do not.
 */
import { readFileSync } from "node:fs";
import { LOCALE_SETS, LOG_EN } from "../promo-banners/locales.mjs";

const banners = (file) => readFileSync(new URL(`../promo-banners/${file}`, import.meta.url), "utf8");
/** A literal declared in one of the banner scripts, which run on import and so cannot be imported. */
const literal = (source, name, close) => {
  const from = source.indexOf(`const ${name} = `) + `const ${name} = `.length;
  const to = source.indexOf(`\n${close};`, from) + close.length + 1;
  if (from < 20 || to <= from) throw new Error(`${name} not found`);
  return new Function(`return ${source.slice(from, to)}`)();
};

function russian() {
  const capture = banners("capture.mjs");
  const list = literal(banners("render.mjs"), "BANNERS_RU", "]");
  const copy = (find) => list.find((banner) => banner.file.includes(find));
  const log = literal(capture, "LOG_RU", "}");
  return {
    lang: "ru",
    browser: "ru-RU",
    chat: literal(capture, "CHAT_RU", "}"),
    spam: "БЕСПЛАТНЫЕ СКИНЫ!!",
    log: LOG_EN.map((text) => log[text]),
    hero: copy("hero"),
    emotes: copy("7tv"),
    modfeed: copy("modfeed"),
    analytics: copy("analytics"),
    custom: copy("customization")
  };
}

const EXTRA = {
  ru: {
    say: ["вот это клатч catJAM catJAM", "да ладно KEKW", "чат летит W", "это было близко monkaS"],
    optIn: "Публичная лента модерации включается в настройках",
    short: ["Графики активности", "Топ модераторов", "Поиск по журналу"],
    search: "Поиск по всем настройкам",
    held: "удерживается",
    outro: "Доступно для Chrome, Edge, Opera и Firefox"
  },
  tr: {
    say: ["ne clutch ama catJAM catJAM", "yok artık KEKW", "sohbet uçuyor W", "kıl payı monkaS"],
    optIn: "Herkese açık mod akışı ayarlardan açılır",
    short: ["Etkinlik grafikleri", "En aktif modlar", "Aranabilir kayıt"],
    search: "Her ayarı arayın",
    held: "basılı tutuluyor",
    outro: "Chrome, Edge, Opera ve Firefox için"
  },
  es: {
    say: ["qué clutch catJAM catJAM", "no puede ser KEKW", "el chat vuela W", "por poco monkaS"],
    optIn: "El feed de moderación se activa en los ajustes",
    short: ["Gráficas de actividad", "Top moderadores", "Registro con búsqueda"],
    search: "Busca cualquier ajuste",
    held: "pulsada",
    outro: "Disponible para Chrome, Edge, Opera y Firefox"
  },
  pl: {
    say: ["ale clutch catJAM catJAM", "nie wierzę KEKW", "czat leci W", "było blisko monkaS"],
    optIn: "Publiczny kanał moderacji włączasz w ustawieniach",
    short: ["Wykresy aktywności", "Top moderatorzy", "Dziennik z wyszukiwarką"],
    search: "Wyszukaj dowolne ustawienie",
    held: "przytrzymany",
    outro: "Dostępne dla Chrome, Edge, Opera i Firefox"
  },
  ja: {
    say: ["今のクラッチやばい catJAM catJAM", "うそでしょ KEKW", "チャット速すぎ W", "危なかった monkaS"],
    optIn: "公開モデレーション表示は設定でオンにします",
    short: ["活動グラフ", "上位モデレーター", "検索できるログ"],
    search: "どの設定もすぐ検索",
    held: "長押し中",
    outro: "Chrome・Edge・Opera・Firefoxに対応"
  },
  zh_CN: {
    say: ["这波残局绝了 catJAM catJAM", "不会吧 KEKW", "弹幕飞起来了 W", "好险 monkaS"],
    optIn: "公开管理动态需在设置中开启",
    short: ["活跃度图表", "房管排行", "可搜索日志"],
    search: "任意设置一搜即达",
    held: "按住中",
    outro: "支持 Chrome、Edge、Opera 和 Firefox"
  },
  ar: {
    say: ["يا له من كلتش catJAM catJAM", "مستحيل KEKW", "الدردشة تطير W", "كان وشيكا monkaS"],
    optIn: "سجل الإشراف العام يُفعَّل من الإعدادات",
    short: ["رسوم النشاط", "أفضل المشرفين", "سجل قابل للبحث"],
    search: "ابحث عن أي إعداد",
    held: "مضغوط باستمرار",
    outro: "متوفر على Chrome وEdge وOpera وFirefox"
  }
};

export const LANGUAGES = Object.keys(EXTRA);

/** Everything about one language, by its folder name. */
export function videoLocale(name) {
  if (!EXTRA[name]) throw new Error(`No video language "${name}"`);
  const set = name === "ru" ? russian() : LOCALE_SETS[name];
  return {
    ...set,
    ...EXTRA[name],
    name,
    rtl: Boolean(set.rtl),
    htmlLang: name === "zh_CN" ? "zh-CN" : set.lang,
    logByEnglish: Object.fromEntries(LOG_EN.map((text, i) => [text, set.log[i]]))
  };
}
