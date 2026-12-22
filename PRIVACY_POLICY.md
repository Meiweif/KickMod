# KickMod — Chat & Mod Analytics — Privacy Policy / Политика конфиденциальности

**Last updated / Дата обновления:** December 22, 2026 / 22 декабря 2026 г.  
**Extension version / Версия расширения:** 1.3.0  
**Developer / Разработчик:** Meiweif — meiweif@proton.me  
**Website / Сайт:** https://kickmod.dev

---

## English

### Overview

KickMod — Chat & Mod Analytics (“the Extension”) is a free browser extension for Chrome, Microsoft Edge, Opera and Firefox that adds moderation tools, live statistics and chat improvements to [Kick.com](https://kick.com). No KickMod account is needed. Sending messages and moderating through Kick require the appropriate permissions on Kick.

### What the Extension reads

- **Public Kick data**: public channel information, public user profiles and the channel's public chat events (messages, bans, timeouts, unbans), requested from Kick without cookies (`credentials: "omit"`). The Extension also removes any `cookie` header from its own requests to kick.com.
- **Kick pages you open**: it reads the visible chat and page elements to add badges, colours, notices and to hide the elements you choose. KickMod processes the visible chat locally and does not send its text to the developer.
- **Your public username** comes from the Kick account button when available. It supports local display, role checks and optional presence and typing features.

The statistics tab receives chat events from an open Kick tab or directly from Kick’s realtime provider. KickMod adds notices to the local chat view. It does not publish these notices in public chat or upload chat text, moderation history or rankings to the KickMod server.

### What is stored on your device

The extension uses local browser storage (`chrome.storage.local`) for the following data. The sections below describe network requests and exports.

| Data | Purpose |
|------|---------|
| Interface language, on/off switches, hidden-element choices, quick-timeout length, default ban reason, smoothness level | Remember your settings |
| Hotkey bindings and their display names | Custom hotkeys |
| Nickname colour/effect, badge and highlight choices | Appearance of your chat name |
| Your Kick username (as seen on the page) | Dashboard pages have no avatar, so it is remembered |
| Recent channels and timestamped ban and timeout totals for statistics pages | Quick access and counters |
| Seconds spent on Kick channel pages | Decides your badge tier (Scout → Godmode) |
| Copies of 7TV emote lists, recently used emotes and emoji | Show emotes quickly and fill the picker |
| Quick button presets, command replies and cooldowns | Quick buttons by the chat title |
| Highlight keywords, highlighted usernames, outline colour and alert sound | Keyword alerts |
| Pinned channels and sort order of the Following list | Following tools |
| Reward names, states and reset times read from Kick's rewards window | Rewards countdown |
| Minutes watched per drop campaign | Drops widget progress estimate |
| Last list of live events and per-game viewer totals | Events widget opens with numbers at once |

The Ad blocking switch is also copied to kick.com's own `localStorage` (`kickmod:adblock` = `1` or `0`), because the script that runs in the page cannot read extension storage. It holds only that on/off value.

The search and session statistics tools in Kick chat read messages on that page. They do not save a permanent chat transcript.

The statistics tab keeps detailed chat and moderation history in memory for the life of that page. Closing or reloading it ends that session. Closing the Kick tab alone may leave the statistics tab running.

Extension storage keeps up to 12 recent channels and writes each channel’s ban and timeout totals with an update time. KickMod requests removal of the counters when the statistics page closes. An interrupted close can leave them on the device.

The Kick tab’s `sessionStorage` can keep the settings window position and a bulk moderation task, including the channel, action, usernames, reason and results. The task can survive a reload.

The moderation list copies or saves affected usernames, excluding the acting moderator field. A separate user card can export public profile details as TXT or JSON. Files, clipboard contents and copies on other devices can outlive the session. KickMod cannot remotely clear them.

### What is sent to the KickMod server (`https://api.kickmod.dev`)

Both new installation profiles start with your badge, other users’ badges, custom name color and typing indicators off. You can enable them independently. Updates can retain previous choices and older defaults.

When you share a badge or name color on a channel, the extension sends your public username, the channel, badge visibility, tier and color or effect about every 15 seconds. Displaying other users’ badges requests the channel’s presence list.

The optional typing indicator sends the channel, moderator or streamer name and typing status. It sends no draft text. The public API lists current presence and typing names by channel. The service does not verify usernames.

The service keeps these entries in memory. Presence expires after 90 seconds without an update and typing status after 4 seconds. Expired entries no longer appear in results. The service removes them on lookup or during cleanup scheduled every 10 seconds. Removal can occur after expiration.

The service counts requests by IP address and temporarily stores the IP with each presence entry to limit abuse. Web server and Cloudflare logs may separately retain IP addresses, request times and paths. These logs have their own retention settings.

The developer does not sell personal data, share it for advertising or use it for server-side analytics or profiling.

### 7TV emotes

While “7TV emotes” is on (it is on by default) and you are on a page with a channel chat, the Extension requests the global emote set and the channel's set from `https://7tv.io` (by the channel owner's public Kick user id), and your browser loads emote pictures from `https://cdn.7tv.app`. No username, message text or cookie is sent by the Extension; as with any web request, 7TV sees your IP address. 7TV is a third-party service with its own privacy policy. Switching the option off stops these requests.

