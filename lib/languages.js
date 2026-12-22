/* The languages KickMod speaks: one list for the popup, statistics page, worker and page scripts. */
(() => {
  const LANGUAGES = [
    { code: "en", name: "English", locale: "en-GB" },
    { code: "ru", name: "Русский", locale: "ru-RU" },
    { code: "tr", name: "Türkçe", locale: "tr-TR" },
    { code: "zh", name: "中文", locale: "zh-CN" },
    { code: "ja", name: "日本語", locale: "ja-JP" },
    { code: "es", name: "Español", locale: "es-ES" },
    { code: "ar", name: "العربية", locale: "ar", rtl: true },
    { code: "pl", name: "Polski", locale: "pl-PL" }
  ];
  const LOCALES = Object.fromEntries(LANGUAGES.map((item) => [item.code, item.locale]));

  /** "zh-CN" -> "zh"; anything unknown -> "en". */
  function resolve(code) {
    const short = String(code || "").toLowerCase().slice(0, 2);
    return LOCALES[short] ? short : "en";
  }

  function duration(lang, value, unit = "minute") {
    return new Intl.NumberFormat(LOCALES[lang], { style: "unit", unit, unitDisplay: "short" }).format(value);
  }

  globalThis.KickModLang = { LANGUAGES, LOCALES, resolve, duration };
})();
