'use strict';
const $=s=>document.querySelector(s);
const scenes=[...art.querySelectorAll('section')];
const starts=Array.from($('#chapters').options,o=>Number(o.value));
const duration=40, fps=60;
const [,stats,emotes,hold,watch,roles,outro]=starts;
if(scenes.length&&scenes.map(s=>s.id).join()!=='intro,stats,emotes,hold,watch,roles,outro'&&!banner)
  throw Error('Chapter order must match the edit');
const preview=document.documentElement.dataset.mode==='preview';
const sceneAt=t=>starts.findLastIndex(start=>t>=start);
if($('#ver').textContent!=='v'+SHOTS.version)throw Error('Refresh the version and captures together');
const cursor=$('#pointer').content.firstElementChild;

// Each scene uses the extension's measured coordinates, in CSS pixels.
const {list,travel,trigger,cell,editor,pill,movement,send}=SHOTS;
const center=(b,k=1,dx=0,dy=0)=>[(b.x+b.width/2)*k+dx,(b.y+b.height/2)*k+dy];
if(!banner){
  const windowRect={top:list.y+'px',height:list.height+'px'};
  Object.assign($('.feed').style,windowRect);
  // Only the real pause notice is needed. The tape never changes opacity.
  $('.frozen').style.clipPath='inset('+pill.y+'px '+(480-pill.x-pill.width)+'px '+(642-pill.y-pill.height)+'px '+pill.x+'px)';
  { // The only new chat row in this cut is the sent 7TV message.
    const name='emote';
    const next=$('.'+name),strip=document.createElement('div');
    const prev=next.previousElementSibling;
    strip.className='track';
    strip.setAttribute('aria-hidden','true');
    Object.assign(strip.style,windowRect);
    for(const src of [prev,next]){
      const img=src.cloneNode();
      img.className='';
      img.style.top=-list.y+'px';
      strip.append(img);
    }
    next.parentElement.append(strip);
    next.strip=strip;
  }
  for(const panel of art.querySelectorAll('#emotes .picture,#stats .picture,.preference,#watch .window,.reveal .setting,.block .setting'))
    panel.append(cursor.cloneNode(true));
}