### Other network access

- `kick.com` and its subdomains (including `web.kick.com` and `platform.kick.com`): channel lookup, public data, chat connection and Kick's own embedded player on the statistics page.
- Kick's realtime chat servers over WebSocket (`wss://*.platform.kick.com`, and the provider Kick points to, such as Pusher).

### Ad blocking (off by default)

While “Block ads in streams & VODs” is on and you open a live stream or VOD on kick.com, a script in the page changes Kick's own playback answer before Kick's player reads it, so the player loads Kick's ad-free stream instead of the one with ads stitched in. For this the Extension makes these requests to Kick, without cookies:

- **Live streams**: the channel's public information from `https://kick.com/api/v2/channels/<channel>`, to get the same stream's ad-free address.
- **VODs**: the video's playlist files from `https://stream.kick.com`, to check that the ad-free version exists and, after playback starts, to compare it with the playlist Kick sent (playlist text only; no video segments are downloaded).

Kick receives the requested address and your IP address. This feature does not contact third-party ad or filter-list services. If an ad still plays, the video is muted until it ends. Turning the switch off stops all of this on the next stream you open.

### Drops and Events widgets (off in both fresh-install profiles)

When a widget is enabled and you hover the Drops or Events link in Kick's sidebar, the Extension requests Kick's public lists, without cookies and without your login:

- **Drops**: running drop campaigns from `https://web.kick.com/api/v1/drops/campaigns`, refreshed at most every 5 minutes. Reward pictures load from `https://ext.cdn.kick.com`. Your own drop progress is **not** requested from Kick (that would need your login); it is estimated in your browser from the minutes you watch and from the progress text Kick shows on its Drops page, and stored on your device.
- **Events**: live events from `https://web.kick.com/api/v1/events/browse`, and per game its viewer total and live count from `https://web.kick.com/api/v1/livestreams` and `https://kick.com/api/v1/subcategories/`, refreshed about every 3 minutes.

Your username, the channels you watch and your watch time are not sent in these requests. Each widget has its own switch in the popup.

### Other features in the page

Chat search, session chat stats, keyword alerts, following tools (sort and pins) and the rewards countdown only read what Kick has already shown on the page. They make no requests. Quick Buttons can send messages and commands through Kick. Configured replies can post automatically, including a mention of the sender. Bulk moderation runs ban and unban commands. Timeout and ban tools can change durations or reasons on outgoing requests. Auto-Accept Chat Rules can press Kick’s own acceptance button. Kick controls permissions and its own records.

### Permissions

