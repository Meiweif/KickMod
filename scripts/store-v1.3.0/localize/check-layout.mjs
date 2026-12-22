import {read,out,langs,hash} from './project.mjs';
import {writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import {names} from '../ru/specs.mjs';
import {chat} from './lines.mjs';

const id=process.argv[2];assert(langs[id]);
const work='work/'+id, report={id,stills:[]};
const qa=work+'/qa/';
for(let n=0;n<=5;n++){
 const {brand,summary}=JSON.parse(read(qa+'layout-'+n+'.json'));
 assert.deepEqual(brand,[n<2,n<2]);
 for(const item of summary){
  assert.deepEqual(item.issues,[]);
  for(const [x,y,r,b] of [item.pic,item.copy])assert(x>=0&&y>=0&&r<=(n?1280:1920)&&b<=(n?800:1080),JSON.stringify(item));
 }
 if(!n)continue;
 const f=out+'/'+id+'/banners/banner-0'+n+'.png';
 const {width,height,channels,depth,format}=await sharp(f).metadata();
 assert.deepEqual([width,height,channels,depth,format],[1280,800,3,'uchar','png']);
 assert.equal(hash(f),hash(work+'/out/'+names[n-1]+'.png'));
 if(id==='ru'&&n!==2)assert.equal(hash(f),hash('../ru/out/'+names[n-1]+'.png'));
 report.stills.push({n,brand:brand[0],...summary[0]});
}
const media=(id==='ru'?'../ru':work)+'/media/';
const row=await sharp(media+'emoteRowFilm.png').ensureAlpha().raw().toBuffer();
const chatRow=await sharp(media+'emoteRow.png').removeAlpha().raw().toBuffer();
let clear=0,maxDelta=0,ink=0;
for(let i=0;i<1200*75;i++){
 const a=row[4*i+3]/255;
 if(a===0)clear++;
 if(a===1)ink++;
 if(i%1200<14||i%1200>=1186)assert.equal(a,0);
 for(let c=0;c<3;c++){
  const restored=Math.round(row[i*4+c]*a+[9,11,15][c]*(1-a));
  maxDelta=Math.max(maxDelta,Math.abs(chatRow[i*3+c]-restored));
 }
}
assert(clear>2400&&ink>6400&&maxDelta<=1,JSON.stringify({clear,ink,maxDelta}));
report.message={clear,ink,maxDelta};
const browser=await chromium.launch({args:['--disable-gpu','--force-color-profile=srgb']});
try{
 const page=await browser.newPage({viewport:{width:1920,height:1080}});
 const errors=[];
 page.on('pageerror',err=>errors.push(err.message));
 page.on('requestfailed',r=>errors.push(r.url()));
 await page.goto(pathToFileURL(work+'/index.html').href+'?film');
 await page.evaluate(()=>window.ready);
 const sweep=await page.evaluate(()=>{
   const sels=['section','.mast','.layer','.result','.step','.setting .cursor','.picture .cursor','.preference .cursor','.copy h1 span','.copy p','.install','.tiers li','.signature','#outro .domain','.counter'];
   const nodes=[...document.querySelectorAll(sels.join(','))];
   const opacity=nodes.map(n=>getComputedStyle(n));
   const visible=new Set(),problems=new Set(),sequence=[],typed=new Set();
   const rect=n=>n.getBoundingClientRect();
   const css=n=>getComputedStyle(n);
   const sequenceNodes=[...document.querySelectorAll('section')];
   const feed=document.querySelector('.feed'),tape=feed.querySelector('img');
   let prior='';
   for(let i=0;i<film.duration*film.fps;i++){
     film.frame(i);
     const o=opacity.map(s=>Math.round(Number(s.opacity)*1000)).join(',');
     const track=o+'|'+gsap.getProperty(tape,'y')+'|'+gsap.getProperty('.pines','x')+'|'+gsap.getProperty('#silk','x');
     if(prior!==track)sequence.push([i,track]);
     prior=track;
     if(i>=437&&i<503)typed.add(gsap.getProperty('.typing img','y'));
     if(i>=875&&i<=985&&gsap.getProperty(tape,'y')!==-240)problems.add('ALT hold');
     for(const s of sequenceNodes){
       if(+css(s).opacity<.01)continue;
       visible.add(s.id);
       const pic=s.querySelector('.picture'), panel=pic&&rect(pic);
       for(const el of s.querySelectorAll('h1,h1 span,p,.picture,.signature,.install,.domain,.setting,.counter,.launcher,.preference,.tiers,.result')){
         const b=rect(el);
         if(!b.width)continue;
         if(b.x<0||b.y<0||b.right>1920.2||b.bottom>1080.2)problems.add(s.id+' outside '+el.className);
         if(el!==pic&&panel&&b.left<panel.right&&b.right>panel.left&&b.top<panel.bottom&&b.bottom>panel.top)problems.add(s.id+' overlap '+el.className);
         if(el.matches('h1 span,p')&&el.scrollWidth>el.clientWidth+2)problems.add(s.id+' clipped '+el.innerText);
       }
     }
   }
   const text=sequenceNodes.map(n=>n.textContent).join(' ');
   return {sequence,visible:[...visible],problems:[...problems],duration:film.duration,starts:film.starts,fps:film.fps,
    typed:typed.size,phrase:SHOTS.phrase,submitted:SHOTS.submits.emote,images:[...document.images].every(img=>img.complete&&img.naturalWidth>0),masked:css(feed).maskImage!=='none'||css(feed).overflow!=='hidden',
    leftover:/[А-Яа-яЁё]/.test(text),headings:sequenceNodes.map(n=>n.querySelector('h1').textContent)};
 });
 const {sequence,...rest}=sweep;
 report.timeline=createHash('sha256').update(JSON.stringify(sequence)).digest('hex');
 report.checks=rest;
 assert.deepEqual(rest.problems,[]);
 assert.deepEqual(rest.visible,['intro','stats','emotes','hold','watch','roles','outro']);
 assert.deepEqual(rest.starts,[0,.8,6.5,12.5,17.5,32.5,36.5]);
 assert(rest.duration===40&&rest.fps===60&&rest.images&&!rest.masked);
 assert.equal(rest.leftover,id==='ru');
 assert.equal(rest.phrase,(id==='ru'?'Вот это да!':chat[id][23])+' ');
 assert.equal(rest.submitted,rest.phrase+'peepoHappy');
 assert.equal(rest.typed,rest.phrase.length);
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

 assert.deepEqual(errors,[]);
 console.log(id,report.timeline,report.message,rest.typed,rest.headings);
 writeFileSync('qa/'+id+'-layout.json',JSON.stringify(report,null,2));
}finally{await browser.close()}
