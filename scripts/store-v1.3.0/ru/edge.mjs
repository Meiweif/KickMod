// Measure identical rows in the encoded MP4, first in the body and then
// immediately below the header. Each 32 CSS px step is 48 output pixels.
import {execFileSync} from 'node:child_process';
import {writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import sharp from 'sharp';
import assert from 'node:assert/strict';
process.chdir(fileURLToPath(new URL('.',import.meta.url)));
const strips=[],report=[],cache=new Map();
const width=720,height=48;
const frame=n=>{
  if(!cache.has(n))cache.set(n,execFileSync('ffmpeg',['-v','error','-ss',String(n/60),'-i','out/KickMod-v1.3.0-ru.mp4',
    '-frames:v','1','-f','image2pipe','-c:v','png','-'],{windowsHide:true,maxBuffer:16000000}));
  return cache.get(n);
};
const extract=(n,dy,h=height)=>sharp(frame(n)).extract({left:1056,top:155+dy,width,height:h});
for(const [before,after,dy] of [[769,825,163],[769,885,288],[970,1004,265],[970,1020,288]]){
  const pair=[await extract(before,dy).png().toBuffer(),await extract(after,0).png().toBuffer()];
  strips.push(...pair);
  const [a,b]=await Promise.all(pair.map(buf=>sharp(buf).greyscale().raw().toBuffer()));
  const bands=[];
  for(let start=0;start<height;start+=16){
    let x=0,y=0,delta=0;
    for(let i=start*width;i<(start+16)*width;i++){
      x+=Math.max(0,a[i]-15);
      y+=Math.max(0,b[i]-15);
      delta+=Math.abs(a[i]-b[i]);
    }
    // A band entirely within an empty gutter has no useful text signal.
    bands.push({start,ratio:x>width*16?y/x:null,meanAbsoluteError:delta/(16*width)});
  }
  report.push({before,after,dy,bands});
}
const [a,b]=await Promise.all([880,980].map(n=>extract(n,0,668).greyscale().raw().toBuffer()));
const holdError=a.reduce((sum,v,i)=>sum+Math.abs(v-b[i]),0)/a.length;
await sharp({create:{width,height:52*strips.length-4,channels:3,background:'#36433f'}})
  .composite(strips.map((input,i)=>({input,left:0,top:52*i}))).png().toFile('qa/brightness.png');
await writeFile('qa/brightness.json',JSON.stringify({holdError,report},null,2));
console.log(JSON.stringify({holdError,report}));
assert(holdError<1,'Transcript moved during ALT');
for(const {bands} of report){
  assert(bands.some(b=>b.ratio!==null));
  for(const b of bands)
    assert((b.ratio===null||Math.abs(1-b.ratio)<.08) && b.meanAbsoluteError<4,'Top edge dimming or registration error');
}
