/* Capture original KickMod surfaces, never rebuild their UI. Run from this directory.
 * Each run uses a temporary Chromium profile and intercepts chat traffic. */
import { chromium } from 'playwright';
import { readFile, writeFile, mkdir, copyFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';

process.chdir(fileURLToPath(new URL('.', import.meta.url)));
const root = resolve('../../..');
const media = 'media/';
for(const badge of ['scout','hyper','mod','godmode'])
  await copyFile('../../../icons/badges/'+badge+'.png',media+badge+'.png');
const read = f => readFile(f, 'utf8');
const meta = {version: JSON.parse(await read('../../../manifest.json')).version};
assert.equal(meta.version, '1.3.0', 'Check the release before refreshing the store captures');
await mkdir(media, {recursive:true});
const c = await chromium.launchPersistentContext('', {
  headless:true, channel:'chromium', reducedMotion:'reduce', deviceScaleFactor:2.5,
  locale:'ru-RU',timezoneId:'UTC', viewport:{width:1440,height:712},
  args:['--lang=ru-RU','--disable-extensions-except='+root,'--load-extension='+root,'--mute-audio','--disable-background-networking','--enable-unsafe-swiftshader']
});

const pause=(p,ms)=>p.waitForTimeout(ms);
const errors=[];
c.on('page',p=>p.on('pageerror',e=>errors.push(String(e))));
try{
  const worker=c.serviceWorkers()[0]||await c.waitForEvent('serviceworker');
  const ext=worker.url().split('/background/')[0];
  await c.route(/^https?:/,r=>r.fulfill({json:{}}));
  await c.routeWebSocket(/.*/,()=>{});
  await new Promise(resolve=>setTimeout(resolve,700));
  await worker.evaluate(()=>chrome.storage.local.set({
        "kickmod:lang": "ru",
        "kickmod:followCounter":true,
        "kickmod:cmdResponder":true,
        "kickmod:cmdRules":[{id:'one',trigger:'!расписание',response:'Стримы по будням в 19:00 по Москве.'}],
        "kickmod:quickPresets":[{id:'a',title:'Приветствие',message:'Всем привет! Рады вас видеть.'},{id:'b',title:'Без спойлеров',message:'Давайте без спойлеров, пожалуйста.'},{id:'c',title:'Расписание',message:'Стримы по будням в 19:00 по Москве.'}],
        "kickmod:quickButtons":true,"kickmod:welcome":"shown"
  }));
  const p=await c.newPage();
  p.setDefaultTimeout(3800);
  await p.setViewportSize({width:364,height:408});
  await p.goto(ext+'/popup/popup.html');
  await p.evaluate(()=>document.fonts.ready);await pause(p,500);
  await p.screenshot({path:media+'popup.png'});
  await p.setViewportSize({width:1020,height:1010});
  for(const [section,id] of [['mod-responder','cmdSetting'],['mod-macros','quickSetting']]){
    await p.goto(ext+'/pages/options.html#'+section);
    await pause(p,620);
    const card=p.locator('#'+id);
    if(!await card.isVisible())await p.locator('#nav-'+section).evaluate(el=>el.click());
    await card.waitFor();
    if(id==='quickSetting')await p.locator('#quickPresetsTrigger[aria-expanded="false"]').evaluateAll(els=>els[0]?.click());
    await p.evaluate(()=>document.fonts.ready);await pause(p,460);
    const entry=id==='cmdSetting'?p.locator('#cmdList > *').first():p.locator('#quickList > *').nth(1);
    await entry.screenshot({path:media+id+'.png'});
  }
  await p.setViewportSize({width:488,height:960});
  await p.goto(ext+'/pages/options.html#mod-stats');
  await p.locator('#nav-mod-stats').evaluate(el=>el.click());
  const launcher=p.locator('.dash-stats-card');
  await launcher.waitFor();
  await p.locator('#channelInput').fill('turbonova');
  await pause(p,500);
  await p.locator('#channelInput').blur();
  console.log('launcher',await launcher.boundingBox());
  await launcher.screenshot({path:media+'launcher.png'});
  // Replay the project's existing store demo records into the real statistics
  // session. The page calculates every KPI, chart, ranking and filtered row.
  const source=await read('../../promo-banners/capture.mjs');
  const demo=source.match(/const log = (\[[\s\S]*?\n\s*\]);/);
  const log=JSON.parse(demo[1]);
  const ru=JSON.parse(source.match(/const LOG_RU = ({[\s\S]*?\n});/)[1]);
  for(const rec of log)rec[5]=ru[rec[5]]||rec[5];
  const stats=await c.newPage();
  const width=1152;
  await stats.setViewportSize({width,height:1450});
  await stats.clock.setFixedTime(new Date('2026-12-21T20:21:02Z'));
  await stats.addInitScript(records=>{
    document.addEventListener('load',event=>{
      if(!event.target.src?.endsWith('/lib/tracker.js'))return;
      const tracker=KickModTracker, original=tracker.getChannelData;
      tracker.getChannelData=slug=>({...original(slug),connection:'connected'});
      tracker.startTracking=async slug=>{
        const session=tracker.getPageSession(slug);
        const now=Date.now();
        session.startedAt=now-45*60000+40000;
        session.minuteBuckets=new Map();
        for(let i=0;i<45;i++){
          const messages=Math.round(120+55*Math.sin(i/5)+28*Math.sin(i/1.7)+(i>31&&i<37?90:0));
          session.minuteBuckets.set(String(i),{bans:0,timeouts:0,messages});
          session.messageCount+=messages;
        }
        records.slice().reverse().forEach(([ago,actionType,target,moderator,minutes,lastMessage,unbanned],i)=>{
          const createdAt=now-ago*60000+20000;
          const record={id:'demo-'+i,actionType,target,moderator,lastMessage,createdAt};
          if(minutes)record.durationSeconds=minutes*60;
          if(unbanned)record.unbannedAt=createdAt+120000;
          (actionType==='delete'?session.deletions:session.actions).push(record);
          if(actionType!=='delete') session.minuteBuckets.get(String(Math.floor((createdAt-session.startedAt)/60000)))[actionType+'s']++;
        });
        session.chatters=new Set(Array.from({length:1284},(_,i)=>i));
        session.revision++;
        return {ok:true,verified:true};
      };
    },true);
  },log);
  await stats.goto(ext+'/pages/kick-statistics.html?channel=turbonova');
  await stats.waitForFunction(()=>parseInt(document.querySelector('#statTotalValue')?.innerText)>0,null,{timeout:6000});
  assert.equal(await stats.locator('#statTotalValue').innerText(),'17');
  await stats.evaluate(()=>document.fonts.ready);
  await pause(stats,620);

  const first=await stats.locator('#logBody tr').first().boundingBox();
  const crop={x:0,y:0,width,height:Math.floor(first.y+first.height*3)};
  await stats.screenshot({path:media+'analytics.png',clip:crop});
  await stats.mouse.move(825,488);
  await pause(stats,330);
  await stats.screenshot({path:media+'chart.png',clip:crop});
  // Use the responsive two-column view. Frame whole sections, leaving
  // enough room around the filters and legend without changing any CSS.
  const layout={width:872};
  await stats.setViewportSize({width:layout.width,height:1400});
  await stats.mouse.move(0,0);
  await pause(stats,450);
  const end=await stats.locator('.chart-panel').boundingBox();
  layout.height=Math.ceil((end.y+end.height+8)/2)*2;
  const frame={x:0,y:0,width:layout.width,height:layout.height};
  for(const [name,id,total] of [['summary','toggleAll','17'],['bans','toggleBans','7'],['timeouts','toggleTimeouts','10']]){
    const target=stats.locator('#'+id);
    layout[name]=await target.boundingBox();
    await target.click();await stats.mouse.move(0,0);await pause(stats,450);
    assert.equal(await stats.locator('#statTotalValue').innerText(),total);
    await stats.screenshot({path:media+name+'.png',clip:frame});
  }
  console.log(layout);
  await writeFile(media+'stats.js','window.STATS = '+JSON.stringify(layout,null,2)+';\n');
  assert.deepEqual(errors,[]);
}finally{await c.close()}
