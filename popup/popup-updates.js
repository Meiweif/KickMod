// "What's new" content. Describes the current version only.
const KICKMOD_UPDATES = [
  {
    version: "1.1.0",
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
  }
];
