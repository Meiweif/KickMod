import {chromium} from 'playwright';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import sharp from 'sharp';
process.chdir(fileURLToPath(new URL('.',import.meta.url)));
const url=pathToFileURL('index.html').href;
import {names,size,times} from './specs.mjs';
await mkdir('qa',{recursive:true});
const browser=await chromium.launch();
const errors=[], report={};
async function open(query,width,height,motion='no-preference'){
  const page=await browser.newPage({viewport:{width,height},reducedMotion:motion});
  page.on('pageerror',err=>errors.push(err.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  page.on('requestfailed',r=>errors.push(r.url()));
  await page.goto(url+query);
  await page.evaluate(()=>window.ready);
  return page;
}
try{
  for(const [i,name] of names.entries()){
    const data=await sharp('out/'+name+'.png').metadata();
    const {width,height}=size(i+1);
    assert.deepEqual([data.width,data.height,data.channels,data.format,data.depth],[width,height,3,'png','uchar']);
    const p=await open('?banner='+(i+1),width,height);
    const result=await p.evaluate(()=>{
      const r=node=>node.getBoundingClientRect();
      const bounds=[...document.querySelectorAll('.brand,#ver,h1,h1 span,p,.picture,.picture img,.signature,.domain,li,.counter img,.launcher,.result')].map(r);
      const full=bounds.every(b=>b.left>=0&&b.top>=0&&b.right<=innerWidth+.01&&b.bottom<=innerHeight+.01);
      const [a,b]=[document.querySelector('.copy'),document.querySelector('.picture')].map(n=>n&&r(n));
      return {
        full,
        masthead:['.mast .brand','.mast #ver'].map(s=>r(document.querySelector(s)).width>0),
        separated:!a||a.bottom<=b.top||a.right<=b.left||b.right<=a.left,
        faces:[...document.fonts].map(f=>[f.family,f.status]),
        loaded:[...document.images].every(img=>img.complete&&img.naturalWidth>0)
      }
    });
    assert(result.full&&result.separated&&result.loaded,name);
    assert.deepEqual(result.masthead,[i===0,i===0],name+' masthead');
    assert(result.faces.length===6&&result.faces.every(([,status])=>status==='loaded'));
    await p.close();
  }
  report.banners=names.map((name,i)=>({name,...size(i+1),masthead:i===0}));
  const raw=await sharp('media/emoteRow.png').removeAlpha().raw().toBuffer();
  const filmRow=await sharp('media/emoteRowFilm.png').ensureAlpha().raw().toBuffer();
  let clear=0,opaque=0,maxDelta=0;
  for(let i=0;i<1200*75;i++){
    const a=filmRow[4*i+3]/255;
    if(!a)clear++;
    if(a===1)opaque++;
    if(i%1200<14||i%1200>=1186)assert.equal(a,0,'opaque chat gutter');
    for(let k=0;k<3;k++){
      const restored=Math.round(filmRow[4*i+k]*a+[9,11,15][k]*(1-a));
      maxDelta=Math.max(maxDelta,Math.abs(restored-raw[3*i+k]));
    }
  }
  report.row={clear,opaque,maxDelta};
  assert(clear>2400&&opaque>8000&&maxDelta<=1,'7TV row alpha or colour mismatch '+JSON.stringify(report.row));
  for (const [file,ref] of [['icon','website/icon128'],...['scout','hyper','mod','godmode'].map(b=>[b,'icons/badges/'+b])]){
    const source=await readFile('../../../'+ref+'.png').catch(e=>{if(e.code!=='ENOENT')throw e});
    if(source)assert((await readFile('media/'+file+'.png')).equals(source),file+' changed');
  }
  // Verify that the two reader-facing parts of the still (top line and
  // pause notice) both correspond to the real, unmasked Alt capture.
  const brightness=async file=>{
    const pix=await sharp(file).extract({left:0,top:160,width:1200,height:62}).greyscale().raw().toBuffer();
    let max=0;
    for(const n of pix)max=Math.max(max,n);
    return max;
  };
  report.firstLinePeak=await brightness('media/paused.png');
  assert(report.firstLinePeak>218);
  for(const [name,ref] of [['onest','Onest'],['unbounded','Unbounded'],['jetbrains-mono','JetBrains Mono']]){
    const definitions=await readFile('media/type.js','utf8');
    assert(definitions.includes(ref));
    for(const script of ['cyrillic','latin']){
      const path='../../../website/fonts/'+name+'-'+script+'.woff2';
      const source=await readFile(path).catch(e=>{if(e.code!=='ENOENT')throw e});
      if(source)assert(definitions.includes(source.toString('base64')));
    }
  }
  const page=await open('?film',1920,1080);
  report.sweep=await page.evaluate(()=>{
    const problems=new Set(),pressed=[],stages=new Set();
    const chapters=['intro','stats','emotes','hold','watch','roles','outro'];
    const copy=['Все для чата и модерации на Kick','Смайлы и пикер 7TV','Вот это да!','Зажмите ALT для паузы в чате','Смотрите с комфортом','Бейдж и оформление','Установить в Chrome'];
    const text=art.textContent.replace(/\s+/g,' ')+' '+SHOTS.submits.emote;
    for(const label of copy)if(!text.includes(label))problems.add('missing '+label);
    if(/recast/i.test(text))problems.add('obsolete brand');
    if(film.starts.join()!=='0,0.8,6.5,12.5,17.5,32.5,36.5'||/Быстрые кнопки|Авто-ответчик/.test(text))problems.add('obsolete cut');
    if(!VIEWER.liveTest||VIEWER.vod!=='Реклама пропущена'||VIEWER.recording.speed!==1.5||VIEWER.recording.from-VIEWER.recording.to!==10)problems.add('viewer controls');
    if(SHOTS.submits.emote!=='Вот это да! peepoHappy')problems.add('chat capture');
    if(!document.querySelector('#emotes .result[data-film]')||document.querySelectorAll('.result').length!==1)problems.add('wrong row');
    const transport=[],typed=new Set();
    const rect=n=>n.getBoundingClientRect();
    for(let i=0;i<film.fps*film.duration;i++){
      film.frame(i);
      const t=i/film.fps;
      if(i>=390&&i<750){
        const row=document.querySelector('.result');
        const opacity=+getComputedStyle(row).opacity*+getComputedStyle(row.parentElement).opacity;
        if((i<=685&&opacity!==0)||(i>=705&&i<=738&&opacity!==1))problems.add('result timing '+i);
        if(getComputedStyle(document.querySelector('.mast')).opacity!=='1')problems.add('missing video brand');
      }
      let brightest=Number(getComputedStyle(document.querySelector('.mast')).opacity),active=0;
      for(const scene of document.querySelectorAll('section')){
        const alpha=Number(getComputedStyle(scene).opacity);
        brightest=Math.max(brightest,alpha);
        if(alpha<.01)continue;
        stages.add(scene.id);
        active++;
        const dissolve=scene.id==='outro'&&i>=2184&&i<2190;
        if(!dissolve&&scene.id!==chapters[sceneAt(t)])problems.add('wrong chapter at '+i);
        const pic=scene.querySelector('.picture'), panel=pic&&rect(pic);
        for(const n of scene.querySelectorAll('h1,h1 span,p,.picture,.signature,.install,.domain,.setting,.counter,.launcher,.preference,.tiers,.result')){
          const b=rect(n);
          if(b.x<0||b.y<0||b.right>1920.2||b.bottom>1080.2)problems.add(scene.id+' outside frame '+n.className);
          if(n!==pic&&panel&&b.left<panel.right&&b.right>panel.left&&b.top<panel.bottom&&b.bottom>panel.top)problems.add(scene.id+' overlapping '+n.innerText);
          if(n.matches('h1 span,p')&&n.scrollWidth>n.clientWidth+1)problems.add(scene.id+' clipped copy');
        }
      }
      if(active>1&&(i<2184||i>=2190))problems.add('overlapping chapters');
      if(i>=750&&i<1050){
        const feed=document.querySelector('.feed'),tape=feed.firstElementChild;
        const css=getComputedStyle(feed);
        transport.push(gsap.getProperty(tape,'y'));
        if(i>=875&&i<=985&&transport.at(-1)!==-240)problems.add('scroll during hold');
        if(i>=770&&i<=1017&&getComputedStyle(feed.parentElement).opacity!=='1')problems.add('dimmed scrollport');
        if(css.maskImage!=='none'||css.overflow!=='hidden'||Number.parseFloat(css.top)!==SHOTS.list.y||getComputedStyle(tape).opacity!=='1')problems.add('masked chat');
      }
      if(i>=437&&i<503)typed.add(gsap.getProperty('.typing img','y'));
      if(i>=1050&&i<1950){
        const layers=[...document.querySelectorAll('.window>.layer')].filter(n=>+getComputedStyle(n).opacity>.01);
        const steps=[...document.querySelectorAll('#watch .step')].filter(n=>+getComputedStyle(n).opacity>.01);
        if(steps.length>1||layers.length>1)problems.add('colliding tools '+i);
        const win=document.querySelector('.window'),mouse=win.querySelector('.cursor');
        if(+getComputedStyle(mouse).opacity>.25){
          const m=rect(mouse),v=rect(win),bottom=v.bottom-3*gsap.getProperty(win,'y')*1.25;
          if(m.bottom>bottom+.1||m.left<v.left||m.right>v.right)problems.add('clipped pointer '+i);
        }
        const horizon=rect(document.querySelector('.pines')),video=rect(document.querySelector('.recording'));
        if(horizon.right<video.right-.1||horizon.left>video.left+.1)problems.add('recording bounds '+i);
      }
      if(brightest<.45)problems.add('blank transition');
      const status=getComputedStyle(document.querySelector('.frozen')).visibility==='visible';
      if(status)pressed.push(i);
    }
    if(typed.size!==12)problems.add('typing sequence '+typed.size);
    if(transport.some((y,i)=>i>0&&y>transport[i-1]))problems.add('chat reversal');
    const checks=[[0,'#intro'],[1.1,'#stats .picture'],[2.7,'.bans'],[4.2,'.timeouts'],[5.7,'.counter'],
      [7.6,'.typing'],[9,'.opened'],[10,'.choice'],[10.5,'.picked'],[11.9,'.emote'],[15.5,'.frozen'],
      [18.2,'.normal'],[18.7,'.rates'],[19.5,'.faster'],[20.3,'.fast'],[21.1,'.back'],[21.9,'.fast'],
      [23.9,'.reveal .layer'],[24.4,'.audience'],[27.1,'.block .layer'],[27.9,'.skipped'],[29.6,'.audience'],
      [30.4,'.tip'],[30.4,'.window .cursor'],[31.9,'.updated'],[34.5,'.enabled'],[34.5,'.styled'],[38,'.install']];
    for(const [t,sel] of checks){
      film.frame(Math.round(t*film.fps));
      const css=getComputedStyle(document.querySelector(sel));
      if(css.opacity!=='1'||css.visibility==='hidden')problems.add('missing '+sel);
    }
    return {typed:typed.size,problems:[...problems],scenes:[...stages],count:film.duration*film.fps,held:[pressed[0],pressed.at(-1)]};
  });
  assert.deepEqual(report.sweep.problems,[]);
  assert.equal(report.sweep.scenes.length,7);
  assert.deepEqual(report.sweep.held,[875,985]);
  const transport=await page.evaluate(()=>{
    const coords=[];
    for(const n of [770,810,875,985,994,1012]){
      film.frame(n);
      coords.push(gsap.getProperty('.feed img','y'));
    }
    return coords;
  });
  assert(transport[0]>transport[1]&&transport[1]>transport[2]&&transport[2]===transport[3]&&transport[4]<transport[3]&&transport[5]<transport[4]);
  report.scroll=transport;
  // The target registration, camera bounds and timestamps must survive random seeks.
  report.targetErrors={};
  for(const [t,element] of [[2.23,'bans'],[3.74,'timeouts'],[5.11,'summary'],[8.58,'trigger'],[10.04,'cell'],[10.93,'send'],
    [18.46,'rate'],[19.65,'faster'],[21.05,'back'],[23.49,'reveal'],[26.55,'block'],[30.15,'count'],[33.94,'badge']]){
    const distance=await page.evaluate(([t,element])=>{
      film.seek(t);
      const toggle=['reveal','block'].includes(element);
      const sel=toggle?'.'+element+' .setting':VIEWER[element]?'.window':'.preference,.picture';
      const panel=scenes[sceneAt(t)].querySelector(sel),cursor=panel.querySelector('.cursor');
      if(getComputedStyle(cursor).opacity!=='1'||getComputedStyle(cursor).visibility==='hidden')throw Error('Missing cursor at '+t);
      const b=VIEWER[element];
      const [x,y]=element==='badge'?[BADGE.x+16,BADGE.y]:toggle?[b.x,b.y]:
        STATS[element]?center(STATS[element],panel.offsetWidth/STATS.width,0,6):
        b?center(b,1,...{rate:[18,-4],faster:[29,6],back:[11,-4],count:[61,-4]}[element]):center(SHOTS[element]);
      const cx=gsap.getProperty(cursor,'x')+2, cy=gsap.getProperty(cursor,'y')+2;
      if(b&&!toggle&&(cx<b.x||cx>b.x+b.width||cy<b.y||cy>b.y+b.height))throw Error(element+' outside control');
      return Math.hypot(cx-x,cy-y);
    },[t,element]);
    report.targetErrors[element]=distance;
    assert(distance<1,element+' '+distance);
  }
  report.sourceTimes=await page.evaluate(()=>[18,19,20,21,21.15,21.25].map(t=>{
    film.seek(t);return -gsap.getProperty('.pines','x')/13;
  }));
  assert.deepEqual(report.sourceTimes.map(n=>+n.toFixed(3)),[12.15,13.15,14.275,15.775,6,6.15]);
  await page.close();
  // Check preview navigation, pause, replay, timeline reversal and mode changes.
  for(const width of [390,1440]){
    const p=await open('',width,width===390?844:900);
    await p.keyboard.press('Space');await p.waitForTimeout(380);await p.keyboard.press('Space');
    const t=await p.evaluate(()=>film.time);
    assert(t>0);
    await p.waitForTimeout(135);assert.equal(await p.evaluate(()=>film.time),t);
    await p.keyboard.press('ArrowRight');assert(Math.abs((await p.evaluate(()=>film.time))-t-1)<.01);
    for(const i of [3,0,4,2,1,6,5]){
      await p.selectOption('#chapters',{index:i});
      assert.equal(await p.evaluate(()=>sceneAt(film.time)),i);
    }
    await p.evaluate(()=>film.seek(30.5));
    await p.screenshot({path:'qa/player-'+width+'.png'});
    await p.evaluate(()=>film.seek(40));await p.click('#play');await p.waitForTimeout(200);
    assert((await p.evaluate(()=>film.time))<1);
    await p.click('#play');
    await p.emulateMedia({reducedMotion:'reduce'});await p.waitForTimeout(150);
    await p.evaluate(()=>film.seek(15.5));
    const reduced=await p.evaluate(()=>({
      pause:getComputedStyle(document.querySelector('.frozen')).opacity,
      cursor:getComputedStyle(document.querySelector('#emotes .cursor')).opacity,
      zoom:gsap.getProperty('#hold .picture','scale'),
      copies:document.querySelectorAll('.cursor').length,
      scroll:document.documentElement.scrollWidth-innerWidth
    }));
    assert.deepEqual(reduced,{pause:'1',cursor:'0',zoom:1,copies:6,scroll:0});
    await p.close();
  }
  assert.deepEqual(errors,[]);
  report.preview='keyboard, scrub, chapter jumps, replay and reduced motion passed at 390 / 1440';
  if(process.argv.includes('--movie')){
    const name='out/KickMod-v1.3.0-ru.mp4';
    const run=(cmd,args)=>execFileSync(cmd,args,{windowsHide:true,maxBuffer:16000000});
    const probe=JSON.parse(run('ffprobe',['-v','error','-select_streams','v','-show_entries','stream=codec_name,width,height,r_frame_rate,nb_frames,duration,pix_fmt,color_space,profile,time_base:frame=pts','-of','json',name]));
    assert.equal(probe.streams.length,1);
    report.video=probe.streams[0];
    const v=report.video;
    assert.deepEqual([v.width,v.height,v.r_frame_rate,v.nb_frames,+v.duration,v.codec_name,v.pix_fmt],[1920,1080,'60/1','2400',40,'h264','yuv420p']);
    const [num,den]=v.time_base.split('/').map(Number);
    assert.equal(probe.frames.length,2400);
    assert(probe.frames.every((f,i)=>f.pts*num*60===i*den),'Missing or displaced frame');
    report.timedFrames=probe.frames.length;
    const tracks=JSON.parse(run('ffprobe',['-v','error','-select_streams','a','-show_entries','stream=codec_name,profile,sample_rate,channels,start_time,duration,bit_rate','-of','json',name])).streams;
    assert.equal(tracks.length,1);
    const [audio]=tracks;
    assert.deepEqual([audio.codec_name,audio.channels,+audio.sample_rate,+audio.start_time,+audio.duration],['aac',2,48000,0,+v.duration]);
    const audioHash=f=>run('ffmpeg',['-v','error','-i',f,'-map','0:a:0','-c:a','copy','-f','hash','-']).toString().trim();
    const hash=audioHash(name);
    assert.equal(hash,audioHash('media/beat.m4a'));
    report.audio={...audio,hash};
    run('ffmpeg',['-v','error','-xerror','-i',name,'-f','null','-']);
    const cuts=[12,39,51,62,132,232,385,402,594,657,752,875,986,1054,1114,1185,1268,1269,1425,1617,1798,1956,2188,2217];
    const select=cuts.map(n=>'eq(n,'+n+')').join('+');
    run('ffmpeg',['-v','error','-y','-i',name,'-vf',"select='"+select+"',scale=448:252,tile=4x6:padding=3:color=#36433f",'-frames:v','1','qa/cuts.png']);
    report.transitionFrames=cuts;
    const sequence=[662,672,681,686,689,694,705,730,742,746,749,751];
    const sent=sequence.map(n=>'eq(n,'+n+')').join('+');
    run('ffmpeg',['-v','error','-y','-i',name,'-filter_complex',"[0:v]select='"+sent+"',split[left][right];[left]crop=854:84:58:710[a];[right]crop=734:84:1046:752[b];[a][b]hstack,tile=1x12:padding=3:color=#36433f",'-frames:v','1','qa/7tv.png']);
    report.messageFrames=sequence;
    const details=[1170,1266,1464,1662,1818,1920].map(n=>'eq(n,'+n+')').join('+');
    run('ffmpeg',['-v','error','-y','-i',name,'-vf',"select='"+details+"',crop=940:916:920:82,scale=512:-2,tile=3x2:padding=4:color=#36433f",'-frames:v','1','qa/details.png']);
    const samples=[];
    const pixels=buf=>sharp(buf).resize(960).removeAlpha().raw().toBuffer();
    let worst=0;
    for(const [i,t] of times.entries()){
      const decoded=run('ffmpeg',['-v','error','-ss',String(t),'-i',name,'-frames:v','1','-f','image2pipe','-c:v','png','-']);
      const a=await pixels(decoded), b=await pixels(await readFile('qa/t-'+t+'.png'));
      let diff=0;
      for(let j=0;j<a.length;j++)diff+=Math.abs(a[j]-b[j]);
      worst=Math.max(worst,diff/a.length);
      samples.push({input:await sharp(decoded).resize(480).png().toBuffer(),top:Math.floor(i/3)*274,left:i%3*484});
    }
    report.maxMeanPixelError=worst;
    await sharp({create:{width:1448,height:Math.ceil(times.length/3)*274-4,channels:3,background:'#333'}}).composite(samples).png().toFile('qa/decoded.png');
    assert(worst<3.2,'Source frame mismatch '+worst);
  }
  await writeFile('qa/report.json',JSON.stringify(report,null,2));
  console.log(report);
}finally{await browser.close()}
