import { readFileSync, writeFileSync, statSync, copyFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname } from 'node:path';
import { Script, runInNewContext } from 'node:vm';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { t, attr, icon, literal, mark, escape, extLink, contents, heading } from './showcase/components.mjs';
import { overview } from './showcase/overview.mjs';
import { api } from './showcase/api.mjs';
import { badges } from './showcase/badges.mjs';
import { copy } from './showcase/copy.mjs';
import { policy } from './showcase/policy.mjs';

process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const read = path => readFileSync(path,'utf8');
const manifest = JSON.parse(read('manifest.json'));
const version = 'v'+manifest.version;
const origin = 'https://kickmod.dev';
const pageUrl = file => origin+'/'+file.replace(/index\.html$/,'');
const preview = origin+'/og-preview.png';
const previewAlt = [
  'KickMod logo and tools for Kick chat and moderation. 7TV Emotes, ALT Chat Pause, Live Analytics, Free Extension.',
  'Логотип KickMod и инструменты для чата и модерации на Kick. Смайлы 7TV, пауза по Alt, статистика в реальном времени, бесплатное расширение.'
];
for (const size of [48,128]) copyFileSync(manifest.icons[size],`website/icon${size}.png`);
if (process.argv.includes('--preview') || !existsSync('website/og-preview.png')) {
  const { renderPreview } = await import('./showcase/preview.mjs');
  await renderPreview();
}
const image = readFileSync('website/og-preview.png');
assert.equal(image.toString('hex',0,8),'89504e470d0a1a0a','Invalid social preview PNG');
assert.deepEqual([image.readUInt32BE(16),image.readUInt32BE(20)],[1200,630]);
const tiers = runInNewContext(read('lib/look.js')+'\nKickModLook.TIERS',{}, {timeout:1000});
// The extension ships its changelog as a classic script with a lexical const.
// Read it only at build time, outside the page, without exposing Node globals.
const releases = runInNewContext(read('pages/options/options-updates.js')+'\nKICKMOD_UPDATES',{}, {timeout:1000}).slice(0,5);
assert.equal('v'+releases[0].version,version);
assert.equal(new Set(releases.map(r=>r.version)).size, releases.length);
const date = (iso,locale) => new Intl.DateTimeFormat(locale, {day:'numeric', month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(iso));

function changelog(standalone) {
  const title = standalone ? 'h2' : 'h3';
  const list = releases.map(({version:v,date:day,kinds,items},index)=>{
    assert.equal(items.en.length,kinds.length);
    assert.equal(items.ru.length,kinds.length);
    const id = 'notes-v'+v.replaceAll('.','-');
    return `<article class="release">
      <${title}><button type="button" class="release-toggle" aria-controls="${id}" aria-expanded="${!index}">
        <span class="build">${literal('v'+v)}</span>${index ? '' : `<span class="latest">${t('latest')}</span>`}
        <time datetime="${day}">${t([date(day,'en-US'),date(day,'ru-RU')])}</time><i class="plus" aria-hidden="true"></i>
      </button></${title}>
      <div class="fold release-body" id="${id}"${index ? ' inert' : ''}><div><ul>
        ${kinds.map((kind,i)=>`<li>
          <div class="change-title"><span class="kind ${kind}">${t(kind)}</span>
            <strong>${t([items.en[i][0],items.ru[i][0]])}</strong></div>
          <p>${t([items.en[i][1],items.ru[i][1]])}</p>
        </li>`).join('\n')}
      </ul></div></div></article>`;
  }).join('\n');
  return `<section class="wrap history" id="changelog" aria-labelledby="changes-title">
    <header class="section-title">${standalone ? `<h1 id="changes-title">${t('changelog')}</h1>` :
      `<h2 id="changes-title">${t('changelog')}</h2><a class="text-link" href="/changelog/">${t('archive')}${icon('external')}</a>`}
    </header><div id="releases">${list}</div>
  </section>`;
}

const contact = `<span class="contact">
  <button type="button" class="email" ${attr('copyEmail','title')}>${t('email')}</button>
  <span class="copy-status" role="status" aria-live="polite">
    <span class="success" hidden>${t('copied')}</span><span class="failure" hidden>${t('copyFailed')}</span>
  </span>
</span>`;
function privacy() {
  const headings = {overview:'home',reads:'reads',choices:'choices',contact:'contacts'};
  return `<div class="wrap policy">
    <header class="section-title"><h1>${t('policy')}</h1></header>
    <div class="policy-layout">
      ${contents(headings)}
      <article class="doc">
        <p class="meta">${literal('KickMod')} ${literal(version)} · ${t('updated')}</p>
        ${policy.map(([id,label,paragraphs])=>{
          const tag = headings[id] ? 'h2' : 'h3';
          return `${heading(id,label,tag)}
            ${paragraphs.map(p=>`<p>${t(p)}</p>`).join('\n')}`;
        }).join('\n')}
        <p>${t('developerName')} · ${literal('Meiweif')}<br>${contact}</p>
      </article>
    </div>
  </div>`;
}
const brand = href => `<a class="brand" href="${href}" rel="home">${mark}${literal('KickMod')}</a>`;
function header(home, current) {
  const nav = {home:'/#overview',features:'/#features',changelog:home ? '/#changelog' : '/changelog/',privacy:'/privacy/'};
  const link = (href,key) => `<a href="${href}" data-nav="${key}"${key===current ? ` aria-current="${home ? 'location':'page'}"` : ''}>${t(key)}</a>`;
  return `<a class="skip" href="#main">${t('skip')}</a>
  <header class="mast"><div class="bar">
    ${brand(nav.home)}<a id="ver" href="${nav.changelog}" ${attr('whatsNew','title')}>${literal(version)}</a>
    <button type="button" class="tool mobile-toggle" aria-controls="nav" aria-expanded="false" ${attr('menu')}>${icon('menu',22)}${icon('close',22)}</button>
    <nav id="nav" ${attr('mainNav')}>${Object.entries(nav).map(([key,href])=>link(href,key)).join('')}</nav>
    <div class="lang" role="group" ${attr('language')}>
      <button type="button" data-lang="en" aria-pressed="true" ${attr('english')}>${literal('EN')}</button><span aria-hidden="true">/</span>
      <button type="button" data-lang="ru" aria-pressed="false" ${attr('russian')}>${literal('RU')}</button>
    </div>
  </div></header>`;
}
const footer = `<footer class="foot"><div class="wrap">
  <div>${brand('/')}<p>${t('independent')}</p></div>
  <nav ${attr('footer')}>
    <a href="/privacy/">${t('privacy')}</a><a href="/badges/">${t('badges')}</a><a href="/api/">${literal('API')}</a>
    ${extLink('github',literal('GitHub'))}${contact}
  </nav>
</div></footer>`;
const routes = [
  ['home','index.html','homeTitle','description',overview()+changelog(false)],
  ['changelog','changelog/index.html','historyTitle','historyDesc',changelog(true)],
  ['badges','badges/index.html','badgesTitle','badgesDesc',badges(tiers)],
  ['privacy','privacy/index.html','policy','policyDesc',privacy()],
  ['api','api/index.html','apiTitle','apiDesc',api()],
  ['missing','404.html','missing','missingDesc',`<div class="wrap missing"><p>404</p><h1>${t('missing')}</h1><a class="text-link" href="/">${icon('back')}${t('back')}</a></div>`]
];

function structuredData(key,url,name,description) {
  const common = {'@context':'https://schema.org',url,description,image:preview};
  const appId = origin+'/#extension';
  const schema = key==='home' ? {
    ...common,'@type':'SoftwareApplication','@id':appId,name:'KickMod',
    applicationCategory:'BrowserApplication',operatingSystem:'Chrome, Firefox, Edge, Opera',
    softwareVersion:manifest.version,datePublished:releases[0].date,
    inLanguage:['en','ru','tr','zh','ja','es','ar','pl'],
    offers:{'@type':'Offer',price:'0',priceCurrency:'USD'},isAccessibleForFree:true,
    author:{'@type':'Person',name:'Meiweif'}
  } : {
    ...common,'@type':'WebPage',name,inLanguage:['en','ru'],
    isPartOf:{'@type':'WebSite',url:origin+'/',name:'KickMod'},
    about:{'@id':appId}
  };
  if (key==='changelog') schema.dateModified = releases[0].date;
  return `<script type="application/ld+json">${JSON.stringify(schema).replaceAll('<','\\u003c')}</script>`;
}

function page([key,file,titleKey,desc,body]) {
  const home = key==='home';
  const missing = key==='missing';
  const title = copy[titleKey].map(s=>home ? s : s+' · KickMod');
  const canonical = pageUrl(file);
  const styles = {home:['styles','releases'],changelog:['releases'],badges:['badges'],privacy:['policy'],api:['policy','api'],missing:[]};
  return `<!doctype html>
<html lang="en" data-site-lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title translate="no" class="notranslate" data-ru="${escape(title[1])}">${escape(title[0])}</title>
  <meta name="description" ${attr(desc,'content')}>
  <meta name="robots" content="${missing ? 'noindex' : 'index, follow'}">
  ${missing ? '' : `<link rel="canonical" href="${canonical}">`}
  <meta name="theme-color" content="#0B0E0F">
  <meta name="color-scheme" content="dark">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="KickMod">
  <meta property="og:title" ${attr(title,'content')}>
  <meta property="og:description" ${attr(desc,'content')}>
  <meta property="og:url" content="${canonical}">
  <meta property="og:image" content="${preview}">
  <meta property="og:image:type" content="image/png">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" ${attr(previewAlt,'content')}>
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" ${attr(title,'content')}>
  <meta name="twitter:description" ${attr(desc,'content')}>
  <meta name="twitter:image" content="${preview}">
  <meta name="twitter:image:alt" ${attr(previewAlt,'content')}>
  <link rel="icon" href="/icon48.png" type="image/png" sizes="48x48">
  <link rel="icon" href="/icon128.png" type="image/png" sizes="128x128">
  <link rel="apple-touch-icon" href="/icon128.png" sizes="128x128">
  ${missing ? '' : structuredData(key,canonical,title[0],copy[desc][0])}
  <script>
    try {
      const language = location.hash.match(/^#(en|ru)-/)?.[1] || localStorage.getItem('kickmod:site-lang');
      if (language === 'ru') document.documentElement.lang = document.documentElement.dataset.siteLang = language;
    } catch {}
  </script>
  <link rel="preload" href="/fonts/unbounded-latin.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="preload" href="/fonts/onest-latin.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="/fonts/fonts.css">
  ${['site',...styles[key]].map(s=>`<link rel="stylesheet" href="/${s}.css">`).join('\n  ')}
  <script defer src="/site.js"></script>
  ${home ? '<script defer src="/silk.js"></script>' : ''}
</head>
<body id="top" class="${key}-page">
  ${header(home,key)}
  <main id="main" tabindex="-1">${body}</main>
  ${footer}
</body>
</html>\n`;
}

for (const name of ['site','silk']) new Script(read('website/'+name+'.js'),{filename:name+'.js'});
assert(statSync('website/silk.js').size < 3000, 'Canvas script exceeds the 3 KB budget');
const pages = routes.map(route=>[route[1],page(route)]);
const publicFiles = routes.filter(([key])=>key!=='missing').map(([,file])=>file);
for (const [file] of pages) mkdirSync(dirname('website/'+file),{recursive:true});
const sprite = read('website/icons.svg');
for (const [file,html] of pages) {
  const ids = [...html.matchAll(/ id="([^"]+)"/g)].map(m=>m[1]);
  assert.equal(new Set(ids).size,ids.length,file+' has duplicate IDs');
  for (const [,url] of html.matchAll(/(?:href|src)="(\/[^"]*)"/g)) {
    const [path,id] = url.split('#');
    if (path.endsWith('/')) assert(publicFiles.includes(path.slice(1)+'index.html'),url);
    else assert(statSync('website'+path).size,url);
    if (path==='/icons.svg') assert(sprite.includes(`id="${id}"`),url);
  }
  for(const [,id] of html.matchAll(/aria-controls="([^"]+)"/g)) assert(ids.includes(id),id);
}
// Preserve the page's modification date when a rebuild leaves it unchanged.
function writeChanged(file,content) {
  const path = 'website/'+file;
  if (!existsSync(path) || read(path)!==content) writeFileSync(path,content);
}
for (const [file,html] of pages) {
  writeChanged(file,html);
  console.log(`${file}  ${Buffer.byteLength(html)} bytes (${gzipSync(html).length} gzip)`);
}
const urls = publicFiles.map(file=>{
  const lastmod = statSync('website/'+file).mtime.toLocaleDateString('sv-SE');
  return `  <url><loc>${pageUrl(file)}</loc><lastmod>${lastmod}</lastmod></url>`;
});
writeChanged('sitemap.xml',`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join('\n')}
</urlset>
`);
writeChanged('robots.txt',`User-agent: *
Allow: /

Sitemap: ${origin}/sitemap.xml
`);
