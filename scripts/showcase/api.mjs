import { t, literal, contents, heading, escape } from './components.mjs';

const sections = {
  overview: 'home',
  limits: ['Limits', 'Пределы'],
  users: ['Badges and colors', 'Значки и цвета'],
  typing: ['Typing indicators', 'Индикаторы набора']
};
const labels = {
  about: [
    'KickMod uses this API to show badges, nickname colors and typing indicators when you enable them.',
    'KickMod использует этот API для показа значков, цветов ников и индикаторов набора текста, если вы включили эти функции.'
  ],
  privacy: [
    'The extension never sends chat messages, typed text or Kick authentication tokens to this API. The service neither stores nor returns private credentials or message logs.',
    'Расширение не передаёт этому API сообщения чата, набираемый текст или токены авторизации Kick. Сервис не хранит и не возвращает учётные данные или журналы сообщений.'
  ],
  budget: [
    'Each IP address can make 45 requests per minute across the entire API. Requests to either endpoint count toward that total.',
    'С одного IP-адреса можно отправить 45 запросов в минуту. Лимит общий для всех методов API.'
  ],
  retry: ['When you reach the limit, the next request returns', 'После исчерпания лимита следующий запрос вернёт'],
  wait: ['Wait 60 seconds before retrying.', 'Повторите запрос через 60 секунд.'],
  route: ['Endpoint', 'Метод'],
  quota: ['Shared limit per IP', 'Общий лимит на IP'],
  limit: ['45 requests / min', '45 запросов / мин'],
  channel: ['Pass the channel slug in', 'Передайте короткое имя канала в параметре'],
  empty: [
    'If the parameter is missing or invalid, or the channel has no active entries, both endpoints return',
    'Если параметр не указан, его значение некорректно или на канале нет активных записей, оба метода возвращают'
  ],
  users: [
    'Lists people sharing a badge or nickname color in this channel. Entries expire after 90 seconds without an update. Badges are decorative and do not verify identity.',
    'Возвращает список участников, которые показывают свой значок или цвет ника на канале. Запись исчезает через 90 секунд без обновлений. Значок служит для оформления и не подтверждает личность.'
  ],
  typing: [
    'Lists public usernames of people sharing their typing status in the channel. Each status expires after four seconds without an update.',
    'Возвращает публичные ники тех, кто делится статусом набора текста в чате канала. Статус исчезает через четыре секунды без обновлений.'
  ]
};
const fields = [
  ['username','string',['Public display name.', 'Публичный ник.']],
  ['badge','boolean',['Whether to show the KickMod badge.', 'Показывать ли значок KickMod.']],
  ['color','string | null',['A six-digit hex color, a named effect or the default style.', 'Шестизначный цвет в формате HEX, именной эффект или стандартное оформление.']],
  ['tier','integer',['Badge level from 0 to 3.', 'Уровень значка от 0 до 3.']]
];
const code = value => `<code>${literal(value)}</code>`;
const method = name => `<code class="method">${literal('GET')} ${literal('/'+name)}</code>`;

// Only highlight fixed public examples, at build time. No client requests or highlighter.
function example(payload) {
  const json=JSON.stringify(payload,null,2);
  const tokens=json.split(/("[^"]*"|true|false|null|\d+)/g);
  const html=tokens.map((token,i)=>{
    if (i%2===0) return escape(token);
    const kind=tokens[i+1].startsWith(':')?'field':token.startsWith('"')?'string':'value';
    return `<span class="${kind}">${escape(token)}</span>`;
  }).join('');
  return `<pre><code><span translate="no" class="notranslate">${html}</span></code></pre>`;
}

export function api() {
  const routes=['users','typing'];
  return `<div class="wrap reference">
    <header class="section-title"><h1>${t('apiTitle')}</h1></header>
    <div class="policy-layout">
      ${contents(sections)}
      <article class="doc">
        ${heading('overview',sections.overview)}
        <p>${t(labels.about)}</p><p>${t(labels.privacy)}</p>
        <p>${t(labels.channel)} ${code('channel')}. ${t(labels.empty)} ${code('{"users": []}')}.</p>
        ${heading('limits',sections.limits)}
        <p>${t(labels.budget)}</p>
        <table>
          <thead><tr><th scope="col">${t(labels.route)}</th><th scope="col">${t(labels.quota)}</th></tr></thead>
          <tbody>${routes.map(name=>`<tr><th scope="row">${method(name)}</th><td>${t(labels.limit)}</td></tr>`).join('')}</tbody>
        </table>
        <p>${t(labels.retry)} ${code('HTTP 429')} (${code('Retry-After: 60')}). ${t(labels.wait)}</p>
        ${heading('users',sections.users)}
        <p class="request">${method('users')}${code('?channel=sol_owl')}</p>
        <p>${t(labels.users)}</p>
        ${example({users:[{username:'arc_bug',badge:true,color:'#53fc18',tier:2}]})}
        <dl>${fields.map(([name,type,explanation])=>`<div><dt>${code(name)}</dt><dd>${code(type)} ${t(explanation)}
          ${name==='color' ? code('#53fc18 · fx:aurora · null') : ''}</dd></div>`).join('')}</dl>
        ${heading('typing',sections.typing)}
        <p class="request">${method('typing')}${code('?channel=sol_owl')}</p>
        <p>${t(labels.typing)}</p>
        ${example({users:['arc_bug','orb_owl']})}
        <dl><div><dt>${code('users')}</dt><dd>${code('string[]')} ${t(['Public usernames only.', 'Только публичные ники.'])}</dd></div></dl>
      </article>
    </div>
  </div>`;
}
