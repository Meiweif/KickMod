/*
 * The six further banner sets. Per folder: the language KickMod is set to, the browser locale, the
 * invented chat and log messages, and the banner copy. (English and Russian live in capture.mjs and
 * render.mjs.) Emote names in chat lines stay as they are: they are what 7TV matches.
 */

// the English log messages of capture.mjs, in the order the translations below follow
export const LOG_EN = [
  "FREE SKINS!! check my profile now", "WHY IS NOBODY ANSWERING ME", "cheap followers, link in bio",
  "this streamer is so bad lol", "click here to claim your prize", "he loses the next round btw",
  "wrong chat, sorry", "go left, no, LEFT", "I am giving away 100 subs, DM me", "unfollowing right now",
  "HELLOOOOO", "100x coin launching tonight", "my number is in my bio", "pasta pasta pasta",
  "get viewers cheap", "did you all see what happened", "ratio", "you should have bought armor", "can i get mod"
];

const NAMES = [
  "night_crawler", "pixel_nomad", "luna_plays", "Kira_99", "dusk_walker", "VortexGG", "skyline_77", "alex_stream",
  "frostbite_tv", "ShadowByte", "zenith_pro", "solar_flare", "neon_drifter", "TurboNova", "cyber_punk"
];
const chat = (...lines) => Object.fromEntries(NAMES.map((name, i) => [name, lines[i]]));