- **storage** — save your settings (see above).
- **scripting** — activate KickMod and its one-time setup on already open Kick.com pages on first installation.
- **tabs** — find open Kick.com tabs for setup, open or focus the statistics page of a channel and read the address of the extension's own statistics tabs.
- **declarativeNetRequestWithHostAccess** — set the `Origin`/`Referer` of the Extension's own requests to Kick's realtime servers and remove cookies from them. It does not affect your normal browsing.
- **Host access** to `*.kick.com`, `wss://*.platform.kick.com` and `https://api.kickmod.dev` — the connections described above.

The Extension loads **no remote code** and uses no analytics or advertising SDK.

### Your choices

To stop sharing presence, turn off both your badge and name color. KickMod attempts to withdraw your entry. Without an update it expires after 90 seconds. Disable other users’ badges, typing and 7TV separately to stop those lookups.

Uninstalling clears extension storage. Site storage, exports, other devices and infrastructure logs are separate.

### Children

The Extension is not directed at children under 13 and does not knowingly collect their data.

### Changes

If the Extension changes how it handles data, this policy and its date will be updated.

### Contact

Developer: **Meiweif** — **meiweif@proton.me**

---

## Русский

### Обзор

**KickMod — Chat & Mod Analytics** («Расширение») — бесплатное расширение для Chrome, Microsoft Edge, Opera и Firefox, которое добавляет инструменты модерации, живую статистику и улучшения чата на [Kick.com](https://kick.com). Для просмотра статистики аккаунт KickMod не нужен. Отправка сообщений и модерация требуют соответствующих прав на Kick.

### Что читает Расширение

- **Публичные данные Kick**: сведения о каналах, публичные профили и публичные события чата (сообщения, баны, тайм-ауты, разбаны). Запросы идут без cookies (`credentials: "omit"`), а заголовок `cookie` из собственных запросов расширения к kick.com удаляется.
- **Открытые страницы Kick**: видимый чат и элементы страницы читаются, чтобы добавлять значки, цвета, уведомления и скрывать выбранные вами элементы. KickMod обрабатывает видимый чат в браузере и не отправляет его текст разработчику.
- **Публичный ник** берётся с кнопки аккаунта Kick, когда она доступна. Он нужен для локального отображения, проверки роли, а также для дополнительных функций присутствия и набора текста.

Вкладка статистики получает события из открытой вкладки Kick или напрямую от сервиса чата Kick. Расширение добавляет уведомления в чат только в вашем браузере. Оно не публикует эти уведомления в общем чате и не отправляет текст чата, историю действий или рейтинги на сервер KickMod.

### Что хранится на устройстве

Расширение использует локальное хранилище браузера (`chrome.storage.local`) для следующих данных. Сетевые запросы и экспорт описаны ниже.

| Данные | Зачем |
|--------|-------|
| Язык, переключатели, скрытые элементы, длительность быстрого тайм-аута, причина бана по умолчанию, уровень плавности | Запомнить настройки |
| Горячие клавиши и их названия | Свои горячие клавиши |
| Цвет/эффект ника, настройки значка и подсветки | Внешний вид имени в чате |
| Ваш никнейм Kick (как на странице) | В дашбордах нет аватара, поэтому ник запоминается |
| Недавние каналы, суммы банов и тайм-аутов по каналам и время обновления | Быстрый доступ и счётчики |
| Секунды на страницах каналов Kick | Определяют уровень значка (Scout → Godmode) |
| Копии списков смайлов 7TV, недавние смайлы и эмодзи | Быстрый показ смайлов и заполнение окна выбора |
| Шаблоны быстрых кнопок, ответы на команды и интервалы между ними | Быстрые кнопки у заголовка чата |
| Слова для подсветки, выбранные ники, цвет рамки и звук | Оповещения по словам |
| Закреплённые каналы и порядок сортировки списка подписок | Инструменты подписок |
| Названия наград, их состояние и время сброса из окна наград Kick | Отсчёт наград |
| Просмотренные минуты по кампаниям дропсов | Примерный прогресс в виджете дропсов |
| Последний список событий в эфире и число зрителей по играм | Виджет событий сразу показывает цифры |

Переключатель блокировки рекламы также копируется в `localStorage` самого kick.com (`kickmod:adblock` = `1` или `0`), потому что скрипт внутри страницы не может читать хранилище расширения. Там хранится только это значение «вкл/выкл».

Поиск и статистика в чате Kick читают сообщения на открытой странице. Эти инструменты не сохраняют постоянную копию переписки.

Вкладка статистики хранит сообщения и подробный журнал модерации в памяти до закрытия или перезагрузки этой страницы. Если закрыть только вкладку Kick, вкладка статистики может продолжить работу.

В локальном хранилище расширения остаются до 12 недавних каналов. Туда же записываются суммарные числа банов и тайм-аутов по каналу и время обновления. При закрытии страницы статистики расширение запрашивает удаление счётчиков. При аварийном завершении они могут остаться на устройстве.

В `sessionStorage` вкладки Kick могут оставаться положение окна настроек и задание массовой модерации, включая канал, действие, ники, причину и результаты. Задание может сохраниться при перезагрузке страницы.

В буфер обмена или TXT из журнала попадают ники получателей действий. Поле с именем модератора исключено. Из карточки пользователя можно отдельно выгрузить открытые данные профиля в TXT или JSON. Файлы, буфер обмена и копии на других устройствах могут сохраниться после сеанса. KickMod не может удалить их удалённо.

### Что отправляется на сервер KickMod (`https://api.kickmod.dev`)

При новой установке в обоих профилях выключены свой и чужие значки, собственный цвет ника и индикатор набора. Их можно включить отдельно. При обновлении могут сохраниться прежние настройки и старые значения по умолчанию.

Если на канале включён ваш значок или цвет ника, примерно раз в 15 секунд передаются публичный ник, канал, видимость и уровень значка, цвет или эффект. Для показа чужих значков запрашивается список присутствующих на канале.

Индикатор набора передаёт канал, ник модератора или стримера и статус набора без текста черновика. Через публичный API можно узнать, кто сообщает о присутствии и наборе текста в канале. Сервис не подтверждает подлинность ников.

Сервис хранит записи в оперативной памяти. Без обновлений статус присутствия истекает через 90 секунд, а статус набора текста через 4 секунды. Просроченные записи исчезают из выдачи. Сервис удаляет их при запросе списка или при очистке, запланированной каждые 10 секунд. Фактическое удаление может произойти позже истечения срока.

Для защиты от злоупотреблений сервис считает запросы по IP-адресу и временно хранит IP вместе с записью о присутствии. Веб-сервер и Cloudflare могут отдельно сохранять IP, время и путь запроса в журналах. Сроки хранения зависят от настроек этих систем.

Разработчик не продаёт персональные данные, не передаёт их для рекламы и не использует их для серверной аналитики или профилирования.

### Смайлы 7TV

Пока включены «Смайлы 7TV» (по умолчанию включены) и вы на странице с чатом канала, расширение запрашивает у `https://7tv.io` общий набор смайлов и набор канала (по публичному ID владельца канала на Kick), а браузер загружает картинки смайлов с `https://cdn.7tv.app`. Расширение не отправляет никнейм, текст сообщений и cookies; как при любом веб-запросе, 7TV видит ваш IP-адрес. 7TV — сторонний сервис со своей политикой конфиденциальности. Выключение опции прекращает эти запросы.

### Прочий сетевой доступ

- `kick.com` и поддомены (включая `web.kick.com` и `platform.kick.com`): поиск канала, публичные данные, подключение к чату и встроенный плеер Kick на странице статистики.
- Realtime-серверы чата Kick по WebSocket (`wss://*.platform.kick.com` и провайдер, на который указывает Kick, например Pusher).

### Блокировка рекламы (по умолчанию выключена)

Пока включено «Блокировать рекламу в эфирах и записях» и вы открываете трансляцию или запись на kick.com, скрипт на странице меняет собственный ответ Kick о воспроизведении до того, как его прочитает плеер, и плеер загружает версию потока Kick без вшитой рекламы. Для этого расширение делает такие запросы к Kick, без cookies:

- **Трансляции**: публичные сведения о канале из `https://kick.com/api/v2/channels/<канал>`, чтобы получить адрес того же потока без рекламы.
- **Записи (VOD)**: файлы плейлистов с `https://stream.kick.com`, чтобы проверить, что версия без рекламы существует, и после начала просмотра сравнить её с плейлистом от Kick (только текст плейлистов, сегменты видео не скачиваются).

Kick получает адрес запрошенного ресурса и ваш IP-адрес. Функция не обращается к сторонним рекламным сервисам и спискам фильтров. Если реклама всё же началась, звук видео выключается до её конца. После выключения переключателя всё это прекращается со следующей открытой трансляции.

### Виджеты дропсов и событий (выключены в обоих профилях при новой установке)

При включённом виджете и наведении на ссылки Drops или Events в боковой панели Kick расширение запрашивает публичные списки Kick, без cookies и без вашего входа:

- **Дропсы**: активные кампании из `https://web.kick.com/api/v1/drops/campaigns`, не чаще раза в 5 минут. Картинки наград загружаются с `https://ext.cdn.kick.com`. Ваш собственный прогресс у Kick **не** запрашивается (для этого нужен вход); он оценивается в браузере по просмотренным минутам и по тексту прогресса, который Kick показывает на странице Drops, и хранится на устройстве.
- **События**: события в эфире из `https://web.kick.com/api/v1/events/browse`, а для каждой игры число зрителей и трансляций из `https://web.kick.com/api/v1/livestreams` и `https://kick.com/api/v1/subcategories/`, примерно каждые 3 минуты.

Ваш никнейм, просматриваемые каналы и время просмотра в этих запросах не передаются. У каждого виджета есть свой переключатель в окне расширения.

### Другие функции на странице

Поиск по чату, статистика чата за сессию, оповещения по словам, инструменты подписок (сортировка и закрепление) и отсчёт наград только читают то, что Kick уже показал на странице, и не делают запросов. Быстрые кнопки отправляют сообщения или команды через Kick. Настроенные ответы на команды могут публиковаться автоматически и упоминать отправителя. Массовая модерация выполняет команды бана и разбана. Инструменты модерации могут менять длительность или причину в исходящих запросах. Автопринятие правил нажимает кнопку согласия. Правами и собственными записями управляет Kick.

### Разрешения

- **storage** — хранение настроек.
- **scripting** — запустить KickMod и окно первоначальной настройки на уже открытых страницах Kick.com при первой установке.
- **tabs** — найти открытые вкладки Kick.com при установке, открыть или показать страницу статистики канала и прочитать адрес собственных вкладок статистики.
- **declarativeNetRequestWithHostAccess** — задать `Origin`/`Referer` собственным запросам к realtime-серверам Kick и убрать из них cookies. На обычный просмотр не влияет.
- **Доступ к хостам** `*.kick.com`, `wss://*.platform.kick.com` и `https://api.kickmod.dev` — описанные выше соединения.

Удалённый код **не загружается**, аналитических и рекламных SDK нет.

### Ваш выбор

Чтобы перестать сообщать о присутствии, выключите свой значок и цвет ника. KickMod попытается отозвать запись. Без обновлений она истечёт через 90 секунд. Для прекращения остальных запросов отключите показ чужих значков, индикатор набора и 7TV по отдельности.

Удаление расширения очищает его собственное хранилище. Данные сайтов, выгрузки, копии на других устройствах и журналы инфраструктуры хранятся отдельно.

### Дети

Расширение не предназначено для детей младше 13 лет и не собирает их данные сознательно.

### Изменения

При изменении обработки данных эта политика и её дата будут обновлены.

### Контакты

Разработчик: **Meiweif** — **meiweif@proton.me**