function storyboard(reduce){
  const film=gsap.timeline({paused:true,defaults:{ease:'power3.out'}});
  const show=(target,t,d=0)=>film.to(target,{autoAlpha:1,duration:reduce?0:d,ease:'sine.out'},t);
  const hide=(target,t,d=.16)=>film.to(target,{autoAlpha:0,duration:d,ease:'sine.inOut'},t);
  const point=(scene,[x,y],at,d=.56)=>{
    if(reduce)return;
    const target='#'+scene+' .cursor';
    if(!d)film.set(target,{x:x-2,y:y-2},at).to(target,{autoAlpha:1,duration:.14},at);
    else film.to(target,{x:x-2,y:y-2,duration:d,ease:'power2.inOut'},at);
  };
  const click=(scene,t)=>{
    if(reduce)return;
    const target='#'+scene+' .cursor';
    film.to(target,{scale:.86,duration:.10,ease:'power1.out'},t)
        .to(target,{scale:1,duration:.15},t+.10);
  };
  gsap.set('.layer',{autoAlpha:0});
  for(const [i,scene] of scenes.entries()){
    scene.hidden=false;
    const start=starts[i],end=starts[i+1];
    film.addLabel(scene.id,start);
    gsap.set(scene,{autoAlpha:i===0?1:0});
    if(!i){hide(scene,stats-.24,.24);continue}
    show(scene,end?start:start-.1);
    if(!end)continue;
    const copy=scene.querySelector('.copy'), panel=scene.querySelector('.picture');
    film.from(panel,{opacity:0,y:reduce?'+=0':'+=10',duration:.28},start);
    hide(panel,end-.20,.20);
    const lines=copy.querySelectorAll('h1 span,:scope > p,.launcher,.preference,.tiers>span');
    film.fromTo(lines,{opacity:0,y:reduce?0:12},{opacity:1,y:0,duration:.38,stagger:reduce?0:.055},start);
    hide(copy,end-.2,.2);
    hide(scene,end,0);
  }
  film.to('.mast',{opacity:1,duration:.24},stats-.24)
      .to('.mast',{opacity:0,duration:.20,ease:'sine.inOut'},outro-.20);
  if(!reduce){
    film.fromTo('#intro .signature img',{scale:.93,y:8,opacity:.92},{scale:1,y:0,opacity:1,duration:.60},0)
      .fromTo('#intro h1',{y:14,opacity:.90},{y:0,opacity:1,duration:.56},.07)
      .to('#silk',{x:60,scale:1.035,duration,ease:'sine.inOut'},0);
  }
  if(!reduce){
    film.fromTo('#stats .picture',{scale:.974},{scale:1,duration:.72,ease:'power2.inOut'},stats);
  }
  // Old rows and the new strip translate together inside the hard clip.
  // Empty editor, fixed header and native follower notice stay stationary.
  function arrive(name,at,d=.28){
    const to=$('.'+name),strip=to.strip,delta=movement[name];
    show(to,at);
    if(reduce)return;
    const [existing,incoming]=strip.children, move={duration:d,ease:'power2.out'};
    const edge=list.y+list.height-delta;
    film.set(strip,{visibility:'visible'},at)
        .to(existing,{...move,y:-delta},at)
        .set(incoming,{clipPath:'inset('+edge+'px 0 0)'},at)
        .fromTo(incoming,{y:delta},{...move,y:0},at)
        .set(strip,{visibility:'hidden'},at+d);
  }

  const k=$('#stats .picture').offsetWidth/STATS.width;
  point('stats',[294,247],stats+0.65,0);
  point('stats',center(STATS.bans,k,0,6),stats+0.82,.52);
  click('stats',stats+1.43);
  show('.bans',stats+1.53);
  point('stats',center(STATS.timeouts,k,0,6),stats+2.45,.42);
  click('stats',stats+2.94);
  show('.timeouts',stats+3.04);
  point('stats',center(STATS.summary,k,0,6),stats+3.83,.42);
  click('stats',stats+4.31);
  hide('.bans',stats+4.41,0);
  hide('.timeouts',stats+4.41,0);
  hide('#stats .cursor',stats+4.58,.16);
  if(!reduce)film.from('.counter',{opacity:0,y:10,duration:.36},stats+0.52);

  point('emotes',[240,453],emotes+0.18,0);
  point('emotes',[editor.x+54,editor.y+20],emotes+0.26,.36);
  click('emotes',emotes+0.62);
  point('emotes',[274,574],emotes+0.8,.47);
  show('.typing',emotes+0.78);
  const typed=[0,.09,.16,.235,.355,.43,.51,.59,.70,.79,.91,.99];
  if(typed.length!==SHOTS.phrase.length)throw Error('Refresh the typing cadence');
  typed.forEach((delay,i)=>film.set('.typing img',{y:-130*i},emotes+0.78+delay));
  show('.draft',emotes+1.88);
  point('emotes',center(trigger),emotes+1.67,.37);
  click('emotes',emotes+2.08);
  show('.opened',emotes+2.18,.14);
  point('emotes',center(cell),emotes+2.41,.63);
  show('.choice',emotes+3.02);
  click('emotes',emotes+3.54);
  show('.picked',emotes+3.64,.12);
  point('emotes',center(send),emotes+3.81,.58);
  click('emotes',emotes+4.43);
  show('.empty',emotes+4.53);
  hide('#emotes .cursor',emotes+4.56);
  arrive('emote',emotes+4.65);
  if(!reduce)film.from('.result',{autoAlpha:0,y:8,duration:.32},emotes+4.93);

  // Six individual arrivals. No camera move, no opacity tween, and no
  // duplicate header during the hold. Release catches up by exactly 192px.
  const held=travel.extra-travel.resume;
  gsap.set('.feed img',{y:reduce?-held:-(held-192)});
  if(!reduce){
    for(let i=1;i<=6;i++)
      film.to('.feed img',{y:-(held-192+i*32),duration:.27,ease:'power1.out'},hold+0.32+(i-1)*.29);
    film.to('.feed img',{y:-travel.extra,duration:.55,ease:'power2.out'},hold+3.92);
  }else film.set('.feed img',{y:-travel.extra},hold+3.92);
  show('.frozen',hold+2.08);
  film.set('#hold strong',{color:'#53fc18'},hold+2.08);
  hide('.frozen',hold+3.92,0);
  film.set('#hold strong',{color:'#f5f7f6'},hold+3.92);

  // One fixed heading and one player crop. The camera reveals the count
  // under the player only on a live channel, never on a recording.
  const part=(name,at,end)=>{
    const step='.step.'+name;
    film.fromTo(step,{autoAlpha:0,y:reduce?0:10},{autoAlpha:1,y:0,duration:.32},watch+at);
    if(end)hide(step,watch+end-.2,.2);
  };
  part('speed',0,4.95);
  part('reveal',4.95,8.05);
  part('block',8.05,11.38);
  part('activity',11.38);
  const clip=(inset,at)=>film.to('.window',{
    y:inset/2,clipPath:'inset(0px 0px '+inset+'px round 14px)',
    duration:reduce?0:.5,ease:'power2.inOut'
  },watch+at);
  clip(0,4.85);clip(60,8);clip(0,11.36);
  // Source time of the sample landscape. Speed changes to 1.5x and the
  // recorded 16s -> 6s seek is a cut in the footage, not the controls.
  const {speed,from,to}=VIEWER.recording;
  const change=2.25,jump=3.65,base=from-change-(jump-change)*speed;
  if(!reduce)for(const [target,atTime] of [
    ['.sun',t=>({x:-24-t*2,y:-30-t*5.2})],
    ['.ranges',t=>({x:-6*t})],
    ['.pines',t=>({x:-13*t})]
  ]){
    const travel=(time,d,at)=>film.to(target,{...atTime(time),duration:d,ease:'none'},watch+at);
    gsap.set(target,atTime(base));
    travel(base+change,change,0);
    travel(from,jump-change,change);
    film.set(target,atTime(to),watch+jump);
    travel(to+(4.95-jump)*speed,4.95-jump,jump);
    travel(to+(4.95-jump)*speed+10.05,10.05,4.95);
  }else{
    gsap.set('.sun',{x:-48,y:-94});
    gsap.set('.ranges',{x:-72});gsap.set('.pines',{x:-156});
  }
  const pointer='watch .window';
  function swap(before,after,at){
    hide('.window .'+before,watch+at,0);show('.window .'+after,watch+at);
  }
  show('.normal',watch);
  point(pointer,[210,252],watch+.28,0);
  point(pointer,center(VIEWER.rate,1,18,-4),watch+.41,.48);
  click(pointer,watch+.96);
  swap('normal','rates',1.06);
  point(pointer,center(VIEWER.faster,1,29,6),watch+1.27,.46);
  swap('rates','faster',1.68);
  click(pointer,watch+change-.10);
  swap('faster','fast',change);
  point(pointer,center(VIEWER.back,1,11,-4),watch+2.55,.65);
  swap('fast','back',3.09);
  click(pointer,watch+jump-.1);
  point(pointer,[126,278],watch+3.89,.34);
  swap('back','fast',4.01);
  hide('.window .cursor',watch+4.19);
  hide('.fast',watch+4.66,.19);
  function enable(key,start){
    const target='watch .'+key,box=VIEWER[key];
    point(target,[box.x-104,box.y+13],watch+start,0);
    point(target,[box.x,box.y],watch+start+.10,.49);
    click(target,watch+start+.68);
    show('.'+key+' .layer',watch+start+.78,.12);
    hide('.'+key+' .cursor',watch+start+.91);
  }
  enable('reveal',5.31);
  show('.audience',watch+6.26);
  hide('.audience',watch+7.86,.14);
  enable('block',8.37);
  // Only the recording with a verified ad break gets this native note.
  film.fromTo('.skipped',{autoAlpha:0,y:reduce?0:-4},{autoAlpha:1,y:0,duration:.18},watch+9.35);
  hide('.skipped',watch+11.15,.18);
  show('.audience',watch+11.72,.14);
  point(pointer,[352,314],watch+11.87,0);
  const [countX,countY]=center(VIEWER.count);
  point(pointer,[countX+61,countY-4],watch+12,.51);
  swap('audience','tip',12.455);
  swap('tip','updated',13.79);
  hide('.window .cursor',watch+14.76,.14);

  point('roles',[384,46],roles+0.6,0);
  point('roles',[BADGE.x+16,BADGE.y],roles+0.78,.53);
  click('roles',roles+1.44);
  show('.enabled',roles+1.54,.12);
  show('.styled',roles+1.68);
  hide('#roles .cursor',roles+1.76);
  if(!reduce)film.from('.tiers li',{y:9,opacity:0,duration:.34,stagger:.07},roles+1.72);

  film.from('#outro .signature',{opacity:0,y:reduce?0:10,duration:.50},outro-.10)
      .from('.install',{y:reduce?0:12,autoAlpha:0,duration:.42},outro+.28)
      .from('#outro .domain',{y:reduce?0:8,autoAlpha:0,duration:.38},outro+.42)
      .set('#outro',{opacity:1},duration);
  return film;
}

