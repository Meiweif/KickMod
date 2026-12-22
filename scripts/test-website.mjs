/** Smoke test the built static site in installed Chrome. Requires playwright. */
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';
import { extname, resolve, sep } from 'node:path';
import { chromium } from 'playwright';
import { links } from './showcase/components.mjs';

const root = fileURLToPath(new URL('../website/',import.meta.url));
// The options timeline supplies the website copy. Check all eight translations,
// including the six that are only visible in the extension and release notes.
const readSource = file => readFileSync(new URL('../'+file,import.meta.url),'utf8');
const release130 = runInNewContext(readSource('pages/options/options-updates.js')+
  '\nKICKMOD_UPDATES.find(r => r.version === "1.3.0")',{}, {timeout:1000});
const notes = readSource('docs/RELEASE_NOTES_1.3.0.md');
assert.equal(release130.date,'2026-12-22');
assert(notes.split(/\r?\n/).includes('December 22, 2026'));
const categories = [...Array(10).fill('added'), ...Array(10).fill('improved'), ...Array(8).fill('fixed')];
assert.deepEqual([...release130.kinds],categories);
for (const lang of ['en','ru','tr','zh','ja','es','ar','pl']) {
  const catalog = JSON.parse(readSource('_locales/'+(lang==='zh'?'zh_CN':lang)+'/messages.json'));
  const entries = release130.items[lang];
  assert.equal(entries.length,categories.length,lang);
  const messages = Object.keys(catalog).filter(key=>key.startsWith('release130')).map(key=>catalog[key].message);
  assert.deepEqual(messages.sort(),Array.from(entries,entry=>entry.join(' — ')).sort(),lang);
  for (const [title,body] of entries) assert(notes.includes('- **'+title+'** — '+body),lang+' '+title);
}
const types = {'.html':'text/html;charset=utf-8','.css':'text/css','.js':'text/javascript','.woff2':'font/woff2','.svg':'image/svg+xml','.png':'image/png'};
const server=createServer((req,res)=>{
  const { pathname }=new URL(req.url,'http://127.0.0.1');
  const file=resolve(root,'.'+pathname+(pathname.endsWith('/')?'index.html':''));
  if (!file.startsWith(resolve(root)+sep) || !types[extname(file)] || !existsSync(file)) {
    res.writeHead(404).end();
    return;
  }
  res.writeHead(200,{'content-type':types[extname(file)]}).end(readFileSync(file));
});
const browser=await chromium.launch({channel:'chrome',headless:true});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const origin='http://127.0.0.1:'+server.address().port;
const publicRoutes=['/','/privacy/','/api/','/changelog/','/badges/'];
const routes=[...publicRoutes,'/404.html'];
const errors=[];
const page=await browser.newPage({baseURL:origin,reducedMotion:'reduce'});
page.setDefaultTimeout(4000);
const el=s=>page.locator(s);
const click=s=>el(s).click();
const language=lang=>click('[data-lang='+lang+']');
const attr=(s,k)=>el(s).getAttribute(k);
const visible=s=>el(s).isVisible();
const ready=()=>page.evaluate(async()=>{
  await document.fonts.ready;
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
});
page.on('pageerror',e=>errors.push(e.message));
page.on('console',m=>{ if(m.type()==='error') errors.push(m.text()); });
page.on('response',r=>{if(r.status()>=400) errors.push(r.url());});
page.on('request',r=>{if(new URL(r.url()).origin!==origin) errors.push(r.url());});

