// Derive the two film-only assets from the unmodified chat capture and prior mix.
import {execFileSync} from 'node:child_process';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import sharp from 'sharp';

export async function prepareRow(){
  const {data,info}=await sharp('media/emoteRow.png').ensureAlpha().raw().toBuffer({resolveWithObject:true});
  const {width,height,channels}=info;
  assert.deepEqual([width,height,channels],[1200,75,4]);
  const matte=[9,11,15]; // Actual empty chat gutter, #090b0f.
  assert.deepEqual([...data.subarray(0,3)],matte,'Check the chat background after recapture');
  // The moderator style is #00b0ff at 10% with an inset 70% line
  // (kick-user-badge.css). Undo the opaque screenshot backing, including
  // the rounded edge's partial coverage. Keep the opaque foreground intact.
  for(let i=0;i<data.length;i+=4){
    const [r,g,b]=data.subarray(i,i+3);
    const tint=Math.max(0,(b-matte[2])/(255-matte[2]));
    const error=Math.max(Math.abs(r-9*(1-tint)),Math.abs(g-(11+165*tint)));
    const foreground=Math.min(1,Math.max(0,(error-1.5)/22));
    const a=Math.max(1-r/9,1-g/11,1-b/15,tint+(1-tint)*foreground);
    if(a>=1)continue;
    const alpha=data[i+3]=Math.round(255*a);
    if(!alpha)continue;
    for(let k=0;k<3;k++){
      const channel=matte[k]+(data[i+k]-matte[k])*255/alpha;
      data[i+k]=Math.min(255,Math.max(0,Math.round(channel)));
    }
  }
  await sharp(data,{raw:{width,height,channels}}).png().toFile('media/emoteRowFilm.png');
}

export async function prepareMusic(seconds){
  // Same cue, gain and fades as scripts/promo-video/v1.2.0/render.mjs.
  const source='../../promo-video/beat.mp3', mix='media/beat.m4a';
  let original;
  try{original=await readFile(source)}
  catch(e){
    if(e.code!=='ENOENT')throw e;
    // The portable source archive carries the finished AAC stem.
    assert.equal(createHash('sha256').update(await readFile(mix)).digest('hex'),
      '9eb2c9f9f3d493eec85d82515dcb8b7e3ac2391ec8a0f9dbb6bedf17b1f7115f','Unexpected portable mix');
    const length=execFileSync('ffprobe',['-v','error','-select_streams','a:0','-show_entries','stream=duration','-of','csv=p=0',mix]);
    assert.equal(Number(length),seconds,'Missing original cue or wrong length');
    return mix;
  }
  assert.equal(createHash('sha256').update(original).digest('hex'),
    'abbe927db1df88b3e32e2e0e6805396175f28cd159f5b63b6ae7d9c64b79893b','Unexpected music source');
  const filter=`atrim=duration=${seconds},asetpts=PTS-STARTPTS,volume=0.32,afade=in:st=0:d=0.6,afade=out:st=${seconds-2.6}:d=2.6`;
  execFileSync('ffmpeg',['-v','error','-y','-ss','14','-i',source,'-map','0:a:0','-af',filter,
    '-ar','48000','-ac','2','-c:a','aac','-b:a','192k','-map_metadata','-1','-movflags','+faststart',mix],{windowsHide:true});
  return mix;
}
