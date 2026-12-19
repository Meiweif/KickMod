# KickMod — Chat & Mod Analytics — Privacy Policy / Политика конфиденциальности

**Last updated / Дата обновления:** December 5, 2026  
**Extension version / Версия расширения:** 1.2.0  
**Developer / Разработчик:** Meiweif — meiweif@proton.me  
**Website / Сайт:** https://kickmod.dev

---

## English

### Overview

KickMod — Chat & Mod Analytics (“the Extension”) is a free browser extension for Chrome, Microsoft Edge, Opera and Firefox that adds moderation tools, live statistics and chat improvements to [Kick.com](https://kick.com). It needs **no payment, subscription or account**, and it **never uses your Kick login**.

### What the Extension reads

- **Public Kick data**: public channel information, public user profiles and the channel's public chat events (messages, bans, timeouts, unbans), requested from Kick without cookies (`credentials: "omit"`). The Extension also removes any `cookie` header from its own requests to kick.com.
- **Kick pages you open**: it reads the visible chat and page elements to add badges, colours, notices and to hide the elements you choose. Chat text is processed in your browser only and is never sent to the developer.
- **Your public username**: read from the avatar of the account button on kick.com (its alt text), only to show your own badge and to tell the presence server who you are.

The Extension **never reads, stores or sends cookies, passwords, session tokens or any Kick authentication data.**

### What is stored on your device

Everything below is stored in `chrome.storage.local` in your browser and never leaves it, except where the next section says otherwise.

| Data | Purpose |
|------|---------|
| Interface language, on/off switches, hidden-element choices, quick-timeout length, default ban reason, smoothness level | Remember your settings |
| Hotkey bindings and their display names | Custom hotkeys |
| Nickname colour/effect, badge and highlight choices | Appearance of your chat name |
| Your Kick username (as seen on the page) | Dashboard pages have no avatar, so it is remembered |
| Recent channels, live follower/ban/timeout counts of open statistics pages | Quick access and counters |
| Seconds spent on Kick channel pages | Decides your badge tier (Scout → Godmode) |
| Copies of 7TV emote lists, recently used emotes and emoji | Show emotes quickly and fill the picker |
| Quick button presets (message text and repeat count) | Quick buttons by the chat title |
| Highlight keywords, highlighted usernames, outline colour and alert sound | Keyword alerts |
| Pinned channels and sort order of the Following list | Following tools |
| Reward names, states and reset times read from Kick's rewards window | Rewards countdown |
| Minutes watched per drop campaign | Drops widget progress estimate |
| Last list of live events and per-game viewer totals | Events widget opens with numbers at once |

The Ad blocking switch is also copied to kick.com's own `localStorage` (`kickmod:adblock` = `1` or `0`), because the script that runs in the page cannot read extension storage. It holds only that on/off value.

Chat search and session chat stats keep nothing: they read the chat already on the page and forget it when you leave or reload.

Chat messages and moderation logs are kept in memory while a statistics page is open and are discarded when it is closed. They are not written to disk.

### What is sent to the KickMod server (`https://api.kickmod.dev`)

Only while the matching features are switched on and you are on a Kick channel page:

- **Presence (badge, colour, tier)**: your Kick username, the channel slug, whether your badge is shown, your chosen colour/effect and your badge tier, repeated about every 15 seconds. This lets other KickMod users see your badge. Turning the badge and colour off removes you from the server immediately; otherwise the entry expires after 90 seconds.
- **Presence list**: a request asking which KickMod users are in the channel you are viewing.
- **Moderator typing indicator**: if you are a moderator or the broadcaster, while you type, your username and the channel are sent with a “typing” flag. **The text you type is never sent.** The entry expires after 4 seconds.

The server keeps this data **in memory only** (no database, no files). Your IP address is used in memory to apply a rate limit and to limit abuse, and is not linked to your username in any stored profile. Standard web-server and Cloudflare infrastructure logs (IP address, time, request path) may be kept for a short period for security and debugging. The server does not use cookies. The server does not verify usernames, so badges are cosmetic only.

Your data is **not sold, shared with third parties for advertising, or used for analytics or profiling**.

### 7TV emotes

While “7TV emotes” is on (it is on by default) and you are on a page with a channel chat, the Extension requests the global emote set and the channel's set from `https://7tv.io` (by the channel owner's public Kick user id), and your browser loads emote pictures from `https://cdn.7tv.app`. No username, message text or cookie is sent by the Extension; as with any web request, 7TV sees your IP address. 7TV is a third-party service with its own privacy policy. Switching the option off stops these requests.

