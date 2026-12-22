import {chromium} from 'playwright';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {mkdir,rename,writeFile} from 'node:fs/promises';
import {once} from 'node:events';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
import sharp from 'sharp';

process.chdir(fileURLToPath(new URL('.',import.meta.url)));
const url=pathToFileURL('index.html').href;
import {names,size,times} from './specs.mjs';
import {prepareMusic,prepareRow} from './prepare.mjs';
if(process.argv.includes('--samples')||process.argv.includes('--video'))await prepareRow();
const jobs=Number(process.env.JOBS||5);
assert(Number.isInteger(jobs)&&jobs>=1&&jobs<=10);
await mkdir('out',{recursive:true});
await mkdir('qa',{recursive:true});
const browser=await chromium.launch({headless:true,args:[
  '--disable-background-timer-throttling','--disable-renderer-backgrounding',
  '--force-color-profile=srgb','--run-all-compositor-stages-before-draw','--disable-gpu'
]});
const errors=[];
async function open(index){
  const viewport=size(index);
  const page=await browser.newPage({viewport,deviceScaleFactor:index?2:1,reducedMotion:'no-preference'});
  page.on('pageerror',err=>errors.push(err.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  await page.goto(url+(index?'?banner='+index:'?film'));
  await page.evaluate(()=>window.ready);
  assert.deepEqual(errors,[]);
  return page;
}
async function banners(){
  const contact=[];
  for(const [i,name] of names.entries()){
    const p=await open(i+1);
    const shot=await sharp(await p.screenshot()).resize(size(i+1).width).png().toBuffer();
    await sharp(shot).removeAlpha().png({compressionLevel:9}).toFile('out/'+name+'.png');
    if(i>4){console.log(name);await p.close();continue}
    contact.push({input:await sharp(shot).resize(640).png().toBuffer(),left:i===4?332:i%2*652+6,top:Math.floor(i/2)*412+6});
    console.log(name,await p.locator('section:visible').evaluate(section=>{
      const r=sel=>{let b=section.querySelector(sel).getBoundingClientRect();return [b.x,b.y,b.right,b.bottom].map(Math.round)};
      return [r('.copy'),r('.picture')];
    }));
    await p.close();
  }
  await sharp({create:{width:1304,height:1236,channels:3,background:'#20262c'}})
    .composite(contact).png().toFile('out/overview.png');
}
async function camera(){
  const p=await open();
  const cdp=await p.context().newCDPSession(p);
  const info=await p.evaluate(()=>({fps:film.fps,duration:film.duration}));
  const grab=async frame=>{
    await p.evaluate(n=>film.frame(n),frame);
    const {data}=await cdp.send('Page.captureScreenshot',{format:'png',optimizeForSpeed:true});
    assert.deepEqual(errors,[]);
    return Buffer.from(data,'base64');
  };
  return {...info,grab};
}
async function samples(){
  const {fps,grab}=await camera();
  const contact=[];
  for (const [i,t] of times.entries()){
    const frame=await grab(Math.round(t*fps));
    await writeFile('qa/t-'+t+'.png',frame);
    contact.push({left:(i%3)*484,top:Math.floor(i/3)*274,input:await sharp(frame).resize(480).png().toBuffer()});
  }
  await sharp({create:{width:1448,height:Math.ceil(times.length/3)*274-4,channels:3,background:'#333'}}).composite(contact).png().toFile('qa/frames.png');
}
async function video(){
  const cameras=await Promise.all(Array.from({length:jobs},camera));
  const {duration,fps}=cameras[0], frames=duration*fps;
  const music=await prepareMusic(duration);
  const temp='out/kickmod.part.mp4';
  const ff=spawn('ffmpeg',['-y','-loglevel','error','-f','image2pipe','-framerate',String(fps),
    '-c:v','png','-i','pipe:0','-i',music,'-map','0:v:0','-map','1:a:0','-c:a','copy',
    '-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p',
    '-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-c:v','libx264','-preset','fast',
    '-crf','14','-threads','8','-profile:v','high','-g','120','-movflags','+faststart',
    '-metadata','title=KICKMOD • Все для чата и модерации на Kick',temp],{windowsHide:true,stdio:['pipe','ignore','inherit']});
  const done=once(ff,'close');
  let error;
  ff.stdin.on('error',e=>error=e);
  try{
    // Bounded producer pool. Every page advances monotonically in 1/60 s units.
    const queue=cameras.map((camera,i)=>camera.grab(i));
    for(let i=0;i<frames;i++){
      const n=i%jobs,buffer=await queue[n];
      if(i+jobs<frames)queue[n]=cameras[n].grab(i+jobs);
      if(error)throw error;
      if(!ff.stdin.write(buffer))await once(ff.stdin,'drain');
      if((i+1)%360===0)console.log(i+1,'/',frames);
    }
  }finally{ff.stdin.end()}
  assert.equal((await done)[0],0);
  await rename(temp,'out/KickMod-v1.3.0-ru.mp4');
}
try{
  if(process.argv.includes('--video'))await video();
  else{
    await banners();
    if(process.argv.includes('--samples'))await samples();
  }
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
