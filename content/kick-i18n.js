/* Words the page scripts put on Kick, in every KickMod language. */
(() => {
  const TEXT = {
    en: {
      on: "ON",
      off: "OFF",
      volume: "Volume: {n}%",
      typingOne: "{names} is typing...",
      typingMany: "{names} are typing...",
      paused: "Chat paused",
      counts: "Bans: {b} · Timeouts: {m}",
      button: "KickMod — Chat & Mod Analytics",
      back: "Back {n} s",
      forward: "Forward {n} s",
      speed: "Playback speed"
    },
    ru: {
      on: "Вкл",
      off: "Выкл",
      volume: "Громкость: {n}%",
      typingOne: "{names} печатает...",
      typingMany: "{names} печатают...",
      paused: "Чат на паузе",
      counts: "Баны: {b} · Тайм-ауты: {m}",
      button: "KickMod — Аналитика чата и модерации",
      back: "Назад на {n} с",
      forward: "Вперёд на {n} с",
      speed: "Скорость воспроизведения"
    },
    tr: {
      on: "Açık",
      off: "Kapalı",
      volume: "Ses: %{n}",
      typingOne: "{names} yazıyor...",
      typingMany: "{names} yazıyor...",
      paused: "Sohbet duraklatıldı",
      counts: "Yasaklamalar: {b} · Zaman Aşımları: {m}",
      button: "KickMod — Sohbet ve Moderasyon Analitiği",
      back: "{n} sn geri",
      forward: "{n} sn ileri",
      speed: "Oynatma hızı"
    },
    zh: {
      on: "开",
      off: "关",
      volume: "音量：{n}%",
      typingOne: "{names} 正在输入...",
      typingMany: "{names} 正在输入...",
      paused: "聊天已暂停",
      counts: "封禁：{b} · 禁言：{m}",
      button: "KickMod — 聊天与管理分析",
      back: "后退 {n} 秒",
      forward: "前进 {n} 秒",
      speed: "播放速度"
    },
    ja: {
      on: "オン",
      off: "オフ",
      volume: "音量：{n}%",
      typingOne: "{names} が入力中...",
      typingMany: "{names} が入力中...",
      paused: "チャット一時停止中",
      counts: "BAN：{b} · タイムアウト：{m}",
      button: "KickMod — チャット＆モデレーション分析",
      back: "{n}秒戻る",
      forward: "{n}秒進む",
      speed: "再生速度"
    },
    es: {
      on: "Sí",
      off: "No",
      volume: "Volumen: {n} %",
      typingOne: "{names} está escribiendo...",
      typingMany: "{names} están escribiendo...",
      paused: "Chat en pausa",
      counts: "Baneos: {b} · Expulsiones temporales: {m}",
      button: "KickMod — Análisis de chat y moderación",
      back: "Retroceder {n} s",
      forward: "Avanzar {n} s",
      speed: "Velocidad de reproducción"
    },
    ar: {
      on: "مفعّل",
      off: "معطّل",
      volume: "مستوى الصوت: {n}%",
      typingOne: "{names} يكتب...",
      typingMany: "{names} يكتبون...",
      paused: "الدردشة متوقفة مؤقتًا",
      counts: "الحظر: {b} · الإيقاف المؤقت: {m}",
      button: "تحليلات الدردشة والإشراف — KickMod",
      back: "رجوع {n} ثانية",
      forward: "تقديم {n} ثانية",
      speed: "سرعة التشغيل"
    },
    pl: {
      on: "Wł.",
      off: "Wył.",
      volume: "Głośność: {n}%",
      typingOne: "{names} pisze...",
      typingMany: "{names} piszą...",
      paused: "Czat wstrzymany",
      counts: "Bany: {b} · Wyciszenia: {m}",
      button: "KickMod — Analiza czatu i moderacji",
      back: "Cofnij o {n} s",
      forward: "Do przodu o {n} s",
      speed: "Szybkość odtwarzania"
    }
  };

  globalThis.KickModText = {
    /** The saved language, or the browser's. */
    language: (saved) => KickModLang.resolve(saved || chrome.i18n.getUILanguage()),
    get(lang, key, vars = {}) {
      let text = TEXT[lang]?.[key] || TEXT.en[key];
      Object.entries(vars).forEach(([name, value]) => {
        text = text.replace(`{${name}}`, String(value));
      });
      return text;
    }
  };
})();
