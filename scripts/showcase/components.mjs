import { copy } from './copy.mjs';

export const links = {
  chrome: 'https://chromewebstore.google.com/detail/kickmod-%E2%80%94-moderator-stats/eadlcgcahiogkkljakemhpencbenlebj',
  github: 'https://github.com/Meiweif/KickMod',
  firefox: 'https://addons.mozilla.org/en-US/firefox/addon/kickmod/'
};
export const escape = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
export const literal = value => `<span translate="no" class="notranslate">${escape(value)}</span>`;
const protectedText = /\b(KickMod|Kick\.com|Kick|Chrome|Edge|Opera|Firefox|GitHub|Alt|Shift|Scroll|7TV|Replay|Pusher|Cloudflare|Meiweif|API|JSON|HTTP|IP|v?\d+\.\d+\.\d+|sol_owl|arc_bug|neo_bug|lux_bot|orb_owl|(?:[a-z0-9-]+\.)+(?:dev|com|io|app))\b/gi;
const rich = value => value.split(protectedText).map((part,i) => i % 2 ? literal(part) : escape(part)).join('');
const pair = key => Array.isArray(key) ? key : copy[key];

// Each language has a persistent leaf. Native translators can wrap its text
// without touching the parent control or the other language's event handlers.
export function t(key) {
  const values = pair(key);
  if (!values?.[0] || !values[1]) throw new Error('Missing translation ' + key);
  return values.map((value, i) => `<span lang="${i ? 'ru' : 'en'}" data-copy>${rich(value)}</span>`).join('');
}
export function attr(key, name='aria-label') {
  const [en,ru] = pair(key).map(escape);
  return `${name}="${en}" data-ru-${name}="${ru}"`;
}
export const icon = (id, size=18) => `<svg width="${size}" height="${size}" aria-hidden="true"><use href="/icons.svg#${id}"></use></svg>`;
export const mark = '<img class="mark" src="/icon48.png" srcset="/icon48.png 1x, /icon128.png 2x" width="36" height="36" alt="">';
export const extLink = (name, body, cls='') =>
  `<a class="${cls}" data-link="${name}" href="${links[name]}" target="_blank" rel="noopener noreferrer">${body}</a>`;

export function contents(headings) {
  return `<nav class="contents" ${attr('contents')}>${Object.entries(headings).map(([id,label],i)=>
    `<a href="#en-${id}" data-section="${id}"${i ? '' : ' aria-current="location"'}>${t(label)}</a>`).join('')}</nav>`;
}
export function heading(id,label,tag='h2') {
  return `<${tag} id="${id}" tabindex="-1"><span id="en-${id}"></span><span id="ru-${id}"></span>${t(label)}</${tag}>`;
}