### Other network access

- `kick.com` and its subdomains (including `web.kick.com` and `platform.kick.com`): channel lookup, public data, chat connection and Kick's own embedded player on the statistics page.
- Kick's realtime chat servers over WebSocket (`wss://*.platform.kick.com`, and the provider Kick points to, such as Pusher).

### Ad blocking (off by default)

While “Block ads in streams & VODs” is on and you open a live stream or VOD on kick.com, a script in the page changes Kick's own playback answer before Kick's player reads it, so the player loads Kick's ad-free stream instead of the one with ads stitched in. For this the Extension makes these requests to Kick, without cookies:

- **Live streams**: the channel's public information from `https://kick.com/api/v2/channels/<channel>`, to get the same stream's ad-free address.
- **VODs**: the video's playlist files from `https://stream.kick.com`, to check that the ad-free version exists and, after playback starts, to compare it with the playlist Kick sent (playlist text only; no video segments are downloaded).

Nothing about you is sent in these requests, and nothing from them is stored. No third-party ad or filter-list services are contacted. If an ad still plays, the video is muted until it ends. Turning the switch off stops all of this on the next stream you open.

### Drops and Events widgets (on by default)

When you hover the Drops or Events link in Kick's sidebar, the Extension requests Kick's public lists, without cookies and without your login:

- **Drops**: running drop campaigns from `https://web.kick.com/api/v1/drops/campaigns`, refreshed at most every 5 minutes. Reward pictures load from `https://ext.cdn.kick.com`. Your own drop progress is **not** requested from Kick (that would need your login); it is estimated in your browser from the minutes you watch and from the progress text Kick shows on its Drops page, and stored on your device.
- **Events**: live events from `https://web.kick.com/api/v1/events/browse`, and per game its viewer total and live count from `https://web.kick.com/api/v1/livestreams` and `https://kick.com/api/v1/subcategories/`, refreshed about every 3 minutes.

Your username, the channels you watch and your watch time are not sent in these requests. Each widget has its own switch in the popup.

### Other features in the page

Chat search, session chat stats, keyword alerts, following tools (sort and pins) and the rewards countdown only read what Kick has already shown on the page. They make no requests. Quick buttons type a saved message into Kick's chat box and press Kick's own Send button, only when you click a preset. “Auto-Accept Chat Rules” presses Kick's own “Accept rules” button for you.

### Permissions

- **storage** — save your settings (see above).
- **tabs** — open or focus the statistics page of a channel and read the address of the extension's own statistics tabs.
- **declarativeNetRequestWithHostAccess** — set the `Origin`/`Referer` of the Extension's own requests to Kick's realtime servers and remove cookies from them. It does not affect your normal browsing.
- **Host access** to `*.kick.com`, `wss://*.platform.kick.com` and `https://api.kickmod.dev` — the connections described above.

The Extension loads **no remote code** and uses no analytics or advertising SDK.

### Your choices

Every feature has a switch in the popup. Uninstalling the Extension deletes its local data. To have your presence removed from the server, switch off “Show my badge” and the nickname colour, or simply leave Kick: entries expire within 90 seconds.

### Children

The Extension is not directed at children under 13 and does not knowingly collect their data.

### Changes

If the Extension changes how it handles data, this policy and its date will be updated.

### Contact

Developer: **Meiweif** — **meiweif@proton.me**

---

## Русский

### Обзор

