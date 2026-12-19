// The changelog: every release, newest first (pages/options shows it as a timeline).
//   version  "1.1.3"
//   date     the release day as "YYYY-MM-DD"; options.js shows it with the reader's language's
//            month names (Intl), so no per-language date text is stored. null hides the date.
//   kinds    one per item, in the same order as every language's list: "added" | "fixed" | "changed"
//            (1.1.2 and 1.1.3 follow docs/RELEASE_NOTES_*.md)
//   items    { language: [[title, text], ...] }; a language left out shows the English list
//   note     optional { language: text }, shown under the release's notes
const KICKMOD_UPDATES = [
  {
    version: "1.2.0",
    date: "2026-12-18",
    kinds: ["changed", "added", "added", "fixed", "fixed"],
    items: {
      en: [
        ["Settings on Kick", "Open the settings window beside Replay or from the extension popup. Drag the title bar to move it."],
        ["Chat and moderation", "Check the character count as you type. Moderators can configure command replies and bulk actions."],
        ["Player tools", "Show hidden viewer counts, use the audio compressor or choose a download quality for a recording."],
        ["Updated Kick layout", "Restored the header button, reward timers, chat tools, session stats and playback controls on the redesigned site."],
        ["Chat hover actions", "Hiding Pin or Delete no longer leaves a dot when the last action disappears."]
      ],
      ru: [
        ["Настройки на Kick", "Откройте настройки рядом с Replay или из меню расширения. Окно можно перетащить за заголовок."],
        ["Чат и модерация", "При вводе виден счётчик символов. Модераторы могут настроить ответы на команды и массовые действия."],
        ["Инструменты плеера", "Включите показ скрытого числа зрителей, используйте аудиокомпрессор или выберите качество скачиваемой записи."],
        ["Новый интерфейс Kick", "Восстановлены кнопка в шапке, таймеры наград, инструменты чата, статистика сессии и управление плеером."],
        ["Значки в чате", "Если скрыть «Закрепить» или «Удалить» и на панели не останется кнопок, при наведении на сообщение больше не появится точка."]
      ]
    }
  },
  {
    version: "1.1.3",
    date: "2026-12-05",
    kinds: ["added", "added", "added", "added", "added", "added", "added", "added", "added", "added", "added", "fixed", "fixed"],
    // other languages show the English list until they are translated
    items: {
      en: [
        ["Ad blocking (optional)", "Plays Kick's ad-free stream for live streams and VODs instead of the one with ads stitched in. Off by default; turn it on in the popup."],
        ["Chat search", "Search and filter the chat by text, username or message type, right inside the chat."],
        ["Quick buttons", "Save message presets in the popup and send them to chat from a button by the chat title."],
        ["Session chat stats", "Unique chatters and messages per minute under the player, with averages and peaks on hover."],
        ["Drops widget", "Hover the sidebar's Drops link to see running campaigns, rewards and your estimated watch progress."],
        ["Events widget", "Hover the sidebar's Events link to see live events with viewer and stream numbers."],
        ["Following tools", "Sort followed channels by viewers and pin favourites to the top of the sidebar."],
        ["Keyword alerts", "Outline messages with your keywords or from chosen users, with an optional sound."],
        ["Rewards countdown", "A countdown on Kick's rewards button, kept in sync with Kick's rewards window."],
        ["7TV emotes in the message box", "Emotes you type show as pictures before you send."],
        ["Auto-accept chat rules", "Kick's chat rules panel is accepted for you."],
        ["Chat rows stay apart", "Overlapping rows in the chat are measured again and put back in place."],
        ["Rest on restricted pages", "On 403 or region-restricted channel pages, KickMod's timers and watchers stop."]
      ],
      ru: [
        ["Блокировка рекламы (по желанию)", "Для трансляций и записей включается версия потока Kick без вшитой рекламы. По умолчанию выключено; включается в окне расширения."],
        ["Поиск по чату", "Поиск и фильтр сообщений по тексту, нику и типу прямо в чате."],
        ["Быстрые кнопки", "Сохраняйте шаблоны сообщений в окне расширения и отправляйте их в чат кнопкой у заголовка чата."],
        ["Статистика чата за сессию", "Уникальные авторы и сообщения в минуту под плеером; средние и пиковые значения при наведении."],
        ["Виджет дропсов", "Наведите на ссылку Drops в боковой панели: активные кампании, награды и примерный прогресс просмотра."],
        ["Виджет событий", "Наведите на ссылку Events в боковой панели: события в эфире с числом зрителей и трансляций."],
        ["Инструменты подписок", "Сортировка отслеживаемых каналов по зрителям и закрепление избранных вверху панели."],
        ["Оповещения по словам", "Подсветка сообщений с вашими словами или от выбранных пользователей, по желанию со звуком."],
        ["Отсчёт наград", "Отсчёт на кнопке наград Kick, сверяемый с окном наград Kick."],
        ["Смайлы 7TV в поле ввода", "Набранные смайлы видны картинками ещё до отправки."],
        ["Автопринятие правил чата", "Панель правил чата Kick принимается автоматически."],
        ["Строки чата не наезжают", "Наложившиеся строки чата заново измеряются и встают на место."],
        ["Пауза на закрытых страницах", "На страницах каналов с ошибкой 403 или региональным ограничением таймеры и наблюдатели KickMod останавливаются."]
      ]
    }
  },
  {
    version: "1.1.2",
    date: "2026-12-03",
    kinds: ["added", "added", "added", "fixed", "added", "added", "fixed", "changed"],
    items: {
      en: [
        ["7TV emotes in chat", "Global and channel 7TV emotes now show as pictures in chat, with their own switch in the popup."],
        ["Emote and emoji picker", "A new button by the message box opens 7TV emotes and emoji, with search and recently used."],
        ["Deleted messages stay readable", "With the public moderation feed on, deleted messages are shown struck through, and the statistics log lists them."],
        ["Steady reading position", "When bans remove messages while you read older ones, the chat stays put, even under a pinned message, with no flicker."],
        ["Settings search", "Find any switch in the popup by typing its name."],
        ["Cleaner Home page", "Hide the live viewers pill or the category stream rows, and select mini-chat text without losing the highlight."],
        ["Smoother chat pause", "Releasing a pause with no new messages no longer nudges the chat."],
        ["Calmer defaults", "New installs start with fewer features switched on; your existing settings stay as they are."]
      ],
      ru: [
        ["Смайлы 7TV в чате", "Глобальные и канальные смайлы 7TV теперь показываются картинками в чате; для них есть отдельный переключатель."],
        ["Выбор смайлов и эмодзи", "Новая кнопка у поля сообщения открывает смайлы 7TV и эмодзи с поиском и недавними."],
        ["Удалённые сообщения остаются читаемыми", "При включённой публичной ленте модерации удалённые сообщения видны зачёркнутыми и попадают в журнал статистики."],
        ["Позиция чтения не сбивается", "Когда баны убирают сообщения, пока вы читаете старые, чат остаётся на месте, даже под закреплённым сообщением, и не мигает."],
        ["Поиск по настройкам", "Найдите любой переключатель в окне расширения по названию."],
        ["Чище главная страница", "Скрывайте счётчик зрителей или ряды стримов по категориям и выделяйте текст в мини-чате без сброса выделения."],
        ["Мягче пауза чата", "Снятие паузы без новых сообщений больше не сдвигает чат."],
        ["Спокойные настройки по умолчанию", "При новой установке включено меньше функций; ваши настройки сохраняются как есть."]
      ],
      tr: [
        ["Sohbette 7TV ifadeleri", "Genel ve kanala özel 7TV ifadeleri artık sohbette resim olarak görünür; açılır pencerede kendi anahtarı vardır."],
        ["İfade ve emoji seçici", "Mesaj kutusunun yanındaki yeni düğme, arama ve son kullanılanlarla 7TV ifadelerini ve emojileri açar."],
        ["Silinen mesajlar okunabilir", "Herkese açık moderasyon akışı açıkken silinen mesajlar üstü çizili görünür ve istatistik kaydında listelenir."],
        ["Okuma konumu sabit kalır", "Eski mesajları okurken banlar mesajları kaldırsa da sohbet, sabitlenmiş mesajın altında bile yerinde kalır; titreme olmaz."],
        ["Ayarlarda arama", "Açılır pencerede istediğiniz anahtarı adını yazarak bulun."],
        ["Daha temiz ana sayfa", "İzleyici sayacını veya kategori yayın sıralarını gizleyin ve mini sohbette seçimi kaybetmeden metin seçin."],
        ["Daha yumuşak duraklatma", "Yeni mesaj yokken duraklatmayı bırakmak artık sohbeti kaydırmaz."],
        ["Sade varsayılanlar", "Yeni kurulumlarda daha az özellik açık gelir; mevcut ayarlarınız olduğu gibi kalır."]
      ],
      zh: [
        ["聊天中的 7TV 表情", "全局和频道的 7TV 表情现在会以图片显示在聊天中，弹窗里有独立开关。"],
        ["表情与 Emoji 选择器", "消息框旁的新按钮可打开 7TV 表情和 Emoji，支持搜索和最近使用。"],
        ["已删除消息仍可阅读", "开启公开管理动态后，已删除的消息以删除线显示，并列入统计日志。"],
        ["阅读位置保持稳定", "阅读旧消息时，即使封禁移除了消息，聊天也保持原位（置顶消息下方也是如此），不再闪烁。"],
        ["设置搜索", "在弹窗中输入名称即可找到任意开关。"],
        ["更清爽的首页", "可隐藏直播观众浮标或分类直播行，在迷你聊天中选择文字时高亮不再丢失。"],
        ["更平滑的聊天暂停", "没有新消息时解除暂停，聊天不再轻微跳动。"],
        ["更克制的默认设置", "新安装默认开启的功能更少；现有设置保持不变。"]
      ],
      ja: [
        ["チャットで7TVエモート", "グローバルとチャンネルの7TVエモートがチャットに画像で表示されます。ポップアップに専用スイッチがあります。"],
        ["エモート・絵文字ピッカー", "メッセージ欄の新しいボタンから、検索と最近使ったもの付きで7TVエモートと絵文字を開けます。"],
        ["削除されたメッセージも読める", "公開モデレーションフィードがオンなら、削除されたメッセージは取り消し線付きで表示され、統計ログにも載ります。"],
        ["読んでいる位置を保持", "過去のメッセージを読んでいる間にBANで削除があっても、固定メッセージの下でもチャットは動かず、ちらつきません。"],
        ["設定の検索", "ポップアップのどのスイッチも名前を入力して見つけられます。"],
        ["すっきりしたホーム", "視聴者数の表示やカテゴリ別の配信列を隠せます。ミニチャットの文字選択も消えません。"],
        ["なめらかな一時停止", "新着がないまま停止を解除しても、チャットがずれなくなりました。"],
        ["控えめな初期設定", "新規インストールではオンになる機能が少なくなりました。今の設定はそのままです。"]
      ],
      es: [
        ["Emotes de 7TV en el chat", "Los emotes globales y de canal de 7TV se ven como imágenes en el chat, con su propio interruptor en el popup."],
        ["Selector de emotes y emojis", "Un botón nuevo junto al cuadro de mensaje abre emotes de 7TV y emojis, con búsqueda y usados recientemente."],
        ["Mensajes borrados legibles", "Con el registro público de moderación activado, los mensajes borrados se ven tachados y aparecen en el registro de estadísticas."],
        ["Posición de lectura estable", "Si los bans quitan mensajes mientras lees los antiguos, el chat no se mueve, ni bajo un mensaje fijado, y no parpadea."],
        ["Búsqueda de ajustes", "Encuentra cualquier interruptor del popup escribiendo su nombre."],
        ["Inicio más limpio", "Oculta el contador de espectadores o las filas de directos por categoría y selecciona texto del minichat sin perder el resaltado."],
        ["Pausa más suave", "Soltar la pausa sin mensajes nuevos ya no mueve el chat."],
        ["Ajustes iniciales discretos", "Las instalaciones nuevas empiezan con menos funciones activadas; tus ajustes se mantienen."]
      ],
      ar: [
        ["رموز 7TV في الدردشة", "تظهر رموز 7TV العامة ورموز القناة كصور في الدردشة، ولها مفتاح خاص في النافذة."],
        ["منتقي الرموز والإيموجي", "زر جديد بجانب مربع الرسالة يفتح رموز 7TV والإيموجي مع البحث والمستخدمة مؤخرًا."],
        ["الرسائل المحذوفة تبقى مقروءة", "عند تشغيل سجل الإشراف العام تظهر الرسائل المحذوفة مشطوبة وتُدرج في سجل الإحصاءات."],
        ["موضع القراءة ثابت", "إذا أزال الحظر رسائل أثناء قراءتك للقديمة تبقى الدردشة في مكانها، حتى تحت رسالة مثبتة، دون وميض."],
        ["البحث في الإعدادات", "اعثر على أي مفتاح في النافذة بكتابة اسمه."],
        ["صفحة رئيسية أنظف", "أخفِ عدّاد المشاهدين أو صفوف البث حسب الفئة، وحدّد نص الدردشة المصغّرة دون أن يضيع التحديد."],
        ["إيقاف مؤقت أكثر سلاسة", "إنهاء الإيقاف دون رسائل جديدة لم يعد يحرّك الدردشة."],
        ["إعدادات افتراضية أهدأ", "تبدأ التثبيتات الجديدة بميزات مفعّلة أقل، وتبقى إعداداتك الحالية كما هي."]
      ],
      pl: [
        ["Emotki 7TV na czacie", "Globalne i kanałowe emotki 7TV są teraz obrazkami na czacie i mają własny przełącznik w okienku."],
        ["Wybór emotek i emoji", "Nowy przycisk przy polu wiadomości otwiera emotki 7TV i emoji, z wyszukiwarką i ostatnio używanymi."],
        ["Usunięte wiadomości do odczytu", "Przy włączonym publicznym podglądzie moderacji usunięte wiadomości są przekreślone i trafiają do dziennika statystyk."],
        ["Stabilne miejsce czytania", "Gdy bany usuwają wiadomości, a czytasz starsze, czat stoi w miejscu, także pod przypiętą wiadomością, i nie miga."],
        ["Wyszukiwarka ustawień", "Znajdź dowolny przełącznik w okienku, wpisując jego nazwę."],
        ["Czystsza strona główna", "Ukryj licznik widzów lub rzędy streamów z kategorii i zaznaczaj tekst w mini-czacie bez utraty zaznaczenia."],
        ["Płynniejsza pauza", "Zwolnienie pauzy bez nowych wiadomości nie przesuwa już czatu."],
        ["Spokojniejsze ustawienia domyślne", "Nowe instalacje startują z mniejszą liczbą włączonych funkcji; Twoje ustawienia zostają."]
      ]
    }
  },
  {
    version: "1.1.1",
    date: "2026-12-02",
    kinds: ["changed", "changed", "fixed", "fixed", "changed"],
    items: {
      en: [
        ["Home Page Performance", "Channel chat and analytics handlers are now disabled on the Home page and directory routes, eliminating feed and mini-chat scroll lag."],
        ["Instant scroll-to-pause", "Chat pauses on the very first wheel-up tick, with no bounce and no repeated pause flicker at the bottom."],
        ["Alt pause respects the sidebar", "Holding Alt no longer pauses chat while the stream chat sidebar is collapsed."],
        ["Unified reply highlights", "Role and reply borders now wrap the entire “Replying to …” card, without double borders or highlights on self-replies."],
        ["Redesigned progression badges", "Scout, Hyper, Mod and Godmode get new metallic/neon icons and unlock at 0h, 24h, 7d and 30d."]
      ],
      ru: [
        ["Оптимизация главной страницы", "Обработчики чата и аналитики теперь отключаются на главной странице и в разделах каталога — прокрутка ленты и встроенный мини-чат работают без тормозов."],
        ["Мгновенная пауза при прокрутке", "Чат встаёт на паузу с первого щелчка колёсиком вверх: без рывков и повторного мигания кнопки паузы внизу списка."],
        ["Alt-пауза учитывает состояние чата", "Удержание Alt больше не ставит чат на паузу, когда боковая панель чата свёрнута."],
        ["Единая подсветка ответов", "Рамки ролей и ответов теперь охватывают всю карточку «Replying to …» целиком — без двойных контуров и без подсветки ваших собственных ответов."],
        ["Новые значки прогресса", "Значки Scout, Hyper, Mod и Godmode получили обновлённый дизайн и открываются через 0 ч, 24 ч, 7 дн. и 30 дн."]
      ],
      tr: [
        ["Ana sayfa performansı", "Sohbet ve analiz işleyicileri artık Ana Sayfa'da ve dizin sayfalarında devre dışı kalır; akış ve gömülü mini sohbet takılmadan kayar."],
        ["Anında kaydırarak duraklatma", "Sohbet, tekerleğin ilk yukarı adımında duraklar; sekme yok, altta tekrar eden duraklatma titremesi yok."],
        ["Alt duraklatma kenar çubuğuna uyar", "Yayın sohbeti kenar çubuğu daraltılmışken Alt'a basmak artık sohbeti duraklatmaz."],
        ["Birleşik yanıt vurguları", "Rol ve yanıt kenarlıkları artık tüm “Replying to …” kartını sarar; çift kenarlık ve kendi yanıtlarında vurgu yok."],
        ["Yeniden tasarlanan ilerleme rozetleri", "Scout, Hyper, Mod ve Godmode yeni metalik/neon simgeler alır; 0 sa, 24 sa, 7 gün ve 30 günde açılır."]
      ],
      zh: [
        ["首页性能优化", "聊天和分析处理程序现在会在主页和目录页面停用，信息流与内嵌迷你聊天的滚动不再卡顿。"],
        ["滚动即时暂停", "滚轮第一次向上即暂停聊天，无回弹，底部也不再反复闪烁暂停。"],
        ["Alt 暂停遵循侧边栏", "直播聊天侧边栏折叠时，按住 Alt 不再暂停聊天。"],
        ["统一的回复高亮", "角色和回复边框现在包裹整张“Replying to …”卡片，不再出现双重边框，自我回复也不再高亮。"],
        ["全新进阶徽章", "Scout、Hyper、Mod 和 Godmode 换上全新的金属/霓虹图标，分别在 0 小时、24 小时、7 天和 30 天解锁。"]
      ],
      ja: [
        ["ホームページの最適化", "チャットと分析のハンドラーをホームとディレクトリ画面で無効化し、フィードや埋め込みミニチャットのスクロールの重さを解消しました。"],
        ["スクロールで即停止", "ホイールを最初に上へ回した瞬間にチャットが停止。跳ね返りがなく、下端での停止のちらつきもありません。"],
        ["Alt 停止はサイドバーに対応", "ストリームのチャットサイドバーを閉じている間は、Alt を押してもチャットが停止しません。"],
        ["返信ハイライトを統一", "ロールと返信の枠が「Replying to …」カード全体を囲み、二重枠や自分への返信のハイライトがなくなりました。"],
        ["進行バッジを刷新", "Scout・Hyper・Mod・Godmode を新しいメタリック／ネオンのアイコンに変更。解放は 0時間・24時間・7日・30日です。"]
      ],
      es: [
        ["Rendimiento de la página de inicio", "Los controladores del chat y de la analítica ahora se desactivan en la página de inicio y en las rutas del directorio, eliminando los tirones al desplazar el feed y el minichat integrado."],
        ["Pausa instantánea al desplazar", "El chat se pausa con el primer giro de la rueda hacia arriba, sin rebote y sin parpadeos repetidos de pausa al final."],
        ["Pausa con Alt respeta la barra", "Mantener Alt ya no pausa el chat cuando la barra lateral del chat del directo está contraída."],
        ["Resaltado de respuestas unificado", "Los bordes de rol y de respuesta rodean toda la tarjeta «Replying to …», sin bordes dobles ni resaltado en autorrespuestas."],
        ["Insignias de progreso rediseñadas", "Scout, Hyper, Mod y Godmode estrenan iconos metálicos/neón y se desbloquean a las 0 h, 24 h, 7 d y 30 d."]
      ],
      ar: [
        ["تحسين أداء الصفحة الرئيسية", "أصبحت معالجات الدردشة والتحليلات معطّلة الآن في الصفحة الرئيسية وصفحات الدليل، مما يزيل بطء التمرير في الخلاصة والدردشة المصغّرة المدمجة."],
        ["إيقاف فوري عند التمرير", "تتوقف الدردشة عند أول نقرة عجلة للأعلى، دون ارتداد ودون وميض متكرر للإيقاف في الأسفل."],
        ["إيقاف Alt يراعي الشريط الجانبي", "لم يعد الضغط على Alt يوقف الدردشة أثناء طيّ الشريط الجانبي لدردشة البث."],
        ["إبراز موحّد للردود", "تحيط حدود الأدوار والردود الآن ببطاقة «Replying to …» كاملة، دون حدود مزدوجة ودون إبراز للردود على النفس."],
        ["شارات تقدّم بتصميم جديد", "تحصل Scout وHyper وMod وGodmode على أيقونات معدنية/نيون جديدة وتُفتح عند 0 س و24 س و7 أيام و30 يومًا."]
      ],
      pl: [
        ["Wydajność strony głównej", "Procedury obsługi czatu i analityki są teraz wyłączane na stronie głównej i w podstronach katalogu, co usuwa przycinanie przy przewijaniu feedu i wbudowanego mini-czatu."],
        ["Natychmiastowa pauza przy przewijaniu", "Czat zatrzymuje się przy pierwszym obrocie kółka w górę, bez odbicia i bez powtarzającego się migotania pauzy na dole."],
        ["Pauza Alt uwzględnia panel", "Przytrzymanie Alt nie zatrzymuje już czatu, gdy boczny panel czatu streama jest zwinięty."],
        ["Spójne podświetlenie odpowiedzi", "Ramki ról i odpowiedzi obejmują teraz całą kartę „Replying to …”, bez podwójnych ramek i bez podświetlania odpowiedzi do siebie."],
        ["Nowe odznaki postępu", "Scout, Hyper, Mod i Godmode dostały nowe metaliczne/neonowe ikony i odblokowują się po 0 h, 24 h, 7 dniach i 30 dniach."]
      ]
    }
  },
  {
    version: "1.1.0",
    date: "2026-12-02",
    kinds: ["added", "added", "added", "added", "added", "added", "added", "added", "added"],
    items: {
      en: [
        ["Live analytics", "Bans, timeouts, chat activity and moderator charts update in real time."],
        ["Public moderation feed", "Bans, timeouts, unbans and untimeouts appear in chat for everyone, not only moderators."],
        ["Moderator typing indicator", "See when a moderator is writing, right in the empty message box."],
        ["Hold Alt to pause chat", "Messages stay put while you moderate, then catch up on release."],
        ["Chat smoothness 1–10", "Pick how softly new messages glide in, even in a fast chat."],
        ["Custom hotkeys", "Bind any key to any KickMod switch and flip it without opening the popup."],
        ["Shift + Wheel volume", "Hold Shift and scroll over the player to change its volume."],
        ["Badges and effects", "A KickMod badge that grows with your time on Kick, plus nickname colours and effects."],
        ["Cleaner Kick", "Hide any Kick element on its own, including “Connecting to chatroom…”."]
      ],
      ru: [
        ["Живая аналитика", "Баны, тайм-ауты, активность чата и графики модераторов обновляются в реальном времени."],
        ["Публичная лента модерации", "Баны, тайм-ауты, разбаны и снятия тайм-аута видны в чате всем, а не только модераторам."],
        ["Индикатор набора у модераторов", "Видно, когда модератор пишет, прямо в пустом поле сообщения."],
        ["Пауза чата по Alt", "Сообщения не уезжают, пока вы модерируете, и догоняют после отпускания."],
        ["Плавность чата 1–10", "Выберите, как мягко появляются новые сообщения, даже в быстром чате."],
        ["Свои горячие клавиши", "Назначьте любую клавишу любому переключателю KickMod и меняйте его без открытия окна."],
        ["Громкость на Shift + колесо", "Зажмите Shift и крутите колесо над плеером, чтобы менять громкость."],
        ["Значки и эффекты", "Значок KickMod, который растёт вместе с вашим временем на Kick, а также цвета и эффекты ника."],
        ["Чище Kick", "Скрывайте любой элемент Kick отдельно, включая «Connecting to chatroom…»."]
      ],
      tr: [
        ["Canlı analiz", "Banlar, zaman aşımları, sohbet etkinliği ve moderatör grafikleri gerçek zamanlı güncellenir."],
        ["Herkese açık moderasyon akışı", "Ban, zaman aşımı, ban kaldırma ve zaman aşımı kaldırma sohbette yalnızca moderatörlere değil herkese görünür."],
        ["Moderatör yazıyor göstergesi", "Bir moderatörün yazdığını boş mesaj kutusunda görün."],
        ["Alt ile sohbeti duraklatma", "Siz moderasyon yaparken mesajlar yerinde kalır, bıraktığınızda yetişir."],
        ["Sohbet akıcılığı 1–10", "Hızlı bir sohbette bile yeni mesajların ne kadar yumuşak kayacağını seçin."],
        ["Özel kısayollar", "Herhangi bir KickMod anahtarına istediğiniz tuşu atayın, açılır pencereyi açmadan değiştirin."],
        ["Shift + Tekerlek ses", "Shift tuşuna basıp oynatıcı üzerinde kaydırarak sesi değiştirin."],
        ["Rozetler ve efektler", "Kick'teki sürenizle büyüyen KickMod rozeti, ayrıca takma ad renkleri ve efektleri."],
        ["Daha temiz Kick", "“Connecting to chatroom…” dahil her Kick öğesini ayrı ayrı gizleyin."]
      ],
      zh: [
        ["实时分析", "封禁、禁言、聊天活跃度和管理员图表实时更新。"],
        ["公开的管理动态", "封禁、禁言、解封和解除禁言会显示在聊天中，所有人可见，而不只是管理员。"],
        ["管理员输入提示", "在空的消息框中看到管理员正在输入。"],
        ["按住 Alt 暂停聊天", "管理时消息保持原位，松开后自动跟上。"],
        ["聊天流畅度 1–10", "即使聊天很快，也可选择新消息滑入的柔和程度。"],
        ["自定义快捷键", "为任意 KickMod 开关绑定按键，无需打开弹窗即可切换。"],
        ["Shift + 滚轮调音量", "按住 Shift 并在播放器上滚动即可调节音量。"],
        ["徽章与特效", "随你在 Kick 上的时长成长的 KickMod 徽章，以及昵称颜色和特效。"],
        ["更清爽的 Kick", "可单独隐藏任意 Kick 元素，包括“Connecting to chatroom…”。"]
      ],
      ja: [
        ["ライブ分析", "BAN、タイムアウト、チャットの動き、モデレーターのグラフがリアルタイムで更新されます。"],
        ["公開モデレーションフィード", "BAN、タイムアウト、BAN解除、タイムアウト解除がモデレーターだけでなく全員のチャットに表示されます。"],
        ["モデレーターの入力中表示", "モデレーターが入力中なのを、空のメッセージ欄で確認できます。"],
        ["Alt 長押しでチャット停止", "モデレーション中はメッセージが動かず、離すと追いつきます。"],
        ["チャットのなめらかさ 1–10", "流れの速いチャットでも、新着メッセージの滑らかさを選べます。"],
        ["カスタムホットキー", "KickMod の各スイッチに好きなキーを割り当て、ポップアップなしで切り替えられます。"],
        ["Shift + ホイールで音量", "Shift を押しながらプレーヤー上でスクロールすると音量を変更できます。"],
        ["バッジとエフェクト", "Kick での利用時間とともに成長する KickMod バッジ、ニックネームの色とエフェクト。"],
        ["すっきりした Kick", "「Connecting to chatroom…」を含む Kick の各要素を個別に非表示にできます。"]
      ],
      es: [
        ["Analítica en vivo", "Bans, expulsiones temporales, actividad del chat y gráficos de moderadores se actualizan en tiempo real."],
        ["Registro público de moderación", "Bans, expulsiones, desbans y levantamientos aparecen en el chat para todos, no solo para moderadores."],
        ["Indicador de escritura de moderadores", "Mira cuándo escribe un moderador, en el propio cuadro de mensaje vacío."],
        ["Mantén Alt para pausar el chat", "Los mensajes no se mueven mientras moderas y se ponen al día al soltar."],
        ["Fluidez del chat 1–10", "Elige con qué suavidad entran los mensajes nuevos, incluso en un chat rápido."],
        ["Atajos personalizados", "Asigna cualquier tecla a cualquier interruptor de KickMod y actívalo sin abrir el popup."],
        ["Volumen con Shift + rueda", "Mantén Shift y desplaza sobre el reproductor para cambiar el volumen."],
        ["Insignias y efectos", "Una insignia de KickMod que crece con tu tiempo en Kick, además de colores y efectos de nombre."],
        ["Kick más limpio", "Oculta cada elemento de Kick por separado, incluido «Connecting to chatroom…»."]
      ],
      ar: [
        ["تحليلات مباشرة", "تتحدّث الحظورات والإيقافات المؤقتة ونشاط الدردشة ومخططات المشرفين لحظة بلحظة."],
        ["سجل إشراف عام", "تظهر الحظورات والإيقافات المؤقتة وفكّ الحظر وإلغاء الإيقاف في الدردشة للجميع وليس للمشرفين فقط."],
        ["مؤشر كتابة المشرفين", "شاهد متى يكتب المشرف مباشرة في مربع الرسالة الفارغ."],
        ["إيقاف الدردشة بمفتاح Alt", "تبقى الرسائل في مكانها أثناء الإشراف ثم تلحق بعد الإفلات."],
        ["سلاسة الدردشة 1–10", "اختر نعومة ظهور الرسائل الجديدة حتى في دردشة سريعة."],
        ["اختصارات مخصصة", "اربط أي مفتاح بأي مفتاح تبديل في KickMod وبدّله دون فتح النافذة."],
        ["الصوت بـ Shift + العجلة", "اضغط Shift ومرّر فوق المشغّل لتغيير مستوى الصوت."],
        ["شارات وتأثيرات", "شارة KickMod تكبر مع وقتك على Kick، إضافةً إلى ألوان وتأثيرات للاسم."],
        ["Kick أنظف", "أخفِ أي عنصر في Kick على حدة، بما فيه «Connecting to chatroom…»."]
      ],
      pl: [
        ["Analityka na żywo", "Bany, wyciszenia, aktywność czatu i wykresy moderatorów odświeżają się w czasie rzeczywistym."],
        ["Publiczny podgląd moderacji", "Bany, wyciszenia, odbanowania i zdjęcia wyciszeń widać na czacie dla wszystkich, nie tylko moderatorów."],
        ["Wskaźnik pisania moderatora", "Zobacz, kiedy moderator pisze, w pustym polu wiadomości."],
        ["Alt wstrzymuje czat", "Wiadomości nie uciekają podczas moderacji i nadrabiają po puszczeniu."],
        ["Płynność czatu 1–10", "Wybierz, jak miękko wsuwają się nowe wiadomości, także na szybkim czacie."],
        ["Własne skróty", "Przypisz dowolny klawisz do dowolnego przełącznika KickMod i zmieniaj go bez otwierania okienka."],
        ["Głośność: Shift + kółko", "Przytrzymaj Shift i przewijaj nad odtwarzaczem, aby zmienić głośność."],
        ["Odznaki i efekty", "Odznaka KickMod rosnąca wraz z Twoim czasem na Kicku oraz kolory i efekty nicku."],
        ["Czystszy Kick", "Ukrywaj każdy element Kicka osobno, także „Connecting to chatroom…”."]
      ]
    }
  },
  {
    version: "1.0.0",
    date: "2026-06-05",
    kinds: ["added", "changed"],
    items: {
      en: [
        ["Initial release", "The first stable version of the KickMod extension for Kick.com."],
        ["Live moderation log", "Track bans, timeouts, and basic channel chat activity in real time."]
      ],
      ru: [
        ["Первый релиз", "Первая стабильная версия расширения KickMod для Kick.com."],
        ["Журнал модерации в реальном времени", "Отслеживание банов, тайм-аутов и основной активности чата канала в реальном времени."]
      ]
    },
    note: {
      en: "No Kick login, cookies or tokens are read or sent. All settings stay locally in your browser.",
      ru: "Логин, cookies и токены Kick не читаются и не передаются. Все настройки хранятся локально в вашем браузере."
    }
  }
];