const player=$('#play'),seek=$('#seek'),chapter=$('#chapters'),time=$('#time');
const music=preview?$('#music'):null;
let timeline;
function playMusic(){
  if(!music)return;
  music.currentTime=timeline.time();
  music.play().catch(e=>{
    if(!['AbortError','NotAllowedError'].includes(e.name))throw e;
  });
}
function sync(){
  const t=timeline.time(), paused=timeline.paused()||t>=duration;
  if(paused&&music&&!music.paused)music.pause();
  const action=paused?(t>=duration?'Повторить':'Смотреть'):'Пауза';
  if(player.textContent!==action){
    player.textContent=action;
    player.setAttribute('aria-label',action);
  }
  const clock='0:'+String(Math.floor(t)).padStart(2,'0')+' / 0:40';
  if(clock!==time.textContent){
    time.textContent=clock;
    seek.setAttribute('aria-valuetext',clock.replace(' / ',' из '));
  }
  if(chapter.selectedIndex!==sceneAt(t))chapter.selectedIndex=sceneAt(t);
  seek.value=t;
}
function toggle(){
  if(timeline.time()>=duration)timeline.restart();
  else timeline.paused(!timeline.paused());
  if(!timeline.paused())playMusic();
  sync();
}
function go(t){
  timeline.pause(Math.max(0,Math.min(duration,t)),true);
  sync();
}
async function initialize(){
  const decoded=Promise.all([...new Map([...document.images].map(img=>[img.src,img])).values()].map(img=>img.decode()));
  await Promise.all([
    document.fonts.ready,
    ...['780 72px Unbounded','400 24px Onest','700 20px "JetBrains Mono"'].map(f=>document.fonts.load(f,'ЯяЁёKick'))
  ]);
  if(banner)return decoded;
  const mm=gsap.matchMedia();
  let at=0,resume=false;
  mm.add({normal:'(prefers-reduced-motion: no-preference)',reduced:'(prefers-reduced-motion: reduce)'},context=>{
    timeline=storyboard(context.conditions.reduced);
    go(at);
    if(preview)timeline.eventCallback('onUpdate',sync);
    if(resume){timeline.play();playMusic()}
    return ()=>{
      at=timeline.time();
      resume=!timeline.paused()&&at<duration;
    };
  });
  window.film={duration,fps,starts,seek:go,frame:n=>{timeline.pause(n/fps,true)},play:toggle,get time(){return timeline.time()}};
  if(preview){
    music.addEventListener('timeupdate',()=>{
      if(!music.paused&&!timeline.paused()&&Math.abs(music.currentTime-timeline.time())>.18)
        music.currentTime=timeline.time();
    });
    player.disabled=seek.disabled=chapter.disabled=false;
    player.addEventListener('click',toggle);
    seek.addEventListener('input',()=>go(+seek.value));
    chapter.addEventListener('change',()=>go(+chapter.value+.55));
    document.addEventListener('keydown',e=>{
      if(e.target.closest('button,input,select')||e.ctrlKey||e.altKey||e.metaKey)return;
      if(e.code==='Space'){e.preventDefault();if(!e.repeat)toggle()}
      if(e.code==='ArrowRight'||e.code==='ArrowLeft')go(timeline.time()+(e.code==='ArrowRight'?1:-1));
    });
    document.addEventListener('visibilitychange',()=>{if(document.hidden){timeline.pause();sync()}});
  }
  await decoded;
  if(params.has('autoplay')&&!matchMedia('(prefers-reduced-motion: reduce)').matches)toggle();
}
window.ready=initialize();
