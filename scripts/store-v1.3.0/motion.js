'use strict';
const $=s=>document.querySelector(s);
const scenes=[...art.querySelectorAll('section')];
const starts=Array.from($('#chapters').options,o=>Number(o.value));
const duration=40, fps=60;
const preview=document.documentElement.dataset.mode==='preview';
const sceneAt=t=>starts.findLastIndex(start=>t>=start);
if($('#ver').textContent!=='v'+SHOTS.version)throw Error('Refresh the version and captures together');
const cursor=$('#pointer').content.firstElementChild;

// All pointer targets and pan distances use the live chat's CSS coordinates.
const {list,travel,trigger,cell,editor}=SHOTS;
const center=b=>[b.x+b.width/2,b.y+b.height/2];
if(!banner){
  Object.assign($('.feed').style,{top:list.y+'px',height:list.height+'px'});
  // The fixed chat header casts a shadow in full-window captures. Keep
  // the unobscured tall transcript in view through both key transitions.
  const {pill}=SHOTS;
  $('.frozen').style.clipPath='inset('+(pill.y-6)+'px 0 0)';
  $('.released').style.clipPath='inset('+(list.y+list.height)+'px 0 0)';
  for(const panel of art.querySelectorAll('.picture')){
    const view=document.createElement('div');
    view.className='camera';
    view.append(...panel.children);
    if(panel.closest('#moderation')){
      const notices=document.createElement('div');
      notices.className='notices';
      Object.assign(notices.style,{top:list.y+'px',height:list.height+'px'});
      notices.style.setProperty('--offset',-list.y+'px');
      // Keep Kick's own header and composer stationary as notices arrive.
      notices.append(view.firstElementChild.cloneNode(),...view.querySelectorAll('.layer'));
      view.append(notices);
    }
    panel.append(view,cursor.cloneNode(true));
  }
}

function storyboard(reduce){
  const film=gsap.timeline({paused:true,defaults:{ease:'power3.out'}});
  const fade=reduce ? .12 : .21;
  const show=(target,t,d=0)=>film.to(target,{autoAlpha:1,duration:reduce?0:d,ease:'sine.out'},t);
  const hide=(target,t,d=fade)=>film.to(target,{autoAlpha:0,duration:d,ease:'sine.inOut'},t);
  const point=(scene,xy,at,d=.65)=>{
    if(reduce)return;
    const target='#'+scene+' .cursor', [x,y]=xy;
    if(!d)film.set(target,{x,y},at).to(target,{opacity:1,duration:.14},at);
    else film.to(target,{x,y,duration:d,ease:'power2.inOut'},at);
  };
  const click=(scene,t)=>{
    if(reduce)return;
    const target='#'+scene+' .cursor';
    film.to(target,{scale:.87,duration:.09,ease:'power1.out'},t)
        .to(target,{scale:1,duration:.15},t+.09);
  };
  const camera=(scene,at,d,back,focus=1)=>{
    if(reduce)return;
    const target='#'+scene+' .picture';
    film.to(target,{scale:1.074,duration:d,ease:'power2.inOut'},at)
        .to(target,{scale:1,duration:d*.78,ease:'power2.inOut'},back);
    if(focus>1){
      const detail=target+' .camera';
      gsap.set(detail,{transformOrigin:'left bottom'});
      film.to(detail,{scale:focus,duration:d,ease:'power2.inOut'},at)
          .to(detail,{scale:1,duration:d*.78,ease:'power2.inOut'},back);
    }
  };
  for(const [i,scene] of scenes.entries()){
    scene.hidden=false;
    const start=starts[i],end=starts[i+1];
    film.addLabel(scene.id,start);
    gsap.set(scene,{autoAlpha:i===0?1:0});
    // The title owns the first 180 frames. Cut on the registered chat
    // column, clearing the outgoing words before the next headline arrives.
    if(!i){hide(scene,2.82,.18);continue}
    if(!end){show(scene,start,fade);continue}
    const copy=scene.querySelector('.copy');
    show(scene,start,i===1?fade:0);
    film.fromTo(copy,{opacity:0},{opacity:1,duration:fade},start);
    if(!reduce)film.from(scene.querySelectorAll('h1 span,p'),{y:13,duration:.46,stagger:.046},start);
    hide(copy,end-.16,.16);
    hide(scene,end===35?end-.18:end,end===35 ? .18 : 0);
  }
  gsap.set('.layer',{autoAlpha:0});
  if(!reduce){
    film.fromTo('#intro .lockup',{scale:.955},{scale:1,duration:1.55},0)
      .from('#intro .signature',{y:15,duration:.55},0)
      .from('#intro p',{y:9,opacity:.94,duration:.47},.12)
      .to('#intro .lockup',{scale:1.035,y:-9,duration:.44,ease:'power2.inOut'},2.69)
      .to('#silk',{x:80,scale:1.045,duration,ease:'sine.inOut'},0);
  }
  film.to('.mast',{opacity:1,duration:fade},2.79)
      .to('.mast',{opacity:0,duration:fade,ease:'sine.inOut'},35);
  // Advance the actual transcript to the frame at which Alt was pressed.
  // Both the indicator and the return to live were captured from the page.
  const held=travel.extra-travel.resume;
  gsap.set('.feed img',{y:reduce?-held:-64});
  if(!reduce)film.to('.feed img',{y:-held,duration:1.08,ease:'none'},3);
  point('hold',[402,197],3.23,0);
  point('hold',[287,321],3.29,.71);
  show('.frozen',4.08);
  film.set('#hold strong',{color:'#53fc18'},4.08);
  if(!reduce)film.fromTo('#hold .picture',{scale:1},{scale:1.069,duration:.48},4.08)
      .to('#hold .picture',{scale:1,duration:.42,ease:'power2.inOut'},5.88);
  hide('#hold .cursor',5.51);
  hide('.frozen',6.18,0);
  film.set('#hold strong',{color:'#f5f7f6'},6.18);
  if(!reduce)film.to('.feed img',{y:-travel.extra,duration:.46,ease:'power2.out'},6.18);
  else film.set('.feed img',{y:-travel.extra},6.18);
  show('.released',6.65);

  show('.moderator',7.85,.16);
  camera('roles',7.44,1.1,10.65);
  show('.colors',9.45,.18);

  point('emotes',[266,349],12.31,0);
  point('emotes',[editor.x+32,editor.y+20],12.4,.51);
  click('emotes',12.94);
  show('.draft',13.14);
  point('emotes',center(trigger),13.3,.74);
  click('emotes',14.12);
  show('.opened',14.21,.145);
  point('emotes',[319,428],14.49,.45);
  point('emotes',center(cell),14.94,.97);
  click('emotes',16.19);
  show('.picked',16.28,.13);
  point('emotes',[255,451],16.55,.54);
  hide('#emotes .cursor',17.07);

  // Each partial query, suggestion and emote comes from the real editor.
  camera('preview',18.19,.86,21.98,1.19);
  show('.one',19.12);
  show('.suggest',19.44);
  show('.match',20.06);
  show('.composed',20.61);

  const notice=(previous,next,t,delta=66)=>{
    if(reduce){show(next,t);return}
    const transition={duration:.29,ease:'power2.out'};
    const incoming='.notices '+next;
    // Reveal just the new bottom row during travel. The earlier capture
    // supplies the other messages until both images are in register.
    const bottom=SHOTS.height-list.y-list.height;
    const edge=list.y+list.height-delta;
    film.to('.notices '+previous,{...transition,y:-delta},t)
        .set(incoming,{y:delta,autoAlpha:1,clipPath:`inset(${edge}px 0 ${bottom}px)`},t)
        .to(incoming,{...transition,y:0},t)
        .set(incoming,{clipPath:`inset(${list.y}px 0 ${bottom}px)`},t+transition.duration);
  };
  notice('img:first-child','.spam',23.54,64);
  show('.deleted',24.37);
  notice('.deleted','.timeout',25.28);
  notice('.timeout','.banned',26.27);
  notice('.banned','.log',27.37);
  camera('moderation',23.74,1,28.10);

  show('.clip',30.14,.16);
  show('.words',31.77,.16);
  camera('highlights',29.52,1.05,33.42);

  if(!reduce)film.from('#outro .lockup',{scale:.955,y:12,duration:.84},34.95)
    .from('.install',{y:16,autoAlpha:0,duration:.41},35.53)
    .to('#outro .lockup',{scale:1.022,duration:3.34,ease:'sine.inOut'},36);
  // Explicit end marker keeps the final frame and reduced-motion cut identical in length.
  film.set('#outro',{opacity:1},duration);
  return film;
}