async function metadata() {
  const site='https://kickmod.dev';
  const imageURL=site+'/og-preview.png';
  // Keep the path comparison case-sensitive even when building on Windows.
  const files=readdirSync(root,{recursive:true}).map(path=>'/'+path.replaceAll('\\','/'));
  assert.deepEqual(files.filter(f=>f.endsWith('.html')).sort(),
    routes.map(r=>r.endsWith('/') ? r+'index.html' : r).sort());
  for (const file of files.filter(f=>f.endsWith('.css'))) {
    for (const [,url] of readSource('website'+file).matchAll(/url\(\s*["']?([^\s"')]+)/g)) {
      const asset=new URL(url,site+file);
      assert(asset.origin===site && files.includes(asset.pathname),file+' '+url);
    }
  }
  const manifest=JSON.parse(readSource('manifest.json'));
  for (const size of [48,128]) assert.deepEqual(readFileSync(root+'icon'+size+'.png'),
    readFileSync(new URL('../'+manifest.icons[size],import.meta.url)));
  const crawler=await browser.newPage({baseURL:origin,javaScriptEnabled:false});
  const titles=new Set(), descriptions=new Set();
  for (const route of routes) {
    const response=await crawler.goto(route);
    assert(response.ok(),route);
    const head=await crawler.evaluate(()=>{
      const one=selector=>{
        const nodes=document.head.querySelectorAll(selector);
        if (nodes.length!==1) throw Error(selector+' count '+nodes.length);
        return nodes[0];
      };
      const meta={};
      for (const node of document.head.querySelectorAll('meta[name],meta[property]')) {
        const key=node.name || node.getAttribute('property');
        if (key in meta || !node.content.trim()) throw Error('Duplicate or empty tag '+key);
        meta[key]=node.content;
      }
      const assets=[...document.querySelectorAll('img,script[src],link:not([rel=canonical]),use')]
        .map(n=>n.getAttribute('src') || n.getAttribute('href'));
      for (const img of document.querySelectorAll('img[srcset]')) {
        for (const item of img.srcset.split(',')) assets.push(item.trim().split(/\s+/)[0]);
      }
      return {
        title:one('title').textContent,meta,assets,
        canonicals:[...document.querySelectorAll('link[rel=canonical]')].map(n=>n.href),
        schemas:[...document.querySelectorAll('script[type="application/ld+json"]')].map(n=>JSON.parse(n.textContent))
      };
    });
    const {meta,title,schemas}=head;
    const indexable=publicRoutes.includes(route);
    assert(title.includes('KickMod') && meta.description && !titles.has(title) && !descriptions.has(meta.description),route);
    titles.add(title);
    descriptions.add(meta.description);
    for (const url of head.assets) {
      if (url.startsWith('#')) assert.equal(await crawler.locator(url).count(),1,route+' '+url);
      else assert(files.includes(url.split('#')[0]),route+' '+url);
    }
    assert.deepEqual(head.canonicals,indexable ? [site+route] : []);
    assert.equal(meta.robots,indexable ? 'index, follow' : 'noindex');
    assert(meta['og:image:alt']);
    const expected={
      'og:title':title,'og:description':meta.description,'og:type':'website','og:site_name':'KickMod',
      'og:url':site+route,'og:image':imageURL,'og:image:type':'image/png','og:image:width':'1200','og:image:height':'630',
      'twitter:card':'summary_large_image','twitter:title':title,'twitter:description':meta.description,
      'twitter:image':imageURL,'twitter:image:alt':meta['og:image:alt']
    };
    for (const [key,value] of Object.entries(expected)) assert.equal(meta[key],value,route+' '+key);
    assert.equal(schemas.length,indexable ? 1 : 0);
    if (!indexable) continue;
    const [schema]=schemas;
    assert.equal(schema['@context'],'https://schema.org');
    assert.equal(schema['@type'],route==='/' ? 'SoftwareApplication' : 'WebPage');
    assert.equal(schema.url,site+route);
    assert.equal(schema.image,imageURL);
    assert.equal(schema.description,meta.description);
    if (route==='/') {
      assert.equal(schema.name,'KickMod');
      assert.equal(schema.applicationCategory,'BrowserApplication');
      assert.equal(schema.operatingSystem,'Chrome, Firefox, Edge, Opera');
      assert.deepEqual(schema.offers,{'@type':'Offer',price:'0',priceCurrency:'USD'});
      assert.equal(schema.softwareVersion,manifest.version);
      assert.equal(schema.datePublished,release130.date);
    } else if (route==='/changelog/') {
      assert.equal(schema.dateModified,release130.date);
    }
  }
  const sitemap=await crawler.evaluate(xml=>{
    const doc=new DOMParser().parseFromString(xml,'application/xml');
    if (doc.querySelector('parsererror')) throw Error('Invalid sitemap XML');
    return [...doc.querySelectorAll('url')].map(u=>[u.querySelector('loc').textContent,u.querySelector('lastmod').textContent]);
  },readSource('website/sitemap.xml'));
  assert.deepEqual(sitemap.map(([url])=>url).sort(),publicRoutes.map(route=>site+route).sort());
  for (const [,date] of sitemap) assert.equal(new Date(date).toISOString().slice(0,10),date);
  assert(readSource('website/robots.txt').split(/\r?\n/).includes('Sitemap: '+site+'/sitemap.xml'));
  await crawler.goto('/og-preview.png');
  assert.deepEqual(await crawler.evaluate(()=>[document.images[0].naturalWidth,document.images[0].naturalHeight]),[1200,630]);
  await crawler.close();
  console.log('Static metadata, JSON-LD, social image, icons, sitemap, robots and asset paths passed');
}

async function navigate(key) {
  if(await visible('.mobile-toggle')) await click('.mobile-toggle');
  await click('[data-nav="'+key+'"]');
  await ready();
}
async function accordions() {
  const toggles=el('.release-toggle');
  assert.deepEqual(await el('.build').allTextContents(),['v1.3.0','v1.2.0','v1.1.3','v1.1.2','v1.1.1']);
  assert.deepEqual(await el('.release-body').evaluateAll(ns=>ns.map(n=>n.querySelectorAll('li').length)),[categories.length,5,13,8,5]);
  assert.deepEqual(await el('#notes-v1-3-0 .kind').evaluateAll(ns=>ns.map(n=>n.classList[1])),categories);
  assert.equal(await toggles.first().locator('time').getAttribute('datetime'),release130.date);
  assert(await el('.history').evaluate(section=>{
    if(section.offsetWidth>860 || getComputedStyle(section.querySelector('ul')).rowGap!=='14px') return false;
    return [...section.querySelectorAll('li')].every(item=>{
      const rect=selector=>item.querySelector(selector).getBoundingClientRect();
      const pill=rect('.kind'), title=rect('strong'), body=rect('p');
      return title.left>=pill.right && title.left-pill.right<=12 && title.top<pill.bottom &&
        body.top>=title.bottom && (section.offsetWidth<860 || body.height<=2*parseFloat(getComputedStyle(item.querySelector('p')).lineHeight)+1);
    });
  }));
  for (let i=0;i<5;i++) {
    const button=toggles.nth(i);
    const panel=el('#'+await button.getAttribute('aria-controls'));
    assert.equal(await button.getAttribute('aria-expanded'),String(!i));
    for (const open of [!!i,!i]) {
      await button.press('Enter');
      assert.equal(await button.getAttribute('aria-expanded'),String(open));
      assert.equal(await panel.evaluate(n=>!n.inert && n.offsetHeight>0),open);
    }
  }
}
async function featureIndex(lang,other) {
  await language(other);
  assert.equal(await attr('html','lang'),other);
  await language(lang);
  const names=await el('.example .notranslate').allTextContents();
  for(const name of ['sol_owl','arc_bug','neo_bug','lux_bot','orb_owl']) assert(names.includes(name));
  assert.equal(await el('.feature-toggle').count(),4);
  assert.equal(await el('input,[role=switch],.chat-row,.inspector').count(),0);
  await navigate('features');
  assert(page.url().endsWith('#features'));
  await page.mouse.move(1,1);
  for(const button of await el('.feature-toggle').all()) {
    const panel=el('#'+await button.getAttribute('aria-controls'));
    for (const open of [true,false]) {
      await button.press('Enter');
      assert.equal(await button.getAttribute('aria-expanded'),String(open));
      assert.equal(await panel.evaluate(n=>!n.inert && n.offsetHeight>0),open);
    }
  }
}
async function installer(lang) {
  const isRU=lang==='ru';
  assert.equal(await el('.install').innerText(),isRU?'Установить':'Install Extension');
  if (await visible('#nav')) {
    assert.deepEqual(await el('#nav a').allInnerTexts(),isRU?['Обзор','Функции','Обновления','Приватность']:['Overview','Capabilities','Releases','Privacy']);
  }
  assert.equal(await el('#features-title').innerText(),isRU?'Ключевые возможности':'Core Capabilities');
  assert(!await visible('#browsers'));
  await click('.install');
  assert.equal(await attr('.install','aria-expanded'),'true');
  assert.deepEqual(await el('#browsers a').allInnerTexts(),['Chrome','Firefox']);
  assert.deepEqual(await el('#browsers button:disabled > .notranslate').allInnerTexts(),['Edge','Opera']);
  assert.deepEqual(await el('#browsers .soon').allInnerTexts(),Array(2).fill(isRU?'Скоро':'Coming soon'));
  const logos=el('#browsers > * > svg.browser-icon:first-child');
  assert.equal(await logos.count(),4);
  assert(await logos.evaluateAll(icons=>icons.every(svg=>{
    const {width,height}=svg.getBoundingClientRect();
    const name=svg.nextElementSibling.textContent.toLowerCase();
    const opacity=Number(getComputedStyle(svg).opacity);
    return width===18 && height===18 && svg.getAttribute('aria-hidden')==='true' &&
      svg.querySelector('path') && svg.querySelector('[id^="'+name+'-"]') &&
      (svg.parentElement.disabled ? opacity>0 && opacity<1 : opacity===1);
  })));
  assert(await el('#browsers').evaluate(n=>n.scrollWidth===n.clientWidth));
  const rect=await el('#browsers').boundingBox();
  const {width,height}=page.viewportSize();
  assert(rect.y>=0 && rect.x>=0 && rect.y+rect.height<=height && rect.x+rect.width<=width);
  for (const [name,href] of Object.entries(links)) {
    const selector='.cta [data-link='+name+']';
    assert.equal(await attr(selector,'href'),href);
    assert.equal(await attr(selector,'target'),'_blank');
    assert.equal(await attr(selector,'rel'),'noopener noreferrer');
  }
  await page.keyboard.press('ArrowDown');
  assert(await el('#browsers a').first().evaluate(n=>n===document.activeElement));
  await page.keyboard.press('ArrowDown');
  assert(await el('#browsers a').last().evaluate(n=>n===document.activeElement));
  await page.keyboard.press('Escape');
  assert(!await visible('#browsers'));
  assert(await el('.install').evaluate(n=>n===document.activeElement));
  await click('.install');
  await page.mouse.click(1,1);
  assert(!await visible('#browsers'));
  if (width===1440) {
    // Chrome reserves its store URL. After checking the real href above, use
    // a local destination to exercise new-tab behavior without external traffic.
    for (const name of ['chrome','firefox']) {
      const link=el('#browsers [data-link='+name+']');
      const href=origin+'/?store='+name;
      await link.evaluate((a,url)=>a.href=url,href);
      await click('.install');
      const [tab]=await Promise.all([page.waitForEvent('popup'),link.click()]);
      await link.evaluate((a,url)=>a.href=url,links[name]);
      await tab.waitForLoadState();
      assert.equal(tab.url(),href);
      assert(await tab.evaluate(()=>window.opener===null));
      await tab.close();
      assert(!await visible('#browsers'));
    }
  }
}
async function email() {
  await page.setViewportSize({width:375,height:812});
  await page.goto('/privacy/');
  // Capture the browser API call without overwriting the user's system clipboard.
  await page.evaluate(()=>{
    window.writes=[];
    navigator.clipboard.writeText=async value=>{window.writes.push(value)};
  });
  for (const lang of ['en','ru']) {
    await language(lang);
    for (const where of ['.doc','.foot']) {
      const button=el(where+' .email');
      assert.equal(await button.innerText(),lang==='ru'?'Почта':'Email');
      await button.click();
      const result=el(where+' .success');
      assert.equal(await result.innerText(),lang==='ru'?'Скопировано':'Copied');
      assert(await result.isVisible());
    }
    await page.waitForTimeout(1700);
    assert(await visible('.foot .success'));
    await page.waitForTimeout(400);
    assert(!await visible('.foot .success') && !await visible('.doc .success'));
  }
  assert.deepEqual(await page.evaluate(()=>window.writes),Array(4).fill('meiweif@proton.me'));
  await page.evaluate(()=>{navigator.clipboard.writeText=async()=>{throw new DOMException('Denied','NotAllowedError')}});
  await click('.foot .email');
  assert(await visible('.foot .failure') && !await visible('.foot .success'));
  console.log('Email payloads, localized two-second confirmations and denied permission passed');
}
async function interactive(lang,width) {
  const other=lang==='en'?'ru':'en';
  await page.setViewportSize({width,height:820});
  await page.goto('/');
  await language(lang);
  await ready();
  assert.equal(await attr('html','lang'),lang);
  const lines=lang==='en'?['UPGRADE YOUR','KICK CHAT.']:['УДОБНЫЙ ЧАТ','ДЛЯ KICK.'];
  assert.deepEqual(await el('#headline > span').allInnerTexts(),lines);
  assert.equal(await el('#headline span.notranslate[translate=no]:visible').textContent(),'KICK');
  await installer(lang);
  if(width<760) {
    await click('.mobile-toggle');
    await page.keyboard.press('Escape');
    assert(!await visible('#nav'));
  }
  // Simulate a translation engine replacing text leaves with FONT wrappers.
  await page.evaluate(()=>{
    document.documentElement.lang='de';
    for (const item of document.querySelectorAll('[data-copy]')) {
      for (const node of [...item.childNodes]) if(node.nodeType===3) {
        const font=document.createElement('font');
        font.textContent=node.textContent;
        node.replaceWith(font);
      }
    }
  });
  await featureIndex(lang,other);
  await navigate('changelog');
  assert.equal(await attr('#nav [aria-current]','data-nav'),'changelog');
  await accordions();
  await navigate('features');
  assert.equal(await attr('#nav [aria-current]','data-nav'),'features');
  await page.reload();
  await ready();
  assert.equal(await attr('html','lang'),lang);
  assert(page.url().endsWith('#features'));
  assert.equal(await el('.history .text-link').evaluate(a=>getComputedStyle(a).textDecorationLine),'none');
  await click('.history .text-link');
  await page.waitForURL('**/changelog/');
  await accordions();
  await navigate('privacy');
  if(width===1440) await page.setViewportSize({width,height:1080});
  for (const section of ['overview','reads','choices','contact']) {
    await click('[data-section='+section+']');
    await ready();
    assert.equal(await attr('.contents [aria-current]','data-section'),section);
  }
  await el('[data-lang='+other+']').evaluate(b=>b.click());
  await ready();
  assert(page.url().endsWith('#'+other+'-contact'));
  assert.equal(await attr('.contents [aria-current]','data-section'),'contact');
  await page.evaluate(()=>scrollTo(0,0));
  await ready();
  assert.equal(await page.evaluate(()=>scrollY),0);
  await page.evaluate(()=>scrollTo(0,document.documentElement.scrollHeight));
  await ready();
  assert.equal(await attr('.contents [aria-current]','data-section'),'contact');
  await page.goto('/privacy/#'+lang+'-server');
  await ready();
  assert.equal(await attr('html','lang'),lang);
  assert.equal(await attr('.contents [aria-current]','data-section'),'reads');
  // A deep link controls this visit only. Explicit selection persists across pages.
  await language(lang);
  await click('.foot [href="/api/"]');
  await page.waitForURL('**/api/');
  await ready();
  assert.equal(await attr('html','lang'),lang);
  assert.equal(await el('h1').innerText(),lang==='en'?'Public API Reference':'Справочник публичного API');
  assert(!(await page.content()).includes('api.kickmod.dev'));
  assert.deepEqual(await el('tbody .method').allInnerTexts(),['GET /users','GET /typing']);
  assert.deepEqual(await el('tbody td').allInnerTexts(),Array(2).fill(lang==='en'?'45 requests / min':'45 запросов / мин'));
  assert.deepEqual((await el('pre code').allTextContents()).map(s=>JSON.parse(s)),[
    {users:[{username:'arc_bug',badge:true,color:'#53fc18',tier:2}]},{users:['arc_bug','orb_owl']}
  ]);
  for (const section of ['overview','limits','users','typing']) {
    await click('[data-section='+section+']');
    await ready();
    assert.equal(await attr('.contents [aria-current]','data-section'),section);
    assert(page.url().endsWith('#'+lang+'-'+section));
  }
  await navigate('features');
  assert(page.url().endsWith('/#features'));
  console.log('Interaction checks passed',width,lang);
}
async function layout() {
  for (const route of routes) {
    await page.goto(route);
    assert.equal(await attr('.mast .mark','src'),'/icon48.png');
    assert.equal(await el('a[href^="mailto:"],.email svg,#motion,.hero-base,.foot [href="#top"],.foot [data-link=github] svg').count(),0);
    assert(!(await page.content()).includes('meiweif@proton.me'));
    assert.deepEqual(await el('.foot nav a').evaluateAll(nodes=>nodes.map(a=>a.getAttribute('href'))),['/privacy/','/badges/','/api/',links.github]);
    const unprotected=await page.evaluate(()=>{
      const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
      const bad=[];
      while(walker.nextNode()){
        const n=walker.currentNode;
        if(/\b(KickMod|Chrome|Edge|Opera|Firefox|GitHub|Alt|Shift|v1\.2\.0|sol_owl|arc_bug|neo_bug|lux_bot|orb_owl)\b/i.test(n.data)
            && !n.parentElement.closest('span.notranslate[translate=no]'))bad.push(n.data);
      }
      return bad;
    });
    assert.deepEqual(unprotected,[]);
    for (const href of await el('a').evaluateAll(nodes=>nodes.map(node=>node.href))) {
      const link=new URL(href);
      if (link.origin===origin) {
        assert(routes.includes(link.pathname),href);
        if (link.hash && link.pathname===route) assert.equal(await el(link.hash).count(),1,href);
      } else {
        assert(Object.values(links).includes(href),href);
      }
    }
    for(const lang of ['en','ru']) {
      await language(lang);
      await ready();
      assert.equal(await attr('meta[property="og:title"]','content'),await page.title());
      assert.equal(await attr('meta[name="twitter:description"]','content'),await attr('meta[name="description"]','content'));
      if (route==='/badges/') {
        assert.deepEqual(await el('.tiers strong').allInnerTexts(),['Scout','Hyper','Mod','Godmode']);
        assert.deepEqual(await el('.tiers li > span').allInnerTexts(),lang==='en'
          ? ['From the start','24 hours','7 days','30 days'] : ['С самого начала','24 часа','7 дней','30 дней']);
      }
      for(const width of [320,350,360,375,390,412,480,560,600,760,768,840,850,960,980,1024,1140,1280,1440,1920]) {
        await page.setViewportSize({width,height:880});
        const problem=await page.evaluate(()=>{
          const html=document.documentElement;
          const bad=[...document.querySelectorAll('button,a:not(.skip),h1,h2,h3,.strip,.example,.intro,.doc,.section-title,table,pre,.bar,.release')].filter(n=>n.clientWidth && n.scrollWidth>n.clientWidth+2);
          const intro=document.querySelector('.intro p');
          if (intro && intro.offsetHeight>2*parseFloat(getComputedStyle(intro).lineHeight)+1) bad.push(intro);
          const headline=document.querySelector('#headline');
          if (headline && Math.abs(headline.offsetHeight-2*parseFloat(getComputedStyle(headline).lineHeight))>1) bad.push(headline);
          const cta=document.querySelector('.cta');
          if (cta && cta.clientHeight>cta.firstElementChild.offsetHeight) bad.push(cta);
          return [html.scrollWidth>html.clientWidth,...bad.map(n=>n.className+' '+n.innerText.slice(0,15))];
        });
        if (problem[0] || problem.length>1) errors.push([route,width,lang,problem]);
      }
    }
  }
  console.log('Checked',routes.length,'routes at 20 widths in both languages');
}
async function navigation() {
  await page.setViewportSize({width:1280,height:840});
  await page.goto('/404.html');
  await page.keyboard.press('Tab');
  assert(await el('.skip').evaluate(a=>a.matches(':focus-visible')));
  await page.keyboard.press('Enter');
  assert(await el('#main h1').evaluate(n=>n===document.activeElement));
  await click('.missing a');
  await page.waitForURL(origin+'/');
  for (const target of ['/api/','/badges/','/privacy/']) {
    await click('.foot a[href="'+target+'"]');
    await page.waitForURL(origin+target);
  }
  await click('.foot .brand');
  await page.waitForURL(origin+'/');
  await click('#ver');
  await page.waitForURL(origin+'/#changelog');
  await click('.mast .brand');
  await page.waitForURL(origin+'/#overview');
  assert.equal(await page.evaluate(()=>scrollY),0);
  console.log('Keyboard skip, footer, version and home links passed');
}
async function homeLinks() {
  for (const [width,lang] of [[1440,'en'],[1440,'ru'],[360,'en'],[360,'ru']]) {
    await page.setViewportSize({width,height:820});
    await page.goto('/');
    await language(lang);
    for (const from of ['/privacy/','/api/']) {
      for (const key of ['home','features','brand']) {
        await page.goto(from);
        if (key==='brand') await click('.mast .brand');
        else await navigate(key);
        const features=key==='features';
        await page.waitForURL(origin+(features?'/#features':'/#overview'));
        await ready();
        assert.equal(await attr('html','lang'),lang);
        assert.equal(await attr('#nav [aria-current]','data-nav'),features?'features':'home');
        assert.equal(await attr('.mobile-toggle','aria-expanded'),'false');
        if (features) assert(Math.abs((await el('#features').boundingBox()).y)<1);
        else assert.equal(await page.evaluate(()=>scrollY),0);
      }
    }
  }
  console.log('Overview, Capabilities and logo from Privacy and API passed in EN and RU');
}
async function heroHover() {
  const install=el('.install');
  const before=await install.boundingBox();
  assert.equal(await install.evaluate(n=>getComputedStyle(n).backgroundColor),'rgb(83, 252, 24)');
  await install.hover();
  await install.evaluate(n=>Promise.all(n.getAnimations().map(a=>a.finished)));
  assert.deepEqual(await install.boundingBox(),before);
  assert.deepEqual(await install.evaluate(n=>{
    const style=getComputedStyle(n);
    return [style.backgroundColor,style.boxShadow,style.transform];
  }),['rgb(69, 224, 16)','rgba(0, 0, 0, 0.22) 0px 0px 12px 0px inset','none']);
  const github=el('a[data-link=github]');
  assert.equal(await github.count(),2);
  for (const link of await github.all()) {
    await link.hover();
    await link.evaluate(n=>Promise.all(n.getAnimations().map(a=>a.finished)));
    assert.deepEqual(await link.evaluate(n=>{
      const style=getComputedStyle(n);
      return [style.color,style.textDecorationLine,style.borderBottomWidth];
    }),['rgb(255, 255, 255)','none','0px']);
  }
  const brand=el('.foot .brand');
  assert.equal(await brand.evaluate(n=>getComputedStyle(n).color),'rgb(244, 246, 248)');
  await brand.hover();
  await brand.evaluate(n=>Promise.all(n.getAnimations().map(a=>a.finished)));
  assert.equal(await brand.evaluate(n=>getComputedStyle(n).color),'rgb(244, 246, 248)');
  await page.mouse.move(1,1);
  await page.evaluate(()=>scrollTo(0,0));
  await ready();
}
async function motion() {
  await page.setViewportSize({width:1440,height:900});
  await page.addInitScript(()=>{
    // Measure real frame submissions in the test browser only.
    const proto=WebGL2RenderingContext.prototype;
    const draw=proto.drawArrays;
    window.framesDrawn=0;
    proto.drawArrays=function(...args){
      window.framesDrawn++;
      return draw.apply(this,args);
    };
  });
  await page.goto('/');
  await ready();
  const frames=()=>page.evaluate(()=>window.framesDrawn);
  async function still(){
    const start=await frames();
    await page.waitForTimeout(140);
    assert.equal(await frames(),start);
  }
  assert(await frames()>0);
  await still();
  assert(!await visible('#motion'));
  await page.emulateMedia({reducedMotion:'no-preference'});
  await ready();
  await heroHover();
  const start=await frames();
  const before=Date.now();
  await page.waitForTimeout(1500);
  const rate=1000*((await frames())-start)/(Date.now()-before);
  console.log('Canvas submissions per second at 1440 × 900:',rate.toFixed(1));
  assert(rate>0 && rate<63);
  await page.evaluate(()=>{
    Object.defineProperty(document,'hidden',{value:true,configurable:true});
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await still();
  const hidden=await frames();
  await page.evaluate(()=>{
    delete document.hidden;
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.waitForFunction(count=>window.framesDrawn>count,hidden);
  await click('[data-nav=features]');
  await page.waitForFunction(()=>document.querySelector('#features').getBoundingClientRect().top<=0);
  await ready();
  await still();
  const first=el('.feature-toggle').first();
  await first.hover();
  await page.waitForFunction(()=>document.querySelector('#moderation').offsetHeight>50);
  await first.evaluate(n=>Promise.all(n.getAnimations({subtree:true}).map(a=>a.finished)));
  assert.equal(await first.locator('.index').evaluate(n=>getComputedStyle(n).color),'rgb(83, 252, 24)');
  await first.click();
  await page.mouse.move(1,1);
  assert.equal(await first.getAttribute('aria-expanded'),'true');
  await first.click();
  await page.waitForFunction(()=>document.querySelector('#moderation').offsetHeight===0);
  const version=el('.release-toggle').first();
  await version.hover();
  await ready();
  const release=el('.release').first();
  await release.evaluate(n=>Promise.all(n.getAnimations().map(a=>a.finished)));
  assert.deepEqual(await release.evaluate(n=>{
    const style=getComputedStyle(n);
    return [style.backgroundColor,style.borderColor,style.borderRadius];
  }),['rgb(20, 25, 29)','rgb(38, 46, 53)','10px']);
  await version.click();
  await page.waitForFunction(()=>document.querySelector('.release-body').offsetHeight===0);
  await version.click();
  await page.evaluate(()=>Promise.all(document.getAnimations().map(a=>a.finished.catch(()=>{}))));
  assert(await el('.release-body').first().evaluate(n=>n.clientHeight===n.scrollHeight && n.clientHeight>0));
  // Activate without Playwright scrolling the header into view first.
  await el('[data-nav=home]').evaluate(a=>a.click());
  await page.waitForFunction(()=>scrollY===0);
  await ready();
  assert.equal(await attr('#nav [aria-current]','data-nav'),'home');
  console.log('Canvas pause, hover previews, click persistence and release motion passed');
}
async function touch() {
  const phone=await browser.newPage({viewport:{width:375,height:812},isMobile:true,hasTouch:true,deviceScaleFactor:3});
  await phone.goto(origin);
  await phone.waitForFunction(()=>document.querySelector('canvas').width>300);
  assert(await phone.locator('canvas').evaluate(n=>n.width<=1.25*n.clientWidth && n.height<=1.25*n.clientHeight));
  await phone.tap('.install');
  assert(await phone.isVisible('#browsers'));
  await phone.tap('#headline');
  assert(!await phone.isVisible('#browsers'));
  await phone.tap('.mobile-toggle');
  await phone.tap('[data-nav=features]');
  await phone.waitForFunction(()=>document.querySelector('#features').getBoundingClientRect().top<=0);
  const first=phone.locator('.feature-toggle').first();
  for(const state of ['true','false']) {
    await first.tap();
    assert.equal(await first.getAttribute('aria-expanded'),state);
  }
  await phone.setViewportSize({width:812,height:375});
  assert(await phone.evaluate(()=>document.documentElement.scrollWidth===innerWidth));
  await phone.close();
  console.log('Touch and device pixel ratio cap passed');
}
try {
  console.log('Google Chrome',browser.version());
  await metadata();
  await layout();
  assert.deepEqual(errors,[]);
  await navigation();
  await homeLinks();
  for(const width of [1440,768,360]) for(const lang of ['en','ru']) await interactive(lang,width);
  await email();
  await motion();
  await touch();
  assert.deepEqual(errors,[]);
  console.log('No overflow, runtime errors, failed assets or external requests.');
} finally {
  await browser.close();
  server.close();
}
