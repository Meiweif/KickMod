// The IDs also support links to the previous, more granular policy.
export const policy = [
  ['overview', 'home', [
    ['KickMod is a free, independent extension for Chrome, Edge, Opera and Firefox. You can view public statistics without a KickMod account or a Kick login. Posting messages and moderating still require the appropriate access on Kick.',
     'KickMod — бесплатное независимое расширение для Chrome, Edge, Opera и Firefox. Для просмотра открытой статистики не нужны аккаунт KickMod и вход на Kick. Чтобы писать в чат или модерировать его, нужны соответствующие права на Kick.'],
    ['This site uses sample data. It saves your language choice in this browser and uses no analytics, advertising scripts or tracking cookies. The rest of this policy describes the installed extension.',
     'На сайте показаны демонстрационные данные. Сайт запоминает выбранный язык в браузере и не использует аналитику, рекламные скрипты или файлы cookie для отслеживания. Дальше речь об установленном расширении.']
  ]],
  ['reads', 'reads', [
    ['KickMod reads visible chat, page controls, public channel and profile information, and public events such as messages, bans, timeouts and reversals. It reads your public username from the account button when available.',
     'KickMod читает видимый чат, элементы страницы, открытые сведения о каналах и профилях, сообщения и события модерации, включая баны, тайм-ауты и их отмену. Расширение узнаёт ваш публичный ник по кнопке аккаунта, когда она доступна.'],
    ["The statistics tab receives chat events from an open Kick tab or directly from Kick’s realtime provider. KickMod adds notices to the local chat view. It does not publish these notices in public chat or upload chat text, moderation history or rankings to the KickMod server.",
     "Вкладка статистики получает события из открытой вкладки Kick или напрямую от сервиса чата Kick. Расширение добавляет уведомления в чат только в вашем браузере. Оно не публикует эти уведомления в общем чате и не отправляет текст чата, историю действий или рейтинги на сервер KickMod."],
  ]],
  ['local', ['On your device', 'На устройстве'], [
    ["The statistics tab keeps detailed chat and moderation history in memory for the life of that page. Closing or reloading it ends that session. Closing the Kick tab alone may leave the statistics tab running.",
     "Вкладка статистики хранит сообщения и подробный журнал модерации в памяти до закрытия или перезагрузки этой страницы. Если закрыть только вкладку Kick, вкладка статистики может продолжить работу."],
    ["Extension storage keeps up to 12 recent channels and writes each channel’s ban and timeout totals with an update time. KickMod requests removal of the counters when the statistics page closes. An interrupted close can leave them on the device.",
     "В локальном хранилище расширения остаются до 12 недавних каналов. Туда же записываются суммарные числа банов и тайм-аутов по каналу и время обновления. При закрытии страницы статистики расширение запрашивает удаление счётчиков. При аварийном завершении они могут остаться на устройстве."],
    ['Local extension storage keeps language, switches, layout and hotkeys, your public username, chat styling, alert words and usernames, sounds, timeout length, default reasons, message templates, repeat counts and command replies.',
     'В локальном хранилище расширения остаются язык, переключатели, настройки интерфейса и клавиш, ваш ник, оформление чата, слова и ники для оповещений, звуки, длительность тайм-аута, причины блокировки, шаблоны, число повторов и ответы на команды.'],
    ['Other local data includes recent channels, counters, time on channel pages for badge progress, cached 7TV lists and recent emotes, pinned channels and sort order, reward timers, estimated Drops progress and cached event and viewer totals.',
     'Локально также хранятся недавние каналы, счётчики, время на страницах каналов для уровня значка, списки 7TV и недавние смайлы, закреплённые каналы и порядок сортировки, таймеры наград, оценка прогресса дропсов, сведения о событиях и числе зрителей.'],
    ["Kick page storage can remember the ad-blocking switch. Tab session storage can keep the settings window position and a bulk moderation task, including the channel, action, usernames, reason and results. The task can survive a reload.",
     "В хранилище страницы Kick может сохраняться настройка блокировки рекламы. Хранилище сеанса вкладки может содержать положение окна настроек и задание массовой модерации, включая канал, действие, ники, причину и результаты. Задание сохраняется при перезагрузке страницы."],
    ["The moderation list copies or saves affected usernames, excluding the acting moderator field. A separate user card can export public profile details as TXT or JSON. Files, clipboard contents and copies on other devices can outlive the session. KickMod cannot remotely clear them.",
     "В буфер обмена или TXT из журнала попадают ники получателей действий. Поле с именем модератора исключено. Из карточки пользователя можно отдельно выгрузить открытые данные профиля в TXT или JSON. Файлы, буфер обмена и копии на других устройствах могут сохраниться после сеанса. KickMod не может удалить их удалённо."],
  ]],
  ['server', ['Presence and typing', 'Присутствие и набор текста'], [
    ["Both new installation profiles start with your badge, other users’ badges, custom name color and typing indicators off. You can enable them independently. Updates can retain previous choices and older defaults.",
     "При новой установке в обоих профилях выключены свой и чужие значки, собственный цвет ника и индикатор набора. Их можно включить отдельно. При обновлении могут сохраниться прежние настройки и старые значения по умолчанию."],
    ['When your badge or name color is enabled on a channel, the extension sends your public username, channel, badge visibility, tier and color or effect to api.kickmod.dev about every 15 seconds. Showing other users’ badges requests the presence list for that channel.',
     'Если на канале включён ваш значок или цвет ника, примерно раз в 15 секунд на api.kickmod.dev передаются публичный ник, канал, видимость и уровень значка, цвет или эффект. Для показа чужих значков запрашивается список присутствующих на канале.'],
    ["The optional typing indicator sends the channel, moderator or streamer name and typing status. It sends no draft text. The public API lists current presence and typing names by channel. The service does not verify usernames.",
     "Индикатор набора передаёт канал, ник модератора или стримера и статус набора без текста черновика. Через публичный API можно узнать, кто сообщает о присутствии и наборе текста в канале. Сервис не подтверждает подлинность ников."],
    ["The service keeps these entries in memory. Presence expires after 90 seconds without an update and typing status after 4 seconds. Expired entries no longer appear in results. The service removes them on lookup or during cleanup scheduled every 10 seconds. Removal can occur after expiration.",
     "Сервис хранит записи в оперативной памяти. Без обновлений статус присутствия истекает через 90 секунд, а статус набора текста через 4 секунды. Просроченные записи исчезают из выдачи. Сервис удаляет их при запросе списка или при очистке, запланированной каждые 10 секунд. Фактическое удаление может произойти позже истечения срока."],
    ["The service counts requests by IP address and temporarily stores the IP with each presence entry to limit abuse. Web server and Cloudflare logs may separately retain IP addresses, request times and paths. These logs have their own retention settings.",
     "Для защиты от злоупотреблений сервис считает запросы по IP-адресу и временно хранит IP вместе с записью о присутствии. Веб-сервер и Cloudflare могут отдельно сохранять IP, время и путь запроса в журналах. Сроки хранения зависят от настроек этих систем."],
    ['The developer’s policy rules out selling data, sharing it for advertising, analytics and profiling. The extension includes no advertising or analytics SDK.',
     'Согласно политике разработчика, данные не продаются, не передаются для рекламы и не используются для аналитики или профилирования. В расширении нет рекламных или аналитических SDK.']
  ]],
  ['7tv', ['7TV emotes', 'Смайлы 7TV'], [
    ['With 7TV enabled by default, the extension requests global and channel emotes from 7tv.io using the channel owner’s public Kick ID. Images load from cdn.7tv.app. These requests omit your username, chat text and cookies. Like other web services, 7TV sees your IP address and has its own privacy policy.',
     'Смайлы 7TV включены по умолчанию. Расширение запрашивает на 7tv.io общие смайлы и набор канала по публичному ID владельца на Kick. Картинки загружаются с cdn.7tv.app. Ник, текст сообщений и cookie в запросы не входят. Сервис 7TV видит ваш IP-адрес и применяет собственную политику конфиденциальности.']
  ]],
  ['network', ['Kick connections', 'Соединения с Kick'], [
    ['Channel search, public data and playback use Kick.com and its subdomains. Live chat connects to Kick’s realtime servers or a provider specified by Kick, such as Pusher. Downloading a recording requests the selected playlist and video segments from the player’s media hosts.',
     'Поиск каналов, открытые данные и воспроизведение используют Kick.com и его поддомены. Чат подключается к серверам Kick или указанному Kick провайдеру, например Pusher. При скачивании записи браузер запрашивает выбранный плейлист и фрагменты видео у медиасерверов плеера.']
  ]],
  ['ads', ['Optional ad blocking', 'Блокировка рекламы'], [
    ['Ad blocking is off by default. When enabled, it adjusts Kick’s playback response, checks public channel details or stream.kick.com playlists without cookies and tries to load an ad-free version. It can mute remaining ads. It uses no external filter lists. Disabling it takes effect on the next stream.',
     'Блокировка рекламы по умолчанию выключена. При включении расширение меняет ответ Kick для плеера, проверяет открытые сведения о канале или плейлисты stream.kick.com без cookie и пытается загрузить поток без рекламы. Оставшаяся реклама может заглушаться. Внешние списки фильтров не используются. Отключение действует со следующего стрима.']
  ]],
  ['drops', ['Drops and Events', 'Дропсы и события'], [
    ['Both widgets start off on fresh installations. When enabled, hovering over their sidebar links requests public campaigns, events and per-game counts from Kick without sign-in cookies. Reward images load from Kick’s CDN. Drops progress is estimated locally from viewing time and visible progress on Kick.',
     'При новой установке оба виджета выключены. После включения при наведении на ссылки в боковом меню запрашиваются открытые кампании, события и статистика по играм без авторизационных cookie. Картинки наград загружаются из CDN Kick. Прогресс дропсов оценивается локально по времени просмотра и видимым данным на Kick.']
  ]],
  ['tools', ['Actions on Kick', 'Действия на Kick'], [
    ['Quick replies send saved text through Kick’s chat box when you click a preset. Configured command replies can post automatically. Bulk moderation runs ban or unban commands through Kick’s chat with your permissions. Auto-accept can press the chat rules button for you.',
     'Быстрые ответы отправляют сохранённый текст через чат Kick при нажатии на шаблон. Настроенные ответы на команды могут отправляться автоматически. Массовая модерация выполняет команды бана и разбана через чат Kick с вашими правами. Автопринятие правил нажимает за вас кнопку согласия.']
  ]],
  ['permissions', ['Permissions', 'Разрешения'], [
    ['Storage saves preferences. At first install, tab and scripting permissions let KickMod start on open Kick.com pages and show setup once. Tab access opens or focuses channel statistics and identifies the extension’s own statistics tabs. Network rules set the origin and referrer for its realtime connections and strip cookies from its requests to Kick. Host permissions cover Kick, its realtime servers and api.kickmod.dev.',
     'Доступ к хранилищу нужен для настроек. При первой установке доступ к вкладкам и запуску скриптов позволяет активировать KickMod на открытых страницах Kick.com и один раз показать окно настройки. Доступ к вкладкам позволяет открывать и находить страницы статистики расширения. Сетевые правила задают источник и адрес перехода для соединений чата и удаляют cookie из запросов расширения к Kick. Доступ к сайтам охватывает Kick, серверы чата и api.kickmod.dev.']
  ]],
  ['choices', 'choices', [
    ["To stop sharing presence, turn off both your badge and name color. KickMod attempts to withdraw your entry. Without an update it expires after 90 seconds. Disable other users’ badges, typing and 7TV separately to stop those lookups.",
     "Чтобы перестать сообщать о присутствии, выключите свой значок и цвет ника. KickMod попытается отозвать запись. Без обновлений она истечёт через 90 секунд. Для прекращения остальных запросов отключите показ чужих значков, индикатор набора и 7TV по отдельности."],
    ['Uninstalling removes local extension storage. You can clear data saved by the Kick page and this website in your browser’s site settings.',
     'Удаление расширения очищает его локальное хранилище. Данные страницы Kick и этого сайта можно удалить в настройках сайтов в браузере.']
  ]],
  ['children', ['Children and policy changes', 'Дети и изменения политики'], [
    ['KickMod is not intended for children under 13. The developer states that it does not knowingly collect their data and will update this policy and its date if data practices change.',
     'KickMod не предназначен для детей младше 13 лет. По заявлению разработчика, он намеренно не собирает их данные и обновит политику и дату при изменении порядка обработки данных.']
  ]],
  ['contact', 'contacts', []]
];