**KickMod — Chat & Mod Analytics** («Расширение») — бесплатное расширение для Chrome, Microsoft Edge, Opera и Firefox, которое добавляет инструменты модерации, живую статистику и улучшения чата на [Kick.com](https://kick.com). Оплата, подписка и аккаунт **не нужны**, а ваш вход на Kick **никогда не используется**.

### Что читает Расширение

- **Публичные данные Kick**: сведения о каналах, публичные профили и публичные события чата (сообщения, баны, тайм-ауты, разбаны). Запросы идут без cookies (`credentials: "omit"`), а заголовок `cookie` из собственных запросов расширения к kick.com удаляется.
- **Открытые страницы Kick**: видимый чат и элементы страницы читаются, чтобы добавлять значки, цвета, уведомления и скрывать выбранные вами элементы. Текст чата обрабатывается только в браузере и разработчику не отправляется.
- **Ваш публичный никнейм**: берётся из аватара кнопки аккаунта на kick.com (его alt-текст) — чтобы показать ваш значок и сообщить серверу присутствия, кто вы.

Расширение **не читает, не хранит и не отправляет cookies, пароли, токены сессии и другие данные авторизации Kick.**

### Что хранится на устройстве

Всё ниже хранится в `chrome.storage.local` вашего браузера и не покидает его, кроме случаев из следующего раздела.

| Данные | Зачем |
|--------|-------|
| Язык, переключатели, скрытые элементы, длительность быстрого тайм-аута, причина бана по умолчанию, уровень плавности | Запомнить настройки |
| Горячие клавиши и их названия | Свои горячие клавиши |
| Цвет/эффект ника, настройки значка и подсветки | Внешний вид имени в чате |
| Ваш никнейм Kick (как на странице) | В дашбордах нет аватара, поэтому ник запоминается |
| Недавние каналы, счётчики открытых страниц статистики | Быстрый доступ и счётчики |
| Секунды на страницах каналов Kick | Определяют уровень значка (Scout → Godmode) |
| Копии списков смайлов 7TV, недавние смайлы и эмодзи | Быстрый показ смайлов и заполнение окна выбора |
| Шаблоны быстрых кнопок (текст и число повторов) | Быстрые кнопки у заголовка чата |
| Слова для подсветки, выбранные ники, цвет рамки и звук | Оповещения по словам |
| Закреплённые каналы и порядок сортировки списка подписок | Инструменты подписок |
| Названия наград, их состояние и время сброса из окна наград Kick | Отсчёт наград |
| Просмотренные минуты по кампаниям дропсов | Примерный прогресс в виджете дропсов |
| Последний список событий в эфире и число зрителей по играм | Виджет событий сразу показывает цифры |

Переключатель блокировки рекламы также копируется в `localStorage` самого kick.com (`kickmod:adblock` = `1` или `0`), потому что скрипт внутри страницы не может читать хранилище расширения. Там хранится только это значение «вкл/выкл».

Поиск по чату и статистика чата за сессию ничего не сохраняют: они читают чат, уже показанный на странице, и забывают его, когда вы уходите или перезагружаете страницу.

Сообщения чата и журналы модерации хранятся в памяти, пока открыта страница статистики, и удаляются при её закрытии. На диск они не записываются.

### Что отправляется на сервер KickMod (`https://api.kickmod.dev`)

Только при включённых функциях и на странице канала Kick:

- **Присутствие (значок, цвет, уровень)**: ваш никнейм Kick, канал, показывается ли значок, выбранный цвет/эффект и уровень значка — примерно каждые 15 секунд. Так другие пользователи KickMod видят ваш значок. При выключении значка и цвета запись удаляется сразу, иначе — через 90 секунд.
- **Список присутствующих**: запрос, какие пользователи KickMod сейчас на просматриваемом канале.
- **Индикатор набора у модераторов**: если вы модератор или стример, во время набора отправляются ваш никнейм и канал с пометкой «печатает». **Сам текст не отправляется.** Запись живёт 4 секунды.

Сервер хранит эти данные **только в памяти** (без базы данных и файлов). IP-адрес используется в памяти для ограничения частоты запросов и защиты от злоупотреблений и не привязывается к профилю. Стандартные журналы веб-сервера и Cloudflare (IP, время, путь запроса) могут храниться короткое время для безопасности и отладки. Cookies сервер не использует. Сервер не проверяет никнеймы, поэтому значки носят декоративный характер.

Данные **не продаются, не передаются третьим лицам для рекламы и не используются для аналитики или профилирования**.

### Смайлы 7TV

Пока включены «Смайлы 7TV» (по умолчанию включены) и вы на странице с чатом канала, расширение запрашивает у `https://7tv.io` общий набор смайлов и набор канала (по публичному ID владельца канала на Kick), а браузер загружает картинки смайлов с `https://cdn.7tv.app`. Расширение не отправляет никнейм, текст сообщений и cookies; как при любом веб-запросе, 7TV видит ваш IP-адрес. 7TV — сторонний сервис со своей политикой конфиденциальности. Выключение опции прекращает эти запросы.

### Прочий сетевой доступ

- `kick.com` и поддомены (включая `web.kick.com` и `platform.kick.com`): поиск канала, публичные данные, подключение к чату и встроенный плеер Kick на странице статистики.
- Realtime-серверы чата Kick по WebSocket (`wss://*.platform.kick.com` и провайдер, на который указывает Kick, например Pusher).

### Блокировка рекламы (по умолчанию выключена)

Пока включено «Блокировать рекламу в эфирах и записях» и вы открываете трансляцию или запись на kick.com, скрипт на странице меняет собственный ответ Kick о воспроизведении до того, как его прочитает плеер, и плеер загружает версию потока Kick без вшитой рекламы. Для этого расширение делает такие запросы к Kick, без cookies:

- **Трансляции**: публичные сведения о канале из `https://kick.com/api/v2/channels/<канал>`, чтобы получить адрес того же потока без рекламы.
- **Записи (VOD)**: файлы плейлистов с `https://stream.kick.com`, чтобы проверить, что версия без рекламы существует, и после начала просмотра сравнить её с плейлистом от Kick (только текст плейлистов, сегменты видео не скачиваются).

В этих запросах о вас ничего не передаётся, и ничего из ответов не сохраняется. Сторонние рекламные сервисы и списки фильтров не используются. Если реклама всё же началась, звук видео выключается до её конца. После выключения переключателя всё это прекращается со следующей открытой трансляции.

### Виджеты дропсов и событий (по умолчанию включены)

При наведении на ссылки Drops или Events в боковой панели Kick расширение запрашивает публичные списки Kick, без cookies и без вашего входа:

- **Дропсы**: активные кампании из `https://web.kick.com/api/v1/drops/campaigns`, не чаще раза в 5 минут. Картинки наград загружаются с `https://ext.cdn.kick.com`. Ваш собственный прогресс у Kick **не** запрашивается (для этого нужен вход); он оценивается в браузере по просмотренным минутам и по тексту прогресса, который Kick показывает на странице Drops, и хранится на устройстве.
- **События**: события в эфире из `https://web.kick.com/api/v1/events/browse`, а для каждой игры число зрителей и трансляций из `https://web.kick.com/api/v1/livestreams` и `https://kick.com/api/v1/subcategories/`, примерно каждые 3 минуты.

Ваш никнейм, просматриваемые каналы и время просмотра в этих запросах не передаются. У каждого виджета есть свой переключатель в окне расширения.

### Другие функции на странице

Поиск по чату, статистика чата за сессию, оповещения по словам, инструменты подписок (сортировка и закрепление) и отсчёт наград только читают то, что Kick уже показал на странице, и не делают запросов. Быстрые кнопки вводят сохранённое сообщение в поле чата Kick и нажимают собственную кнопку отправки Kick — только когда вы нажимаете шаблон. «Автоматическое принятие правил чата» нажимает за вас собственную кнопку Kick «Accept rules».

### Разрешения

- **storage** — хранение настроек.
- **tabs** — открыть или показать страницу статистики канала и прочитать адрес собственных вкладок статистики.
- **declarativeNetRequestWithHostAccess** — задать `Origin`/`Referer` собственным запросам к realtime-серверам Kick и убрать из них cookies. На обычный просмотр не влияет.
- **Доступ к хостам** `*.kick.com`, `wss://*.platform.kick.com` и `https://api.kickmod.dev` — описанные выше соединения.

Удалённый код **не загружается**, аналитических и рекламных SDK нет.

### Ваш выбор

У каждой функции есть переключатель в окне расширения. При удалении расширения локальные данные стираются. Чтобы убрать себя с сервера, выключите «Показывать мой значок» и цвет ника или просто покиньте Kick: записи удаляются в течение 90 секунд.

### Дети

Расширение не предназначено для детей младше 13 лет и не собирает их данные сознательно.

### Изменения

При изменении обработки данных эта политика и её дата будут обновлены.

### Контакты

Разработчик: **Meiweif** — **meiweif@proton.me**