const player=$('#play'),seek=$('#seek'),chapter=$('#chapters'),time=$('#time');
let timeline;
function sync(){
  const t=timeline.time(), paused=timeline.paused()||t>=duration;
  const action=paused?(t>=duration?'Replay':'Play'):'Pause';
  if(player.textContent!==action){
    player.textContent=action;
    player.setAttribute('aria-label',action+' video');
  }
  const clock='0:'+String(Math.floor(t)).padStart(2,'0')+' / 0:40';
  if(clock!==time.textContent)time.textContent=clock;
  if(chapter.selectedIndex!==sceneAt(t))chapter.selectedIndex=sceneAt(t);
  seek.value=t;
}
function toggle(){
  if(timeline.time()>=duration)timeline.restart();
  else timeline.paused(!timeline.paused());
  sync();
}
function go(t){
  timeline.pause(Math.max(0,Math.min(duration,t)),true);
  sync();
}
async function initialize(){
  await Promise.all([
    ...[...document.images].map(img=>img.decode()),document.fonts.ready,
    document.fonts.load('780 72px Unbounded'),document.fonts.load('400 24px Onest'),
    document.fonts.load('700 20px "JetBrains Mono"')
  ]);
  if(banner)return;
  const mm=gsap.matchMedia();
  let at=0,resume=false;
  mm.add({normal:'(prefers-reduced-motion: no-preference)',reduced:'(prefers-reduced-motion: reduce)'},context=>{
    timeline=storyboard(context.conditions.reduced);
    go(at);
    if(preview)timeline.eventCallback('onUpdate',sync);
    if(resume)timeline.play();
    return ()=>{
      at=timeline.time();
      resume=!timeline.paused()&&at<duration;
    };
  });
  window.film={duration,fps,starts,seek:go,frame:n=>{timeline.pause(n/fps,true)},play:toggle,get time(){return timeline.time()}};
  if(preview){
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
  if(params.has('autoplay')&&!matchMedia('(prefers-reduced-motion: reduce)').matches)timeline.play();
}
window.ready=initialize();