export const LOCALE_SETS = {
  tr: {
    lang: "tr",
    shortFeed: true, // a notice wraps to two rows: one chat line less keeps the pause pill clear of it
    browser: "tr-TR",
    chat: chat(
      "bu raunt tam delilik PogU", "o anı klipledim bile EZ", "catJAM catJAM bu müzik", "ilk kez buradayım, selam chat peepoHappy",
      "1'e 4 mü?? imkansız monkaS", "alır bunu, güvenin Clap", "ARKANDA Pepega", "OMEGALUL arkasını döndü",
      "klip klip klip", "herkese iyi seyirler Clap", "W W W", "hani bitmişti KEKW",
      "bu yayına bayılıyorum Clap", "O NE FLİCK GIGACHAD", "GG @TurboNova W"
    ),
    spam: "BEDAVA SKİN!!",
    log: [
      "BEDAVA SKİN!! profilime bak", "NEDEN KİMSE CEVAP VERMİYOR", "ucuz takipçi, link bioda",
      "bu yayıncı oynamayı bilmiyor", "ödülünü almak için tıkla", "sıradaki raundu kaybedecek",
      "yanlış sohbet, pardon", "sola git, SOLA", "100 abonelik dağıtıyorum, DM at", "takipten çıkıyorum",
      "ALOOOOO", "bu gece 100x coin çıkıyor", "numaram bioda", "pasta pasta pasta",
      "ucuza izleyici basılır", "olanı gördünüz mü", "ratio", "zırh almalıydın", "mod olabilir miyim"
    ],
    hero: {
      headline: ["Kick için hepsi bir arada", "sohbet ve moderasyon"],
      subtitle: "Daha rahat yayın izleme, kolay moderasyon ve sohbeti tamamen kendinize göre ayarlama için tarayıcı uzantısı.",
      tags: ["7TV ifadeleri ve seçici", "Herkese açık mod akışı", "Canlı analiz", "Alt ile sohbet duraklatma", "Ayarlarda arama"]
    },
    emotes: {
      badge: "7TV İFADELERİ VE EMOJİLER",
      headline: ["7TV İfadeleri ve", "Sohbette Hızlı Arama"],
      points: ["Global ve kanal 7TV ifade setleri", "İfade ve emojilerde anında arama", "Son kullanılanlar geçmişi", "Tek tıkla sohbete ekleme"]
    },
    modfeed: {
      badge: "İZLEYİCİLER VE MODLAR İÇİN",
      headline: ["Yasakları, zaman aşımlarını", "ve silinen mesajları görün"],
      points: ["Her izleyiciye açık — mod yetkisi gerekmez", "Silinen mesajlar kaybolmaz, okunabilir kalır", "Mesajlar silinince sohbet zıplamaz", "Alt basılıyken sohbeti duraklatma"]
    },
    analytics: {
      badge: "GERÇEK ZAMANLI ANALİZ",
      headline: ["Yayın istatistikleri", "ve moderasyon kaydı"],
      points: ["Canlı sohbet ve ban grafikleri", "Silinen mesajlar oturum kaydında", "Aranabilir moderatör işlem kaydı", "En aktif moderatörler"]
    },
    custom: {
      badge: "KİŞİSELLEŞTİRME VE SADE KICK",
      headline: ["Rozetler, renkler,", "kısayollar ve sade arayüz"],
      points: ["Açılabilen 4 rütbe rozeti (Scout → Godmode)", "Özel takma ad renkleri ve efektleri", "Her ayar için klavye kısayolu", "Ana sayfa ve kanallarda fazlalıkları gizleme"]
    }
  },
  es: {
    lang: "es",
    browser: "es-ES",
    chat: chat(
      "esta ronda es una locura PogU", "ya hice clip de eso EZ", "catJAM catJAM esta canción", "primera vez aquí, hola chat peepoHappy",
      "¿¿1v4?? imposible monkaS", "lo saca, confíen Clap", "DETRÁS DE TI Pepega", "OMEGALUL se dio la vuelta",
      "clip clip clip", "disfruten todos Clap", "W W W", "y decían que se acabó KEKW",
      "amo este directo Clap", "QUÉ FLICK GIGACHAD", "GG @TurboNova W"
    ),
    spam: "¡SKINS GRATIS!!",
    log: [
      "¡SKINS GRATIS!! mira mi perfil", "POR QUÉ NADIE ME RESPONDE", "seguidores baratos, link en la bio",
      "este streamer no sabe jugar", "haz clic y reclama tu premio", "la próxima ronda la pierde",
      "chat equivocado, perdón", "a la izquierda, IZQUIERDA", "regalo 100 subs, escríbeme", "dejo de seguir ya",
      "HOLAAAAA", "esta noche sale una moneda 100x", "mi número está en la bio", "pasta pasta pasta",
      "espectadores baratos", "¿vieron lo que pasó?", "ratio", "tenías que comprar armadura", "¿me das mod?"
    ],
    hero: {
      headline: ["Chat y moderación", "todo en uno para Kick"],
      subtitle: "La extensión para ver directos con más comodidad, moderar sin esfuerzo y personalizar el chat a tu gusto.",
      tags: ["Emotes 7TV y selector", "Feed público de moderación", "Analíticas en vivo", "Pausa del chat con Alt", "Búsqueda de ajustes"]
    },
    emotes: {
      badge: "EMOTES 7TV Y EMOJIS",
      headline: ["Emotes 7TV y", "búsqueda rápida en el chat"],
      points: ["Sets de emotes 7TV globales y del canal", "Búsqueda al instante de emotes y emojis", "Historial de usados recientemente", "Insértalos en el chat con un clic"]
    },
    modfeed: {
      badge: "PARA ESPECTADORES Y MODS",
      headline: ["Mira bans, expulsiones", "y mensajes borrados"],
      points: ["Para cualquier espectador, sin ser moderador", "Los mensajes borrados se siguen leyendo", "El chat no salta al borrarse mensajes", "Pausa del chat manteniendo Alt"]
    },
    analytics: {
      badge: "ANALÍTICAS EN TIEMPO REAL",
      headline: ["Estadísticas del directo", "y registro de moderación"],
      points: ["Gráficas de chat y bans en vivo", "Mensajes borrados en el registro de sesión", "Registro de moderación con búsqueda", "Ranking de moderadores más activos"]
    },
    custom: {
      badge: "PERSONALIZACIÓN Y KICK MÁS LIMPIO",
      headline: ["Insignias, colores,", "atajos e interfaz limpia"],
      points: ["4 insignias de rango (Scout → Godmode)", "Colores y efectos para tu apodo", "Atajos de teclado para cada interruptor", "Oculta lo que sobra en inicio y canales"]
    }
  },
  pl: {
    lang: "pl",
    browser: "pl-PL",
    chat: chat(
      "ta runda to szaleństwo PogU", "już to sklipowałem EZ", "catJAM catJAM ta muzyka", "pierwszy raz tutaj, cześć czat peepoHappy",
      "1 na 4?? bez szans monkaS", "ogarnie to, spokojnie Clap", "ZA TOBĄ Pepega", "OMEGALUL odwrócił się",
      "klip klip klip", "miłego oglądania wszystkim Clap", "W W W", "a mówiliście że koniec KEKW",
      "uwielbiam ten stream Clap", "CO ZA FLICK GIGACHAD", "GG @TurboNova W"
    ),
    spam: "DARMOWE SKINY!!",
    log: [
      "DARMOWE SKINY!! wejdź na profil", "CZEMU NIKT MI NIE ODPISUJE", "tanie follow, link w bio",
      "ten streamer nie umie grać", "kliknij i odbierz nagrodę", "następną rundę przegra",
      "nie ten czat, sorry", "w lewo, no W LEWO", "rozdaję 100 subów, pisz priv", "daję unfollow",
      "HALOOOOO", "dziś rusza moneta 100x", "mój numer jest w bio", "pasta pasta pasta",
      "tani widzowie", "widzieliście co się stało?", "ratio", "trzeba było kupić pancerz", "dacie moda?"
    ],
    hero: {
      headline: ["Czat i moderacja", "Kick w jednym miejscu"],
      subtitle: "Rozszerzenie do wygodniejszego oglądania streamów, łatwej moderacji i pełnego dopasowania czatu do siebie.",
      tags: ["Emotki 7TV i wybierak", "Publiczny kanał moderacji", "Analityka na żywo", "Pauza czatu pod Alt", "Szukanie w ustawieniach"]
    },
    emotes: {
      badge: "EMOTKI 7TV I EMOJI",
      headline: ["Emotki 7TV i wygodne", "wyszukiwanie na czacie"],
      points: ["Globalne i kanałowe zestawy 7TV", "Błyskawiczne szukanie emotek i emoji", "Historia ostatnio używanych", "Wstawianie do czatu jednym kliknięciem"]
    },
    modfeed: {
      badge: "DLA WIDZÓW I MODERATORÓW",
      headline: ["Zobacz bany, timeouty", "i usunięte wiadomości"],
      points: ["Dla każdego widza — bez uprawnień moderatora", "Usunięte wiadomości nadal da się przeczytać", "Czat nie skacze po usunięciu wiadomości", "Pauza czatu po przytrzymaniu Alt"]
    },
    analytics: {
      badge: "ANALITYKA W CZASIE RZECZYWISTYM",
      headline: ["Statystyki streamu", "i dziennik moderacji"],
      points: ["Wykresy czatu i banów na żywo", "Usunięte wiadomości w dzienniku sesji", "Dziennik działań moderatorów z wyszukiwarką", "Ranking najaktywniejszych moderatorów"]
    },
    custom: {
      badge: "PERSONALIZACJA I CZYSTSZY KICK",
      headline: ["Odznaki, kolory,", "skróty i czysty interfejs"],
      points: ["4 odznaki rang do odblokowania (Scout → Godmode)", "Własne kolory i efekty nicku", "Skróty klawiszowe do każdego przełącznika", "Ukrywanie zbędnych elementów na Kick"]
    }
  },
  ja: {
    lang: "ja",
    shortFeed: true, // a notice wraps to two rows: one chat line less keeps the pause pill clear of it
    browser: "ja-JP",
    chat: chat(
      "このラウンドやばすぎ PogU", "今のシーンもうクリップした EZ", "catJAM catJAM この曲", "初見です、こんにちは peepoHappy",
      "1対4？？無理でしょ monkaS", "この人ならいける Clap", "後ろ後ろ！ Pepega", "OMEGALUL 振り向いた",
      "クリップして！！", "みんな楽しんでいってね Clap", "W W W", "終わったって言ったの誰 KEKW",
      "この配信大好き Clap", "今のフリックえぐい GIGACHAD", "GG @TurboNova W"
    ),
    spam: "無料スキン配布中！！",
    log: [
      "無料スキン！！プロフィール見て", "なんで誰も返事してくれないの", "格安フォロワー、リンクはプロフに",
      "この配信者ヘタすぎ", "ここをクリックして景品ゲット", "次のラウンドは負けるよ",
      "誤爆しました、ごめん", "左だって、左！", "サブスク100個配るのでDMして", "フォロー外します",
      "おーーーーい", "今夜100倍コイン上場", "番号はプロフにあります", "コピペ コピペ コピペ",
      "視聴者を安く増やせます", "今の見た？", "ratio", "アーマー買うべきだった", "モデレーターにして"
    ],
    hero: {
      headline: ["Kickのチャットと", "モデレーションを一つに"],
      subtitle: "配信をもっと快適に視聴し、モデレーションを楽にして、チャットを自分好みにできる拡張機能。",
      tags: ["7TVエモートとピッカー", "公開モデレーション表示", "ライブ分析", "Altでチャット停止", "設定の検索"]
    },
    emotes: {
      badge: "7TVエモートと絵文字",
      headline: ["7TVエモートと", "チャット内のすばやい検索"],
      points: ["グローバルとチャンネルの7TVエモート", "エモートも絵文字もすぐに検索", "最近使ったものの履歴", "ワンクリックでチャットに挿入"]
    },
    modfeed: {
      badge: "視聴者にもモデレーターにも",
      headline: ["BAN・タイムアウトと", "削除されたメッセージが見える"],
      points: ["モデレーター権限なしで誰でも使える", "削除されたメッセージも読めるまま", "削除されてもチャットがずれない", "Alt長押しでチャットを一時停止"]
    },
    analytics: {
      badge: "リアルタイム分析",
      headline: ["配信の統計と", "モデレーション記録"],
      points: ["チャットとBANのライブグラフ", "削除メッセージはセッション記録に保存", "検索できるモデレーター操作ログ", "アクティブなモデレーター一覧"]
    },
    custom: {
      badge: "カスタマイズとすっきりKick",
      headline: ["バッジ、名前の色、", "ホットキーと整理されたUI"],
      points: ["解放できる4つのランクバッジ（Scout → Godmode）", "ニックネームの色と光るエフェクト", "どの切り替えにもホットキーを設定", "ホームとチャンネルの不要な表示を非表示"]
    }
  },
  zh_CN: {
    lang: "zh",
    browser: "zh-CN",
    chat: chat(
      "这局太离谱了 PogU", "这波我已经剪下来了 EZ", "catJAM catJAM 这首歌", "第一次来，大家好 peepoHappy",
      "1打4？？不可能吧 monkaS", "他能行，相信他 Clap", "在你后面 Pepega", "OMEGALUL 他转身了",
      "快剪快剪快剪", "大家看得开心 Clap", "W W W", "谁说结束了的 KEKW",
      "太喜欢这个直播了 Clap", "这一枪太帅了 GIGACHAD", "GG @TurboNova W"
    ),
    spam: "免费皮肤！！快来领",
    log: [
      "免费皮肤！！快看我主页", "为什么没人回我", "低价涨粉，链接在简介",
      "这主播也太菜了", "点这里领取奖品", "下一局他肯定输",
      "发错聊天室了，抱歉", "往左，往左啊", "送100个订阅，私信我", "我现在就取关",
      "有人吗～～～", "今晚上线百倍币", "我的号码在简介里", "复读 复读 复读",
      "低价刷观众", "你们看到刚才的事了吗", "ratio", "你该买护甲的", "能给我房管吗"
    ],
    hero: {
      headline: ["Kick 聊天与管理", "一站式扩展"],
      subtitle: "让观看直播更舒适、房管工作更轻松，聊天界面完全按你的习惯来。",
      tags: ["7TV 表情与选择器", "公开管理动态", "实时数据分析", "按住 Alt 暂停聊天", "设置搜索"]
    },
    emotes: {
      badge: "7TV 表情与 EMOJI",
      headline: ["7TV 表情", "与聊天内快速搜索"],
      points: ["全局与频道 7TV 表情包", "表情和 Emoji 即时搜索", "最近使用记录", "一键插入聊天框"]
    },
    modfeed: {
      badge: "观众和房管都能用",
      headline: ["看得到封禁、禁言", "和被删除的消息"],
      points: ["所有观众可用，无需房管权限", "被删除的消息仍可阅读", "消息被删除时聊天不跳动", "按住 Alt 暂停聊天"]
    },
    analytics: {
      badge: "实时数据分析",
      headline: ["直播数据统计", "与管理日志"],
      points: ["实时聊天与封禁图表", "删除的消息记录在本次会话日志中", "可搜索的房管操作日志", "最活跃房管排行"]
    },
    custom: {
      badge: "个性化与清爽的 KICK",
      headline: ["徽章、昵称颜色、", "快捷键与清爽界面"],
      points: ["4 个可解锁的等级徽章（Scout → Godmode）", "自定义昵称颜色与发光特效", "每个开关都能设置快捷键", "隐藏首页和频道页的多余内容"]
    }
  },
  ar: {
    lang: "ar",
    browser: "ar",
    rtl: true,
    chat: chat(
      "هذه الجولة جنونية PogU", "صورت المقطع من الآن EZ", "catJAM catJAM هذه الأغنية", "أول مرة هنا، مرحبا peepoHappy",
      "واحد ضد أربعة؟؟ مستحيل monkaS", "سيفعلها، ثقوا به Clap", "خلفك Pepega", "OMEGALUL لقد استدار",
      "صوروا المقطع بسرعة", "مشاهدة ممتعة للجميع Clap", "W W W", "من قال انتهى الأمر KEKW",
      "أحب هذا البث Clap", "يا لها من تصويبة GIGACHAD", "GG @TurboNova W"
    ),
    spam: "سكنات مجانية!!",
    log: [
      "سكنات مجانية!! ادخل ملفي", "لماذا لا يرد علي أحد", "متابعون بسعر رخيص، الرابط في النبذة",
      "هذا الستريمر لا يعرف اللعب", "اضغط هنا واستلم جائزتك", "سيخسر الجولة القادمة",
      "دردشة خاطئة، آسف", "يسار، قلت يسار", "أوزع 100 اشتراك، راسلني", "سألغي المتابعة",
      "هل من أحد؟؟", "عملة مضمونة تنطلق الليلة", "رقمي في النبذة", "نسخ ولصق نسخ ولصق",
      "مشاهدون بسعر رخيص", "هل رأيتم ما حدث؟", "ratio", "كان عليك شراء الدرع", "هل أصبح مشرفا؟"
    ],
    hero: {
      headline: ["الدردشة والإشراف على Kick", "في إضافة واحدة"],
      subtitle: "إضافة للمتصفح لمشاهدة بث أكثر راحة، وإشراف أسهل، وتخصيص كامل للدردشة كما تحب.",
      tags: ["رموز 7TV ومنتقيها", "سجل إشراف عام", "تحليلات مباشرة", "إيقاف الدردشة بزر Alt", "البحث في الإعدادات"]
    },
    emotes: {
      badge: "رموز 7TV والإيموجي",
      headline: ["رموز 7TV", "وبحث سريع في الدردشة"],
      points: ["مجموعات رموز 7TV العامة وللقناة", "بحث فوري في الرموز والإيموجي", "سجل المستخدمة مؤخرًا", "إدراج في الدردشة بنقرة واحدة"]
    },
    modfeed: {
      badge: "للمشاهدين والمشرفين",
      headline: ["شاهد الحظر والإيقاف المؤقت", "والرسائل المحذوفة"],
      points: ["متاح لكل مشاهد دون صلاحيات إشراف", "الرسائل المحذوفة تبقى مقروءة", "لا تقفز الدردشة عند حذف الرسائل", "إيقاف الدردشة بالضغط المطول على Alt"]
    },
    analytics: {
      badge: "تحليلات لحظية",
      headline: ["إحصاءات البث", "وسجل الإشراف"],
      points: ["رسوم مباشرة لنشاط الدردشة والحظر", "الرسائل المحذوفة محفوظة في سجل الجلسة", "سجل إجراءات المشرفين مع البحث", "قائمة المشرفين الأكثر نشاطًا"]
    },
    custom: {
      badge: "تخصيص وKick أكثر ترتيبًا",
      headline: ["شارات وألوان للأسماء", "واختصارات وواجهة مرتبة"],
      points: ["4 شارات رتب تفتح بالتدريج (من Scout إلى Godmode)", "ألوان وتأثيرات مخصصة للاسم", "اختصارات لوحة مفاتيح لكل مفتاح تبديل", "إخفاء العناصر الزائدة في الرئيسية والقنوات"]
    }
  }
};
