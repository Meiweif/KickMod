import { readFileSync } from 'node:fs';
import { t, attr, icon, literal, extLink } from './components.mjs';

// Artwork from https://github.com/alrra/browser-logos/tree/main/src
// Local SVG IDs are prefixed by browser so inline gradients stay independent.
function browserLabel(name) {
  const file = new URL(`./browsers/${name.toLowerCase()}.svg`, import.meta.url);
  return readFileSync(file, 'utf8').trim() + literal(name);
}

function installation() {
  return `<div class="installer">
    <button class="install" type="button" aria-expanded="false" aria-controls="browsers">
      ${t('install')}${icon('chevron',22)}
    </button>
    <div id="browsers" role="group" ${attr('browsers')} hidden>
      ${['Chrome','Firefox'].map(name=>extLink(name.toLowerCase(),browserLabel(name)+icon('external'))).join('')}
      ${['Edge','Opera'].map(name=>`<button type="button" disabled>${browserLabel(name)}<span class="soon">${t('soon')}</span></button>`).join('')}
    </div>
  </div>`;
}

// The sample strip is local, static and independent of the installed extension.
function handle(name, badge) {
  return `<b><img src="/badges/${badge}.png" width="24" height="24" alt="" loading="lazy">${literal(name)}</b>`;
}
const examples = {
  moderation: `<div><time>${literal('20:41')}</time> ${t('timeout')}</div>
    <div><time>${literal('20:42')}</time> ${t('ban')}</div>`,
  replies: `<div>${t('reply')}</div><div>${t('rules')}</div>`,
  identity: `${handle('sol_owl','godmode')}${handle('arc_bug','mod')}${handle('orb_owl','hyper')}`,
  shortcuts: `<div><kbd>${literal('Alt')}</kbd> ${t('pauseChat')}</div>
    <div><kbd>${literal('Shift')} + ${t('scroll')}</kbd> ${t('volume')}</div>`
};
function featureIndex() {
  const rows = Object.entries(examples).map(([key,sample],i)=>`
    <article class="feature">
      <h3><button type="button" class="feature-toggle" aria-expanded="false" aria-controls="${key}">
        <span class="index">${literal('0'+(i+1))}</span>
        <span class="feature-title">${t(key)}</span><i class="plus" aria-hidden="true"></i>
      </button></h3>
      <div class="fold" id="${key}" inert><div>
        <div class="strip"><p>${t(key+'Body')}</p><div class="example ${key}">${sample}</div></div>
      </div></div>
    </article>`).join('');
  return `<section class="wrap features" id="features" aria-labelledby="features-title">
    <h2 id="features-title">${t('featureIndex')}</h2>${rows}
  </section>`;
}

const emote = `<svg class="emote" viewBox="0 0 16 15" fill="currentColor" aria-hidden="true">
  <path fill-rule="evenodd" d="M2 0h12v1h1v1h1v8h-1v1h-1v1H8v1H6v1H4v1H2v-3H1v-1H0V2h1V1h1zM5 4v4h2V4zm4 0v4h2V4z"/>
</svg>`;

export function overview() {
  return `<section class="hero" id="overview" aria-labelledby="headline">
    <canvas aria-hidden="true" id="silk"></canvas>
    <div class="composition">
      <h1 id="headline"><span>${t('lineOne')}${emote}</span>
        <span>${t('lineTwo')}<span class="stop">.</span></span></h1>
      <div class="intro">
        <p>${t('intro')}</p>
        <div class="cta">
          ${installation()}
          ${extLink('github',literal('GitHub'),'text-link')}
        </div>
      </div>
    </div>
  </section>${featureIndex()}`;
}
