import {chromium} from 'playwright';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import sharp from 'sharp';
process.chdir(fileURLToPath(new URL('.',import.meta.url)));
const url=pathToFileURL('index.html').href;
const names=['01-kick-chat','02-hold-alt','03-7tv','04-mod-feed','05-highlights'];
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
    assert.deepEqual([data.width,data.height,data.channels],[1280,800,3]);
    const p=await open('?banner='+(i+1),1280,800);
    const result=await p.evaluate(()=>{
      const r=node=>node.getBoundingClientRect();
      const bounds=[...document.querySelectorAll('.brand,#ver,h1 span,p,.picture')].map(r);
      const [a,b]=[document.querySelector('.copy'),document.querySelector('.picture')].map(r);
      return {
        full:bounds.every(b=>b.left>=0&&b.top>=0&&b.right<=1280&&b.bottom<=800),
        separated:a.bottom<=b.top||a.right<=b.left||b.right<=a.left,
        faces:[...document.fonts].map(f=>[f.family,f.status]),
        loaded:[...document.images].every(img=>img.complete&&img.naturalWidth>0)
      }
    });
    assert(result.full&&result.separated&&result.loaded,name);
    assert(result.faces.length===3&&result.faces.every(([,status])=>status==='loaded'));
    await p.close();
  }
  report.banners=names;
  const page=await open('?film',1920,1080);
  report.sweep=await page.evaluate(()=>{
    const problems=new Set(),pressed=[],stages=new Set();
    const rect=n=>n.getBoundingClientRect();
    for(let i=0;i<film.fps*film.duration;i++){
      film.frame(i);
      const t=i/film.fps;
      let brightest=Number(getComputedStyle(document.querySelector('.mast')).opacity),active=0;
      for(const scene of document.querySelectorAll('section')){
        const alpha=Number(getComputedStyle(scene).opacity);
        brightest=Math.max(brightest,alpha);
        if(alpha<.01)continue;
        stages.add(scene.id);
        active++;
        if(scene.id==='hold'&&(i<180||i>=420))problems.add('Alt outside 3–7s');
        if(!scene.classList.contains('bookend')&&(i<180||i>=2100))problems.add('UI in brand card');
        if(scene.id!==['intro','hold','roles','emotes','preview','moderation','highlights','outro'][sceneAt(t)])problems.add('wrong chapter at '+i);
        const pic=scene.querySelector('.picture'), panel=pic&&rect(pic);
        for(const n of scene.querySelectorAll('h1,h1 span,p,.picture,.signature,.install')){
          const b=rect(n);
          if(b.x<0||b.y<0||b.right>1920.2||b.bottom>1080.2)problems.add(scene.id+' outside frame '+n.className);
          if(n!==pic&&panel&&b.left<panel.right&&b.right>panel.left&&b.top<panel.bottom&&b.bottom>panel.top)problems.add(scene.id+' overlapping '+n.innerText);
          if(n.matches('h1 span,p')&&n.scrollWidth>n.clientWidth+1)problems.add(scene.id+' clipped copy');
        }
      }
      if(active>1)problems.add('overlapping chapters');
      if(t>=23&&t<29){
        const layers=document.querySelectorAll('.notices img');
        for(const img of layers){
          if(!Number(getComputedStyle(img).opacity))continue;
          const inset=parseFloat(getComputedStyle(img).clipPath.slice(6));
          // A moving capture contains its own copy of Kick's fixed header.
          if(!Number.isFinite(inset)||inset<SHOTS.list.y)problems.add('uncropped notice');
          if(gsap.getProperty(img,'y')>0&&inset<430)problems.add('incoming notice covers previous messages');
        }
      }
      if(brightest<.45)problems.add('blank transition');
      const status=getComputedStyle(document.querySelector('.frozen')).visibility==='visible';
      if(status)pressed.push(i);
    }
    const checks=[[0,'#intro'],[5.2,'.frozen'],[6.7,'.released'],[9.9,'.colors'],[15.3,'.opened'],[17,'.picked'],[19.8,'.suggest'],[21.2,'.composed'],[25,'.deleted'],[26,'.timeout'],[28,'.log'],[32.6,'.words'],[37,'.install']];
    for(const [t,sel] of checks){
      film.frame(Math.round(t*film.fps));
      if(getComputedStyle(document.querySelector(sel)).opacity!=='1')problems.add('missing '+sel);
    }
    return {problems:[...problems],scenes:[...stages],count:film.duration*film.fps,held:[pressed[0],pressed.at(-1)]};
  });
  assert.deepEqual(report.sweep.problems,[]);
  assert.equal(report.sweep.scenes.length,8);
  assert.deepEqual(report.sweep.held,[245,370]);
  const transport=await page.evaluate(()=>{
    const coords=[];
    for(const n of [185,239,254,369,391,403]){
      film.frame(n);
      coords.push(gsap.getProperty('.feed img','y'));
    }
    return coords;
  });
  assert(transport[0]>transport[1]&&transport[1]>transport[2]&&transport[2]===transport[3]&&transport[4]<transport[3]&&transport[5]<transport[4]);
  report.scroll=transport;
  // The target registration, camera bounds and timestamps must survive random seeks.
  for(const [t,element] of [[14.15,'trigger'],[16.2,'cell']]){
    const distance=await page.evaluate(([t,element])=>{
      film.seek(t);
      const panel=document.querySelector('#emotes .picture'),cursor=panel.querySelector('.cursor');
      const box=SHOTS[element];
      return Math.hypot(gsap.getProperty(cursor,'x')-box.x-box.width/2,gsap.getProperty(cursor,'y')-box.y-box.height/2);
    },[t,element]);
    assert(distance<1);
  }
  await page.close();
  // Check preview navigation, pause, replay, timeline reversal and mode changes.
  for(const width of [390,1440]){
    const p=await open('',width,width===390?844:900);
    await p.keyboard.press('Space');await p.waitForTimeout(380);await p.keyboard.press('Space');
    const t=await p.evaluate(()=>film.time);
    assert(t>0);
    await p.waitForTimeout(135);assert.equal(await p.evaluate(()=>film.time),t);
    await p.keyboard.press('ArrowRight');assert(Math.abs((await p.evaluate(()=>film.time))-t-1)<.01);
    for(const i of [3,0,4,2,1,6,7,5]){
      await p.selectOption('#chapters',{index:i});
      assert.equal(await p.evaluate(()=>sceneAt(film.time)),i);
    }
    await p.evaluate(()=>film.seek(5.2));
    await p.screenshot({path:'qa/player-'+width+'.png'});
    await p.evaluate(()=>film.seek(40));await p.click('#play');await p.waitForTimeout(200);
    assert((await p.evaluate(()=>film.time))<1);
    await p.click('#play');
    await p.emulateMedia({reducedMotion:'reduce'});await p.waitForTimeout(150);
    await p.evaluate(()=>film.seek(5.2));
    const reduced=await p.evaluate(()=>({
      pause:getComputedStyle(document.querySelector('.frozen')).opacity,
      cursor:getComputedStyle(document.querySelector('#hold .cursor')).opacity,
      zoom:gsap.getProperty('.chat','scale'),
      copies:document.querySelectorAll('.cursor').length,
      scroll:document.documentElement.scrollWidth-innerWidth
    }));
    assert.deepEqual(reduced,{pause:'1',cursor:'0',zoom:1,copies:6,scroll:0});
    await p.close();
  }
  assert.deepEqual(errors,[]);
  report.preview='keyboard, scrub, chapter jumps, replay and reduced motion passed at 390 / 1440';
  if(process.argv.includes('--movie')){
    const name='out/KickMod-v1.3.0.mp4';
    const run=(cmd,args)=>execFileSync(cmd,args,{windowsHide:true,maxBuffer:16000000});
    const probe=JSON.parse(run('ffprobe',['-v','error','-show_entries','stream=codec_name,width,height,r_frame_rate,nb_frames,duration,pix_fmt','-of','json',name]));
    report.video=probe.streams[0];
    const v=report.video;
    assert.deepEqual([v.width,v.height,v.r_frame_rate,v.nb_frames,+v.duration,v.codec_name,v.pix_fmt],[1920,1080,'60/1','2400',40,'h264','yuv420p']);
    run('ffmpeg',['-v','error','-xerror','-i',name,'-f','null','-']);
    const cuts=[168,180,186,222,244,245,295,369,371,389,419,420,1414,1519,1579,1645,1731,1740,2094,2107];
    const select=cuts.map(n=>'eq(n,'+n+')').join('+');
    run('ffmpeg',['-v','error','-y','-i',name,'-vf',"select='"+select+"',scale=448:252,tile=4x5:padding=3:color=#36433f",'-frames:v','1','qa/cuts.png']);
    report.transitionFrames=cuts;
    const times=[0,2.1,3.8,5.2,6.6,9.8,13.8,15.7,19.5,21.5,25,28.2,31.1,34.3,37.5];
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
    await sharp({create:{width:1448,height:1366,channels:3,background:'#333'}}).composite(samples).png().toFile('qa/decoded.png');
    assert(worst<3.2,'Source frame mismatch '+worst);
  }
  await writeFile('qa/report.json',JSON.stringify(report,null,2));
  console.log(report);
}finally{await browser.close()}
