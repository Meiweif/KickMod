// Capture the installed build, including the closed session tooltip. Nothing
// from this isolated page is connected to Kick. Only extension pixels are used.
import {chromium} from 'playwright';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import sharp from 'sharp';
process.chdir(fileURLToPath(new URL('.',import.meta.url)));
const root=resolve('../../..'), data={width:480,height:428};
assert.equal(JSON.parse(await readFile(root+'/manifest.json')).version,'1.3.0');
await mkdir('qa',{recursive:true});
// A real buffered, seekable video element under the transparent capture.
// The illustrative recording is composited separately at output frame rate.
const sample=execFileSync('ffmpeg',['-v','error','-f','lavfi','-i','color=c=0x172b32:size=480x368:rate=5:duration=24','-an','-c:v','libvpx','-f','webm','-'],{windowsHide:true});
const context=await chromium.launchPersistentContext('',{headless:true,channel:'chromium',
  locale:'ru-RU',deviceScaleFactor:2,viewport:{width:980,height:628},
  args:['--lang=ru-RU','--disable-extensions-except='+root,'--load-extension='+root,'--mute-audio','--disable-background-networking']});
const fixture=`<!DOCTYPE html><html lang="ru"><meta charset="utf-8">
<style>body{margin:0}#channel-content{width:480px}#host{width:480px;height:368px;position:relative}
video{width:100%;height:100%;opacity:0}.z-controls{display:flex;position:absolute;bottom:14px;left:0;right:0;height:32px;justify-content:space-between}
.z-controls>div{width:90px;height:32px} [data-testid=title-card]>div{display:flex;align-items:center;justify-content:center;height:60px}
a{width:1px;height:1px}#chatroom-messages{position:absolute;left:620px;top:40px;width:240px;height:410px;overflow:hidden}</style>
<div id="channel-content"><div id="host"><video muted id="video-player" preload="auto"></video>
<div class="z-controls"><div></div><div><span data-testid="video-player-fullscreen"></span></div></div></div>
<div data-testid="title-card"><div><a href="/category/travel"></a></div></div></div>
<div id="chatroom-messages"></div>
<script>document.addEventListener('kickmod:hydration-ask',e=>e.preventDefault(),true)</script></html>`;
const stitched='https://demo.invalid/v1/master/abc/test/travel/master.m3u8';
const playlist='#EXTM3U\n#EXT-X-TARGETDURATION:6\n#EXTINF:6,\npart.ts\n#EXT-X-ENDLIST';
const online=2684;
try{
  const worker=context.serviceWorkers()[0]||await context.waitForEvent('serviceworker');
  const ext=worker.url().split('/background/')[0];
  await context.routeWebSocket(/.*/,()=>{});
  await context.route(/^https?:/,route=>{
    const url=new URL(route.request().url()),path=url.pathname;
    const json=value=>route.fulfill({json:value});
    if(path==='/turbonova')return route.fulfill({contentType:'text/html',body:fixture});
    if(path.endsWith('/livestream'))return json({data:{viewers:online}});
    if(path.endsWith('/playback'))return json({playback_url:'https://demo.invalid/live.m3u8?test=1',video_session:{auto_ads_enabled:true}});
    if(path==='/api/v2/channels/turbonova')return json({playback_url:'https://demo.invalid/live.m3u8?test=2'});
    if(path.endsWith('/vod_session'))return json({manifestUrl:stitched});
    if(path.endsWith('.m3u8'))return route.fulfill({contentType:'application/vnd.apple.mpegurl',headers:{'access-control-allow-origin':'*'},body:url.href===stitched?playlist.replace('#EXTINF','#EXT-X-CUE-OUT:6\n#EXTINF'):playlist});
    return json({});
  });
  const p=await context.newPage(),opts=await context.newPage();
  const pause=n=>p.waitForTimeout(n);
  await pause(650);
  await worker.evaluate(()=>chrome.storage.local.set({'kickmod:lang':'ru','kickmod:welcome':'shown','kickmod:playerControls':true,'kickmod:hiddenViewers':false,'kickmod:sessionStats':true,'kickmod:adblock':false}));
  p.setDefaultTimeout(7500);opts.setDefaultTimeout(6000);
  await p.goto('https://kick.com/turbonova');
  await p.evaluate(bytes=>{
    const v=document.querySelector('video');
    v.src=URL.createObjectURL(new Blob([Uint8Array.from(atob(bytes),c=>c.charCodeAt(0))],{type:'video/webm'}));
    let index=0;
    window.messages=(n)=>{
      for(let i=0;i<n;++i){
        const row=document.createElement('div'),b=document.createElement('button');
        row.dataset.index=index;b.className='font-bold';b.setAttribute('data-prevent-expand','');
        b.textContent='Зритель'+(index++%63);row.append(b);
        document.getElementById('chatroom-messages').append(row);
      }
    };
    messages(45);window.batch=setInterval(()=>messages(4),2000);
  },sample.toString('base64'));
  const started=Date.now();
  const clip={x:0,y:0,width:480,height:428};
  const shot=async name=>{await pause(85);await p.screenshot({path:'media/'+name+'.png',clip,omitBackground:true})};
  const player=p.locator('[data-kickmod-player]');
  await player.waitFor();
  await p.waitForFunction(()=>document.querySelector('video').buffered.length);
  await p.evaluate(()=>document.querySelector('video').currentTime=16);
  await p.mouse.move(521,40);
  await shot('playNormal');
  const speed=player.locator('.rate'),faster=player.locator('[data-rate="1.5"]'),back=player.locator('[data-delta="-10"]');
  data.rate=await speed.boundingBox();
  await speed.click();await shot('playMenu');
  data.faster=await faster.boundingBox();
  await faster.hover();await shot('playChoice');await faster.click();
  await p.mouse.move(521,40);await shot('playFast');
  assert.equal(await speed.innerText(),'1.50x');
  data.back=await back.boundingBox();await back.hover();await shot('playSeek');await back.click();
  data.recording=await p.evaluate(()=>{const v=document.querySelector('video');return {speed:v.playbackRate,from:16,to:v.currentTime}});
  assert.deepEqual(data.recording,{speed:1.5,from:16,to:6});
  console.log(data.recording);
  await p.mouse.move(521,40);
  await p.locator('.z-controls').evaluate(n=>n.style.display='none');
  await opts.setViewportSize({width:528,height:930});
  async function setting(section,id,key,toggle){
    await opts.goto(ext+'/pages/options.html#'+section);
    await opts.locator('#nav-'+section).evaluate(el=>el.click());
    const row=opts.locator('label[for="'+id+'Toggle"]');
    await row.waitFor();await opts.evaluate(()=>document.fonts.ready);await pause(400);
    const input=row.locator('input');
    const capture=async suffix=>{
      const file='media/'+key+suffix+'.png';
      await row.screenshot({path:file});
      const {width,height}=await sharp(file).metadata();
      const bounds=await row.boundingBox(),box=await input.boundingBox();
      data[key]={width:width/2,height:height/2,x:box.x-bounds.x+box.width/2,y:box.y-bounds.y+box.height/2};
    };
    if(toggle){
      assert(!await input.isChecked());
      await capture('Off');
      await input.click();await pause(450);assert(await input.isChecked());
    }
    await capture('On');
    console.log(key,data[key]);
  }
  await setting('player-controls','player','rateSetting',false);
  assert.equal(await p.locator('[data-kickmod-viewers]').count(),0);
  await setting('player-controls','hiddenViewers','reveal',true);
  const count=p.locator('[data-kickmod-viewers] .count');
  await count.waitFor();data.count=await count.boundingBox();
  const onlineText=await count.innerText();console.log(onlineText);
  assert(onlineText.includes('2,684')&&onlineText.includes('смотрят'));
  await shot('audience');
  const playback=()=>p.evaluate(()=>fetch('/api/v1/stream/abc/playback').then(r=>r.json()));
  assert((await playback()).video_session.auto_ads_enabled);
  await setting('player-ads','adblock','block',true);
  await p.waitForFunction(()=>localStorage.getItem('kickmod:adblock')==='1');
  const live=await playback();
  assert(live.playback_url.endsWith('test=2')&&!live.video_session.auto_ads_enabled);
  assert.equal(await p.locator('[data-kickmod-ad-note]').count(),0);
  data.liveTest=true;
  const vod=await p.evaluate(()=>fetch('/api/v1/stream/vod_session').then(r=>r.json()));
  assert(vod.manifestUrl.endsWith('/travel/master.m3u8')&&vod.manifestUrl!==stitched);
  const note=p.locator('[data-kickmod-ad-note] .note.show');
  await note.waitFor();data.vod=await note.innerText();
  assert.equal(data.vod,'Реклама пропущена');
  await pause(220);
  await sharp(await p.screenshot({clip,omitBackground:true})).extract({left:0,top:0,width:960,height:736}).png().toFile('media/skipped.png');
  console.log(data.vod);
  await setting('chat-tools','sessionStats','activity',false);
  await p.bringToFront();
  // Wait for a full minute so the real session counter can compute a rate.
  await pause(Math.max(1000,69000-(Date.now()-started)));
  await p.evaluate(()=>clearInterval(window.batch));
  await count.hover();
  const tip=p.locator('[data-kickmod-stats-tip]');
  await tip.waitFor({state:'attached'});await shot('activityTip');
  await p.evaluate(()=>messages(1));await pause(160);await shot('activityNext');
  await p.mouse.move(525,50);
  await tip.waitFor({state:'detached'});
  data.online=online;
  await writeFile('media/viewer.js','window.VIEWER = '+JSON.stringify(data,null,2)+';\n');
  console.log(data);
}finally{await context.close()}
