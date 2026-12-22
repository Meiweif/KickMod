// The changelog: every release, newest first (pages/options shows it as a timeline).
//   version  "1.1.3"
//   date     the release day as "YYYY-MM-DD"; options.js shows it with the reader's language's
//            month names (Intl), so no per-language date text is stored. null hides the date.
//   kinds    one per item, in the same order as every language's list. See KINDS in options.js.
//            (1.1.2 and 1.1.3 follow docs/RELEASE_NOTES_*.md)
//   items    { language: [[title, text], ...] }; a language left out shows the English list
//   note     optional { language: text }, shown under the release's notes
const KICKMOD_UPDATES = [
  {
    version: "1.3.0",
    date: "2026-12-22",
    kinds: [
      "added", "added", "added", "added", "added", "added", "added", "added", "added", "added",
      "improved", "improved", "improved", "improved", "improved", "improved", "improved", "improved", "improved", "improved",
      "fixed", "fixed", "fixed", "fixed", "fixed", "fixed", "fixed", "fixed"
    ],
    items: {
      en: [
        ["Editable timeout durations", "Click the minute value on any existing timeout preset in settings to change its duration directly."],
        ["Drag to moderate", "Drag a message to the right to delete it, time out the sender or ban them. Set up to five timeout durations and try them in the chat preview."],
        ["Viewer and Moderator profiles", "At first launch, pick a profile for watching or moderating streams and choose whose KickMod badges appear in chat."],
        ["Chat width", "Set the desktop chat sidebar to 300–600 px or restore Kick’s default width."],
        ["Send and keep", "Press Ctrl+Enter to send a message and leave it in the chat box for editing or resending."],
        ["Repeat messages", "You can send the same message twice in a row. Channel limits still apply."],
        ["Dim deleted messages", "Slightly darken the entire row, including the username and badges, without a red tint."],
        ["Interactive keyboard", "Press or click a key to see its shortcut or assign an action. Kick’s player shortcuts are marked separately."],
        ["Catch up to live", "Playback speeds up slightly when you fall behind and eases back if the buffer runs low. Choose Auto or a delay of 2–5 seconds."],
        ["Volume boost", "Use Shift + wheel or the on-screen slider to raise the volume to 200% on supported videos. The indicator turns orange above 100%."],
        ["Enable or disable KickMod", "Turn KickMod on or off across open Kick tabs without reloading the stream."],
        ["Deleted messages and mod actions", "One switch controls both message visibility and moderation notices. Your previous settings stay in effect until you use the switch."],
        ["Chat activity", "Hover over the viewer count to see how many people chatted in the last 15 minutes and how many messages arrive per minute."],
        ["7TV emotes", "The picker opens and closes smoothly above the chat box, even when switching between Kick and 7TV emotes."],
        ["Settings on Kick", "The taller, darker window keeps its tint as you drag it. Save, load and reset controls sit together on the Home tab."],
        ["Moderation settings", "Set the quick timeout duration under Standard. The channel field and Open statistics button now sit together below the ban counter."],
        ["Extension popup", "The status and settings button are easier to spot. Opening the language menu no longer resizes the popup."],
        ["Channel analytics", "The selected channel is shown in the header. The activity chart, moderator rankings and action log are easier to read on narrow screens."],
        ["Rewards, Drops and Events", "Updated sidebar panels make countdowns, reward progress and live events easier to scan."],
        ["Playback speed", "The speed menu now matches Kick’s player settings."],
        ["Sorting followed channels", "Sorting by viewer count works again in Kick’s updated sidebar. The sort button highlights on hover even when sorting is active."],
        ["Chat toolbar", "Search, Quick Buttons and bulk ban tools stay in the same order after a reload."],
        ["Pause with Alt", "Holding Alt no longer pauses chat while Chat Settings or Identity is open."],
        ["Space after seeking", "After clicking a seek button, Space plays or pauses the stream or recording instead of seeking again."],
        ["Download VOD", "The full button label stays visible on narrow screens."],
        ["Player shortcuts", "Custom shortcuts no longer override Kick’s player keys, such as M for mute or F for fullscreen."],
        ["Channel detection", "KickMod no longer treats pages like Rewards Hub or Settings as channels or shows typing activity there."],
        ["Leave a review", "The popup link opens KickMod’s listing in the Chrome Web Store."]
      ],
      ru: [
        ["Редактирование длительности тайм-аутов", "Нажмите на количество минут у любого готового варианта тайм-аута в настройках, чтобы изменить его значение."],
        ["Модерация слайдером", "Потяните сообщение вправо, чтобы удалить его, выдать тайм-аут или забанить автора. Задайте до пяти вариантов тайм-аута и проверьте их в окне предпросмотра."],
        ["Профили «Зритель» и «Модератор»", "При первом запуске выберите профиль для просмотра или модерации стримов и настройте видимость значков KickMod в чате."],
        ["Ширина чата", "На компьютере можно задать ширину чата от 300 до 600 пикселей или вернуть стандартную ширину Kick."],
        ["Отправка с сохранением текста", "Нажмите Ctrl+Enter, чтобы отправить сообщение и оставить текст в поле ввода для правки или повторной отправки."],
        ["Повтор сообщений", "Одно и то же сообщение можно отправить дважды подряд. Ограничения канала по-прежнему действуют."],
        ["Затемнение удалённых сообщений", "Можно слегка затемнить всю строку вместе с ником и значками, без красной подсветки."],
        ["Интерактивная клавиатура", "Выберите клавишу, чтобы посмотреть или назначить действие. Горячие клавиши плеера Kick отмечены отдельно."],
        ["Сокращение задержки стрима", "Если вы отстали от эфира, плеер слегка ускоряет видео и сбавляет скорость при нехватке буфера. Выберите авторежим или задержку от 2 до 5 секунд."],
        ["Громкость до 200%", "На поддерживаемых видео настройте громкость ползунком или колёсиком мыши с зажатым Shift. Выше 100% индикатор становится оранжевым."],
        ["Включение без перезагрузки", "Включайте и выключайте KickMod сразу на всех открытых вкладках Kick, не прерывая стрим."],
        ["Удалённые сообщения и действия модераторов", "Один переключатель управляет показом сообщений и уведомлений. Пока вы его не трогаете, действуют прежние настройки."],
        ["Активность чата", "Наведите курсор на число зрителей, чтобы увидеть сколько человек написали в чат за 15 минут и сколько сообщений приходит в минуту."],
        ["Смайлы 7TV", "Меню плавно открывается и закрывается над полем ввода, в том числе при переключении между смайлами Kick и 7TV."],
        ["Настройки на Kick", "Окно стало выше и темнее, а при перемещении не меняет цвет. На «Главной» кнопки сохранения, загрузки и сброса настроек теперь рядом."],
        ["Настройки модерации", "Время быстрого тайм-аута задаётся в стандартном режиме. Поле канала и кнопка «Открыть статистику» теперь рядом под счётчиком банов."],
        ["Меню расширения", "Статус и кнопка настроек стали заметнее. При выборе языка размер окна больше не меняется."],
        ["Аналитика канала", "Выбранный канал виден в шапке. График активности, рейтинг модераторов и журнал действий удобнее читать на узких экранах."],
        ["Награды, дропсы и события", "В обновлённых панелях проще следить за таймерами, прогрессом получения наград и текущими событиями."],
        ["Скорость воспроизведения", "Меню скорости теперь выглядит так же, как настройки плеера Kick."],
        ["Сортировка подписок", "В новой боковой панели Kick снова работает сортировка по числу зрителей. Кнопка подсвечивается при наведении даже при включённой сортировке."],
        ["Кнопки в шапке чата", "Поиск, быстрые кнопки и массовый бан остаются в одном порядке после перезагрузки страницы."],
        ["Пауза по Alt", "Удержание Alt больше не ставит чат на паузу, пока открыты настройки чата или меню профиля в чате."],
        ["Пробел после перемотки", "После нажатия кнопки перемотки пробел снова ставит стрим или запись на паузу и возобновляет просмотр."],
        ["Скачивание записи", "Надпись на кнопке скачивания записи теперь видна целиком и на узких экранах."],
        ["Горячие клавиши плеера", "Пользовательские сочетания больше не мешают клавишам плеера Kick. Например, M по-прежнему отключает звук, а F включает полноэкранный режим."],
        ["Распознавание каналов", "KickMod больше не принимает страницы наград и настроек за каналы и не показывает там индикатор набора текста."],
        ["Ссылка для отзыва", "Кнопка «Оставить отзыв» в меню расширения открывает страницу KickMod в Интернет-магазине Chrome."]
      ],
      tr: [
        ["Düzenlenebilir susturma süreleri", "Ayarlarda kayıtlı bir susturma süresini değiştirmek için dakika değerine tıklayın."],
        ["Sürükleyerek moderasyon", "Mesajı silmek, göndereni susturmak veya yasaklamak için sağa sürükleyin. En fazla beş farklı süre belirleyip örnek sohbette deneyebilirsiniz."],
        ["İzleyici ve Moderatör profilleri", "İlk kurulumda yayını izlemek veya yönetmek için bir profil seçin ve sohbette hangi KickMod rozetlerinin görüneceğini belirleyin."],
        ["Sohbet genişliği", "Bilgisayarda sohbet panelinin genişliğini 300–600 piksel arasında ayarlayın veya Kick’in varsayılan genişliğine dönün."],
        ["Gönder ve metni koru", "Ctrl+Enter ile gönderdiğiniz mesaj giriş alanında kalır. Metni düzenleyebilir veya tekrar gönderebilirsiniz."],
        ["Mesajı tekrarlama", "Aynı mesajı art arda iki kez gönderebilirsiniz. Kanalın sohbet sınırları geçerliliğini korur."],
        ["Silinen mesajları karartma", "Silinen mesaj satırını kullanıcı adı ve rozetlerle birlikte hafifçe karartabilirsiniz. Satır kırmızıya dönmez."],
        ["Etkileşimli klavye", "Bir tuşa atanmış işlemi görmek veya yeni bir işlem atamak için tuşu seçin. Kick oynatıcısının kısayolları ayrıca işaretlenir."],
        ["Canlı yayına yetişme", "Geride kaldığınızda oynatma biraz hızlanır, arabellekte az video kalınca yavaşlar. Otomatik ayarı veya 2–5 saniyelik bir gecikme seçin."],
        ["%200’e kadar ses", "Desteklenen videolarda ekrandaki kaydırıcıyla veya Shift ve fare tekerleğiyle sesi artırın. %100’ün üzerinde gösterge turuncuya döner."],
        ["Anında açma ve kapatma", "KickMod’u tüm açık Kick sekmelerinde yayını yeniden yüklemeden açıp kapatabilirsiniz."],
        ["Silinen mesajlar ve moderasyon işlemleri", "Mesajları ve moderasyon bildirimlerini artık tek anahtar yönetiyor. Anahtarı değiştirene kadar eski tercihleriniz korunur."],
        ["Sohbet etkinliği", "Son 15 dakikada kaç farklı kişinin yazdığını ve dakikadaki mesaj sayısını görmek için izleyici sayısının üzerine gelin."],
        ["7TV ifadeleri", "Kick ve 7TV ifadeleri arasında geçiş yaparken de menü sohbet kutusunun üzerinde akıcı biçimde açılıp kapanır."],
        ["Kick’te ayarlar", "Ayarlar penceresi artık daha yüksek ve koyu, sürüklerken rengi değişmiyor. Kaydetme, yükleme ve sıfırlama düğmeleri ana sayfada yan yana."],
        ["Moderasyon ayarları", "Hızlı susturma süresini Standart modda ayarlayın. Kanal alanı ve istatistikleri açma düğmesi artık yasaklama sayacının altında yan yana."],
        ["Eklenti menüsü", "Durum ve ayarlar düğmesi daha belirgin. Dil listesini açtığınızda pencerenin boyutu değişmiyor."],
        ["Kanal istatistikleri", "Seçili kanal başlıkta görünür. Etkinlik grafiğini, moderatör sıralamasını ve işlem günlüğünü dar ekranlarda okumak daha kolay."],
        ["Ödüller, Drop’lar ve etkinlikler", "Yenilenen yan panellerde geri sayımları, ödül ilerlemesini ve devam eden etkinlikleri takip etmek daha kolay."],
        ["Oynatma hızı", "Hız menüsü artık Kick oynatıcısının ayarlarıyla aynı görünüme sahip."],
        ["Takip edilen kanalları sıralama", "Kick’in yeni kenar çubuğunda izleyici sayısına göre sıralama tekrar çalışıyor. Sıralama açıkken de düğme üzerine gelince vurgulanıyor."],
        ["Sohbet araç çubuğu", "Arama, hızlı düğmeler ve toplu yasaklama araçlarının sırası sayfa yenilendiğinde değişmiyor."],
        ["Alt ile duraklatma", "Sohbet ayarları veya kimlik menüsü açıkken Alt tuşunu basılı tutmak sohbeti duraklatmıyor."],
        ["İleri veya geri sardıktan sonra boşluk tuşu", "Sarma düğmesine tıkladıktan sonra boşluk tuşu yayını veya kaydı tekrar duraklatıp sürdürüyor."],
        ["Yayın kaydını indirme", "İndirme düğmesinin metni dar ekranlarda da tam olarak görünüyor."],
        ["Oynatıcı kısayolları", "Özel kısayollar artık Kick oynatıcısının tuşlarını devre dışı bırakmıyor. M ile sesi kapatabilir, F ile tam ekrana geçebilirsiniz."],
        ["Kanal algılama", "KickMod artık ödüller ve ayarlar gibi sayfaları kanal olarak algılamıyor ve bu sayfalarda yazma göstergesini göstermiyor."],
        ["Değerlendirme bağlantısı", "Eklenti menüsündeki değerlendirme düğmesi KickMod’un Chrome Web Mağazası sayfasını açıyor."]
      ],
      zh: [
        ["编辑禁言时长", "在设置中点击任一现有禁言预设的分钟数，即可直接修改时长。"],
        ["拖动管理聊天", "向右拖动消息即可删除消息、禁言或封禁发送者。可设置最多五种禁言时长，并在示例聊天中试用。"],
        ["观众和管理员配置", "首次设置时，可根据观看或管理直播的需要选择配置，并决定在聊天中显示谁的 KickMod 徽章。"],
        ["聊天栏宽度", "在电脑上可将聊天栏宽度设为 300 至 600 像素，也可恢复 Kick 的默认宽度。"],
        ["发送并保留文本", "按 Ctrl+Enter 发送消息后，文字会保留在输入框中，方便修改或再次发送。"],
        ["重复发送消息", "可以连续两次发送相同的消息。频道的聊天限制仍然有效。"],
        ["调暗已删除的消息", "可稍微调暗已删除消息所在的整行，包括用户名和徽章，不再标红。"],
        ["交互式键盘", "选择按键即可查看或分配操作。Kick 播放器的默认快捷键会单独标出。"],
        ["追上直播进度", "落后于直播时，播放器会稍微加速，缓冲不足时会降低速度。可选择自动调整或将延迟设为 2 至 5 秒。"],
        ["音量增强", "在支持的视频上，使用屏幕上的滑块或按住 Shift 滚动鼠标滚轮，可将音量提高到 200%。超过 100% 时，音量指示器会变为橙色。"],
        ["即时开关", "在所有已打开的 Kick 标签页中启用或停用 KickMod，无需重新加载直播。"],
        ["已删除的消息和管理通知", "现在可用一个开关控制消息和管理通知的显示。切换前会保留原来的设置。"],
        ["聊天活跃度", "将鼠标悬停在观众人数上，即可查看最近 15 分钟的独立发言人数和每分钟的消息数。"],
        ["7TV 表情", "表情面板会在输入框上方平滑展开和收起，切换 Kick 和 7TV 表情时也一样。"],
        ["Kick 页面内的设置", "设置窗口更高、背景更暗，拖动时颜色保持不变。首页的保存、加载和重置按钮现在集中在一起。"],
        ["管理设置", "快速禁言时长已移至标准管理模式下。频道输入框和打开统计页面的按钮并排显示在封禁计数器下方。"],
        ["扩展菜单", "扩展状态和设置按钮更加醒目。打开语言列表时，窗口大小保持不变。"],
        ["频道统计", "当前频道显示在顶部。在窄屏上也能轻松查看活跃度图表、管理员排名和操作日志。"],
        ["奖励、掉宝和活动", "侧栏面板采用新布局，方便查看倒计时、奖励进度和正在进行的活动。"],
        ["播放速度", "倍速菜单的外观与 Kick 播放器设置保持一致。"],
        ["关注频道排序", "在 Kick 新版侧栏中可以再次按观众人数排序。启用排序后，鼠标悬停时按钮仍会高亮。"],
        ["聊天工具栏", "刷新页面后，搜索、快捷按钮和批量封禁工具的顺序保持不变。"],
        ["按 Alt 暂停聊天", "打开聊天设置或身份菜单时，按住 Alt 不再暂停聊天。"],
        ["快进或后退后的空格键", "点击快进或后退按钮后，按空格键会暂停或继续播放直播或回放，不会再次跳转。"],
        ["下载回放", "窄屏上也能完整显示下载回放按钮的文字。"],
        ["播放器快捷键", "自定义快捷键不再覆盖 Kick 播放器的默认按键，例如按 M 静音、按 F 全屏。"],
        ["频道识别", "KickMod 不再将奖励中心、设置等页面识别为频道，也不会在这些页面显示正在输入的提示。"],
        ["评价链接", "点击扩展菜单中的评价按钮即可打开 KickMod 在 Chrome 应用商店的页面。"]
      ],
      ja: [
        ["タイムアウト時間の編集", "設定で登録済みのタイムアウト時間の分数をクリックすると、その場で変更できます。"],
        ["ドラッグでモデレーション", "メッセージを右にドラッグして、削除や投稿者のタイムアウト、BAN ができます。タイムアウト時間は最大5つまで登録でき、チャットのプレビューで試せます。"],
        ["視聴者とモデレーターのプロファイル", "初回起動時に視聴用かモデレーション用の設定を選び、チャットに誰の KickMod バッジを表示するか決められます。"],
        ["チャットの幅", "パソコンではチャット欄の幅を 300～600 px の範囲で調整したり、Kick の標準幅に戻したりできます。"],
        ["送信後もテキストを残す", "Ctrl+Enter で送信すると入力欄に文章が残り、すぐに編集や再送ができます。"],
        ["同じメッセージの再送", "同じメッセージを2回続けて送れます。チャンネルの送信制限は引き続き適用されます。"],
        ["削除済みメッセージを暗く表示", "赤く強調せず、ユーザー名やバッジを含む行全体を少し暗くできます。"],
        ["キーボードからの割り当て", "画面上のキーを選んで、割り当ての確認や変更ができます。Kick プレイヤーのショートカットには専用の印が付きます。"],
        ["ライブに追いつく", "配信に遅れると再生速度が少し上がり、バッファが少なくなると速度が下がります。遅延は自動または2～5秒から選べます。"],
        ["音量ブースト", "対応動画では画面上のスライダーか、Shift キーとマウスホイールで音量を 200% まで上げられます。100% を超えると表示がオレンジ色になります。"],
        ["有効・無効の即時切り替え", "配信を再読み込みせずに、開いているすべての Kick タブで KickMod のオンとオフを切り替えられます。"],
        ["削除済みメッセージとモデレーション通知", "両方の表示を1つのスイッチにまとめました。切り替えるまでは以前の設定がそれぞれ維持されます。"],
        ["チャットの利用状況", "視聴者数にカーソルを合わせると、直近15分間の発言者数と1分あたりのメッセージ数が表示されます。"],
        ["7TV エモート", "入力欄の上でメニューが滑らかに開閉します。Kick と 7TV の切り替えもスムーズになりました。"],
        ["Kick 上の設定画面", "設定ウィンドウが縦に広がり、移動中も暗い色合いを保ちます。ホームでは保存、読み込み、リセットのボタンが横に並びます。"],
        ["モデレーション設定", "クイックタイムアウトの時間は標準モードで設定できます。BAN カウンターの下にチャンネル入力欄と統計を開くボタンを並べました。"],
        ["拡張機能のポップアップ", "動作状況と設定ボタンが見つけやすくなりました。言語メニューを開いてもウィンドウの大きさが変わりません。"],
        ["チャンネル分析", "選択中のチャンネルをヘッダーに表示します。幅の狭い画面でもアクティビティグラフ、モデレーターの順位、操作履歴が読みやすくなりました。"],
        ["報酬、Drops、イベント", "サイドパネルで残り時間、報酬の進捗、開催中のイベントを確認しやすくなりました。"],
        ["再生速度", "速度メニューの見た目を Kick プレイヤーの設定に合わせました。"],
        ["フォロー中のチャンネルの並べ替え", "Kick の新しいサイドバーでも視聴者数順に並べ替えられます。並べ替え中もボタンにカーソルを合わせると色が変わります。"],
        ["チャットのツールバー", "再読み込み後も検索、クイックボタン、一括 BAN の順序が変わりません。"],
        ["Alt キーで一時停止", "チャット設定やプロフィール設定を開いている間は、Alt キーを長押ししてもチャットが止まりません。"],
        ["シーク後のスペースキー", "早送りや巻き戻しのボタンを押した後も、スペースキーでライブやアーカイブを一時停止、再開できます。"],
        ["アーカイブのダウンロード", "幅の狭い画面でもダウンロードボタンの文字がすべて表示されます。"],
        ["プレイヤーのショートカット", "カスタムショートカットが Kick プレイヤーのキー操作を妨げなくなりました。M でミュート、F で全画面表示に切り替えられます。"],
        ["チャンネルの判定", "報酬や設定などのページをチャンネルと誤認して入力中の表示を出す問題を修正しました。"],
        ["レビューを書く", "ポップアップのリンクから Chrome ウェブストアの KickMod ページが開きます。"]
      ],
      es: [
        ["Editar la duración de los silencios", "Haz clic en los minutos de cualquier silencio predefinido en los ajustes para cambiar su duración."],
        ["Moderación por arrastre", "Arrastra un mensaje a la derecha para borrarlo, silenciar al autor o expulsarlo. Define hasta cinco duraciones y pruébalas en la vista previa."],
        ["Perfiles de espectador y moderador", "Al iniciar KickMod por primera vez, elige un perfil para ver o moderar directos y decide qué insignias de KickMod se muestran en el chat."],
        ["Ancho del chat", "En el ordenador, ajusta el ancho del chat entre 300 y 600 px o restaura el valor predeterminado de Kick."],
        ["Enviar y conservar el texto", "Pulsa Ctrl+Enter para enviar el mensaje y dejar el texto en el cuadro de chat por si quieres editarlo o reenviarlo."],
        ["Repetir mensajes", "Puedes enviar el mismo mensaje dos veces seguidas. Se mantienen los límites del canal."],
        ["Atenuar mensajes borrados", "Oscurece ligeramente toda la fila, incluidos el nombre y las insignias, sin teñirla de rojo."],
        ["Teclado interactivo", "Selecciona una tecla para ver su función o asignarle una acción. Los atajos del reproductor de Kick tienen una marca propia."],
        ["Volver al directo", "Si te quedas atrás, el reproductor acelera un poco y vuelve a bajar la velocidad si queda poco vídeo en el búfer. Elige el modo automático o un retraso de 2 a 5 segundos."],
        ["Volumen hasta el 200 %", "En vídeos compatibles, sube el volumen con el deslizador en pantalla o con Mayús y la rueda del ratón. Por encima del 100 %, el indicador se vuelve naranja."],
        ["Activación inmediata", "Activa o desactiva KickMod en todas las pestañas abiertas de Kick sin recargar el directo."],
        ["Mensajes borrados y acciones de moderación", "Un solo interruptor controla la visibilidad de los mensajes y los avisos de moderación. Tus preferencias anteriores se mantienen hasta que lo cambies."],
        ["Actividad del chat", "Pasa el cursor por el número de espectadores para ver cuántas personas escribieron en los últimos 15 minutos y cuántos mensajes se envían por minuto."],
        ["Emoticonos de 7TV", "El menú se abre y se cierra con suavidad encima del cuadro de chat, incluso al cambiar entre Kick y 7TV."],
        ["Ajustes en Kick", "La ventana es más alta y oscura y mantiene el tono al moverla. En Inicio, los botones para guardar, cargar y restablecer los ajustes están juntos."],
        ["Ajustes de moderación", "La duración del silencio rápido se ajusta en el modo estándar. El campo del canal y el botón para abrir las estadísticas aparecen juntos bajo el contador de expulsiones."],
        ["Menú de la extensión", "El estado y el botón de ajustes destacan más. El menú ya no cambia de tamaño al elegir el idioma."],
        ["Estadísticas del canal", "El canal seleccionado aparece en la cabecera. El gráfico de actividad, la clasificación de moderadores y el registro de acciones se leen mejor en pantallas estrechas."],
        ["Recompensas, Drops y eventos", "Los paneles laterales renovados facilitan el seguimiento de las cuentas atrás, el progreso de las recompensas y los eventos en curso."],
        ["Velocidad de reproducción", "El menú de velocidad tiene el mismo aspecto que los ajustes del reproductor de Kick."],
        ["Orden de los canales seguidos", "La nueva barra lateral de Kick vuelve a ordenar los canales por espectadores. El botón se ilumina al pasar el cursor incluso con la opción activa."],
        ["Barra de herramientas del chat", "La búsqueda, los botones rápidos y las expulsiones en bloque mantienen el mismo orden al recargar la página."],
        ["Pausa con Alt", "Mantener Alt pulsada ya no pausa el chat si están abiertos los ajustes del chat o el menú de identidad."],
        ["Barra espaciadora tras avanzar o retroceder", "Después de usar los botones de avance o retroceso, la barra espaciadora vuelve a pausar o reanudar el directo o la grabación."],
        ["Descargar vídeo", "El texto completo del botón de descarga se ve incluso en pantallas estrechas."],
        ["Atajos del reproductor", "Los atajos personalizados ya no interfieren con las teclas del reproductor de Kick, como M para silenciar o F para ver a pantalla completa."],
        ["Detección de canales", "KickMod ya no confunde las páginas de recompensas o ajustes con canales ni muestra allí el indicador de escritura."],
        ["Dejar una reseña", "El enlace del menú de la extensión abre la página de KickMod en Chrome Web Store."]
      ],
      ar: [
        ["تعديل مدة الكتم المؤقت", "انقر على عدد الدقائق لأي مدة كتم محفوظة في الإعدادات لتعديلها مباشرة."],
        ["الإشراف بالسحب", "اسحب الرسالة إلى اليمين لحذفها أو كتم مرسلها مؤقتًا أو حظره. يمكنك تحديد خمس مدد كتم كحد أقصى وتجربتها في معاينة الدردشة."],
        ["ملفّا المشاهد والمشرف", "عند التشغيل الأول، اختر إعدادات المشاهدة أو الإشراف وحدّد شارات KickMod التي تظهر في الدردشة."],
        ["عرض الدردشة", "على الكمبيوتر، اضبط عرض الشريط الجانبي للدردشة بين 300 و600 بكسل أو استعد العرض الافتراضي في Kick."],
        ["الإرسال مع الاحتفاظ بالنص", "اضغط على Ctrl+Enter لإرسال الرسالة وإبقاء النص في حقل الكتابة لتعديله أو إرساله مجددًا."],
        ["تكرار الرسائل", "يمكنك إرسال الرسالة نفسها مرتين متتاليتين. تظل قيود القناة سارية."],
        ["تعتيم الرسائل المحذوفة", "خفّف سطوع السطر بأكمله قليلًا، بما فيه اسم المستخدم والشارات، من دون تلوينه بالأحمر."],
        ["لوحة مفاتيح تفاعلية", "اختر مفتاحًا لعرض وظيفته أو إسناد إجراء إليه. لاختصارات مشغّل Kick علامة خاصة."],
        ["اللحاق بالبث المباشر", "يتسارع التشغيل قليلًا عند التأخر عن البث ويبطؤ إذا أوشك المخزون المؤقت على النفاد. اختر الوضع التلقائي أو تأخيرًا من ثانيتين إلى 5 ثوانٍ."],
        ["رفع الصوت حتى 200٪", "استخدم شريط الصوت على الشاشة أو عجلة الفأرة مع مفتاح Shift لرفع الصوت في مقاطع الفيديو المدعومة. يتحول المؤشر إلى البرتقالي عند تجاوز 100٪."],
        ["التفعيل الفوري", "فعّل KickMod أو أوقفه في كل علامات تبويب Kick المفتوحة من دون إعادة تحميل البث."],
        ["الرسائل المحذوفة وإجراءات الإشراف", "مفتاح واحد يتحكم في ظهور الرسائل وإشعارات الإشراف. تبقى اختياراتك السابقة سارية حتى تغيّر وضع المفتاح."],
        ["نشاط الدردشة", "مرّر المؤشر فوق عدد المشاهدين لمعرفة عدد المشاركين في الدردشة خلال آخر 15 دقيقة وعدد الرسائل في الدقيقة."],
        ["رموز 7TV التعبيرية", "تفتح القائمة وتغلق بسلاسة فوق حقل الكتابة، حتى عند التبديل بين رموز Kick و7TV."],
        ["الإعدادات على Kick", "أصبحت النافذة أطول وأغمق وثبت لونها أثناء تحريكها. تظهر أزرار الحفظ والتحميل وإعادة الضبط معًا في الصفحة الرئيسية."],
        ["إعدادات الإشراف", "اضبط مدة الكتم السريع في الوضع العادي. يظهر حقل القناة وزر فتح الإحصاءات جنبًا إلى جنب أسفل عدّاد الحظر."],
        ["قائمة الإضافة", "أصبح من الأسهل رؤية حالة الإضافة وزر الإعدادات. لم يعد فتح قائمة اللغات يغيّر حجم النافذة."],
        ["إحصاءات القناة", "تظهر القناة المحددة أعلى الصفحة. أصبحت قراءة مخطط النشاط وترتيب المشرفين وسجل الإجراءات أسهل على الشاشات الضيقة."],
        ["المكافآت والجوائز والفعاليات", "تسهّل اللوحات الجانبية المحدّثة متابعة الوقت المتبقي والتقدم نحو المكافآت والفعاليات الجارية."],
        ["سرعة التشغيل", "تطابق قائمة السرعة الآن تصميم إعدادات مشغّل Kick."],
        ["فرز القنوات المتابَعة", "عاد الفرز حسب عدد المشاهدين للعمل في الشريط الجانبي الجديد. يتغير لون الزر عند تمرير المؤشر فوقه حتى أثناء تفعيل الفرز."],
        ["شريط أدوات الدردشة", "يبقى ترتيب البحث والأزرار السريعة وأدوات الحظر الجماعي ثابتًا بعد إعادة تحميل الصفحة."],
        ["الإيقاف المؤقت بمفتاح Alt", "لم يعد الضغط المطوّل على Alt يوقف الدردشة عند فتح إعدادات الدردشة أو قائمة الهوية."],
        ["مفتاح المسافة بعد التقديم أو الترجيع", "بعد استخدام أزرار التقديم أو الترجيع، يعود مفتاح المسافة إلى إيقاف البث أو التسجيل مؤقتًا واستئناف تشغيله."],
        ["تنزيل التسجيل", "يظهر نص زر التنزيل كاملًا حتى على الشاشات الضيقة."],
        ["اختصارات المشغّل", "لم تعد الاختصارات المخصصة تتعارض مع مفاتيح مشغّل Kick مثل M لكتم الصوت وF لملء الشاشة."],
        ["التعرّف على القنوات", "لم يعد KickMod يتعامل مع صفحات مثل المكافآت والإعدادات على أنها قنوات أو يعرض فيها مؤشر الكتابة."],
        ["كتابة مراجعة", "يفتح الرابط في قائمة الإضافة صفحة KickMod في سوق Chrome الإلكتروني."]
      ],
      pl: [
        ["Edycja czasu wyciszenia", "Kliknij liczbę minut przy dowolnym zapisanym czasie wyciszenia w ustawieniach, aby od razu go zmienić."],
        ["Moderacja przez przeciąganie", "Przeciągnij wiadomość w prawo, aby ją usunąć, wyciszyć autora lub go zbanować. Ustaw do pięciu czasów wyciszenia i wypróbuj je w podglądzie czatu."],
        ["Profile widza i moderatora", "Przy pierwszym uruchomieniu wybierz ustawienia do oglądania lub moderowania transmisji i zdecyduj, czyje odznaki KickMod będą widoczne na czacie."],
        ["Szerokość czatu", "Na komputerze ustaw szerokość panelu czatu w zakresie 300–600 px lub przywróć domyślną szerokość na Kicku."],
        ["Wysyłanie z zachowaniem tekstu", "Naciśnij Ctrl+Enter, aby wysłać wiadomość i zachować tekst w polu czatu do edycji lub ponownego wysłania."],
        ["Powtarzanie wiadomości", "Możesz wysłać tę samą wiadomość dwa razy z rzędu. Limity kanału nadal obowiązują."],
        ["Przyciemnianie usuniętych wiadomości", "Lekko przyciemnij cały wiersz wraz z nazwą użytkownika i odznakami, bez czerwonego tła."],
        ["Interaktywna klawiatura", "Wybierz klawisz, aby sprawdzić jego funkcję lub przypisać mu działanie. Skróty odtwarzacza Kick mają osobne oznaczenia."],
        ["Nadrabianie opóźnienia", "Odtwarzacz nieco przyspiesza, gdy zostajesz w tyle, i zwalnia, gdy w buforze zostaje mało materiału. Wybierz tryb automatyczny lub opóźnienie od 2 do 5 sekund."],
        ["Głośność do 200%", "W obsługiwanych filmach zwiększaj głośność suwakiem na ekranie lub kółkiem myszy z wciśniętym klawiszem Shift. Powyżej 100% wskaźnik zmienia kolor na pomarańczowy."],
        ["Natychmiastowe przełączanie", "Włączaj i wyłączaj KickMod we wszystkich otwartych kartach Kick bez odświeżania transmisji."],
        ["Usunięte wiadomości i działania moderatorów", "Jeden przełącznik steruje widocznością wiadomości i powiadomień o moderacji. Poprzednie ustawienia obowiązują do chwili jego użycia."],
        ["Aktywność na czacie", "Najedź na liczbę widzów, aby sprawdzić, ile osób pisało w ciągu ostatnich 15 minut i ile wiadomości pojawia się na minutę."],
        ["Emotki 7TV", "Menu płynnie otwiera się i zamyka nad polem czatu, także przy przełączaniu między emotkami Kick i 7TV."],
        ["Ustawienia na Kicku", "Wyższe i ciemniejsze okno zachowuje odcień podczas przesuwania. Na stronie głównej przyciski zapisu, wczytywania i resetowania ustawień są obok siebie."],
        ["Ustawienia moderacji", "Czas szybkiego wyciszenia ustawisz w trybie standardowym. Pod licznikiem banów obok pola kanału znajdziesz przycisk otwierający statystyki."],
        ["Menu rozszerzenia", "Łatwiej zauważyć stan rozszerzenia i przycisk ustawień. Otwarcie listy języków nie zmienia już rozmiaru okna."],
        ["Statystyki kanału", "Wybrany kanał widać w nagłówku. Na wąskich ekranach łatwiej odczytać wykres aktywności, ranking moderatorów i dziennik działań."],
        ["Nagrody, Dropy i wydarzenia", "W odświeżonych panelach bocznych łatwiej śledzić pozostały czas, postępy w zdobywaniu nagród i trwające wydarzenia."],
        ["Prędkość odtwarzania", "Menu prędkości wygląda teraz tak samo jak ustawienia odtwarzacza Kick."],
        ["Sortowanie obserwowanych kanałów", "W nowym panelu bocznym Kick znów działa sortowanie według liczby widzów. Przycisk podświetla się po najechaniu także przy włączonym sortowaniu."],
        ["Pasek narzędzi czatu", "Wyszukiwanie, szybkie przyciski i narzędzia do masowego banowania zachowują kolejność po odświeżeniu strony."],
        ["Wstrzymywanie czatu klawiszem Alt", "Przytrzymanie Alt nie wstrzymuje już czatu, gdy otwarte są ustawienia czatu lub menu tożsamości."],
        ["Spacja po przewinięciu", "Po kliknięciu przycisku przewijania spacja znów wstrzymuje i wznawia transmisję lub nagranie."],
        ["Pobieranie nagrania", "Cały napis na przycisku pobierania jest widoczny także na wąskich ekranach."],
        ["Skróty odtwarzacza", "Własne skróty nie kolidują już ze skrótami odtwarzacza Kick, takimi jak M do wyciszania dźwięku czy F do włączania pełnego ekranu."],
        ["Rozpoznawanie kanałów", "KickMod nie traktuje już stron nagród ani ustawień jak kanałów i nie wyświetla tam wskaźnika pisania."],
        ["Dodawanie opinii", "Link w menu rozszerzenia otwiera stronę KickMod w Chrome Web Store."]
      ]
    }
  },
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
