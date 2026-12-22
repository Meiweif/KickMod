import { t, literal, icon } from './components.mjs';

function unlockTime(seconds) {
  if (!seconds) return t(['From the start','С самого начала']);
  const hours = seconds / 3600;
  const days = hours > 24 && hours % 24 === 0;
  return t(['en','ru'].map(lang=>new Intl.NumberFormat(lang,{
    style:'unit',unit:days ? 'day' : 'hour',unitDisplay:'long'
  }).format(days ? hours / 24 : hours)));
}

export function badges(tiers) {
  return `<article class="wrap badge-guide">
    <header class="section-title"><h1>${t('badgesTitle')}</h1></header>
    <p>${t([
      'Your badge changes as you spend time on Kick channel pages. Each milestone shows the total time you need across all channels.',
      'Ваш значок меняется по мере того, как вы проводите время на каналах Kick. Для каждого уровня указано суммарное время на всех каналах.'
    ])}</p>
    <ol class="tiers">
      ${tiers.map(({name,seconds})=>`<li>
        <img src="/badges/${name.toLowerCase()}.png" width="70" height="70" alt="">
        <strong>${literal(name)}</strong><span>${unlockTime(seconds)}</span>
      </li>`).join('\n      ')}
    </ol>
    <section>
      <h2>${t(['How do I track my progress?', 'Где посмотреть прогресс?'])}</h2>
      <p>${t([
        'Open Badge progress in KickMod settings to see your total time and how long until the next level. Your browser saves your progress locally. Opening several channels at once counts the same as opening one.',
        'Откройте «Прогресс бейджа» в настройках KickMod. Там видно, сколько времени вы провели на каналах и сколько осталось до следующего уровня. Прогресс хранится в браузере. Несколько открытых вкладок считаются за одну.'
      ])}</p>
    </section>
    <section>
      <h2>${t(['Who can see my badge?', 'Кто видит мой значок?'])}</h2>
      <p>${t([
        'Turn on “Show my badge” to share it with other KickMod users in the same channel who have badges enabled. You can hide it at any time. All tiers are cosmetic, including Mod, which grants no moderation permissions.',
        'Включите «Показывать мой бейдж», и значок увидят другие пользователи KickMod на том же канале, если они включили показ чужих значков. Вы можете скрыть его в любой момент. Все значки декоративные, даже уровень Mod не даёт прав модератора.'
      ])}</p>
      <a class="text-link" href="/privacy/#server">${t(['What data is shared?', 'Какие данные передаются?'])}${icon('external')}</a>
    </section>
  </article>`;
}
