// Check the delivered bytes, including packet timestamps, independently of the timeline.
import {out,hash,read,master,langs} from './project.mjs';
import {writeFileSync,readdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import sharp from 'sharp';
import {times} from '../ru/specs.mjs';
import assert from 'node:assert/strict';
const id=process.argv[2];assert(langs[id]);
const dir=out+'/'+id, movie=dir+'/promotional-video.mp4',profile={id,files:{}};
assert.deepEqual(readdirSync(dir).sort(),['banners','promotional-video.mp4','tiles']);
assert.deepEqual(readdirSync(dir+'/banners').sort(),Array.from({length:5},(_,i)=>'banner-0'+(i+1)+'.png'));
assert.deepEqual(readdirSync(dir+'/tiles').sort(),['marquee-1400x560.png','small-440x280.png']);
for(const folder of ['banners','tiles'])for(const img of readdirSync(dir+'/'+folder)){
 const f=folder+'/'+img,p=dir+'/'+f;
 const m=await sharp(p).metadata();
 assert.deepEqual([m.width,m.height,m.channels,m.depth,m.format],[...folder==='banners'?[1280,800]:img.startsWith('small')?[440,280]:[1400,560],3,'uchar','png']);
 profile.files[f]=hash(p);
}
profile.files['promotional-video.mp4']=hash(movie);
if(id==='ru')assert.equal(hash(movie),hash(master));
const run=(cmd,args)=>execFileSync(cmd,args,{windowsHide:true,maxBuffer:64000000});
const probe=(file,args)=>JSON.parse(run('ffprobe',['-v','error',...args,'-of','json',file]));
const tracks=probe(movie,['-show_entries','stream=codec_name,profile,width,height,r_frame_rate,nb_frames,duration,pix_fmt,color_space,sample_rate,channels,start_time,time_base']).streams;
assert.equal(tracks.length,2);
const [v,a]=tracks;
assert.deepEqual([v.codec_name,v.profile,v.width,v.height,v.r_frame_rate,+v.nb_frames,+v.duration,v.pix_fmt,v.color_space],['h264','High',1920,1080,'60/1',2400,40,'yuv420p','bt709']);
assert.deepEqual([a.codec_name,a.profile,+a.duration,+a.sample_rate,+a.channels,+a.start_time],['aac','LC',40,48000,2,0]);
profile.video=v;profile.sound=a;
const frames=probe(movie,['-select_streams','v','-show_entries','frame=pts']).frames;
const [num,den]=v.time_base.split('/').map(Number);
assert.equal(frames.length,2400);
assert(frames.every(({pts},n)=>pts*num*60===den*n));
const packets=f=>run('ffprobe',['-v','error','-select_streams','a','-show_entries','packet=pts,dts,duration,size,data_hash','-show_data_hash','sha256','-of','compact',f]);
const audio=packets(movie);
assert(audio.equals(packets(master)),'AAC timing or bytes changed');
const digest=buf=>createHash('sha256').update(buf).digest('hex');
profile.aacPacketsAndTiming=digest(audio);
const pcm=run('ffmpeg',['-v','error','-xerror','-i',movie,'-map','0:a:0','-c:a','pcm_s16le','-f','s16le','-']);
assert.equal(pcm.length,40*48000*4);
profile.pcm=digest(pcm);
assert.equal(profile.pcm,JSON.parse(read('../ru/qa/audio.json')).sha256);
const rms=[];
for(let n=0;n<40;n++){
 let power=0;
 for(let j=0;j<192000;j+=2)power+=(pcm.readInt16LE(n*192000+j)/32768)**2;
 rms.push(+(10*Math.log10(power/96000)).toFixed(2));
}
assert(rms.every(x=>x>-45&&x<0));
profile.audioDbBySecond=rms;
const select=times.map(t=>'eq(n,'+Math.round(t*60)+')').join('+');
const file='qa/'+id+'-decoded.png';
run('ffmpeg',['-y','-v','error','-xerror','-i',movie,'-an','-vf',"select='"+select+"',scale=480:270:in_color_matrix=bt709:flags=lanczos,tile=3x10:padding=4:color=#303536",'-frames:v','1',file]);
const deltas=[],inputs=[];
const proof=[0,3,7,9,11,15,20,23,25,29];
for(const [i,t] of times.entries()){
 const tile=sharp(file).extract({left:(i%3)*484,top:Math.floor(i/3)*274,width:480,height:270});
 const pixel=s=>s.removeAlpha().toColourspace('srgb').raw().toBuffer();
 const [ref,d]=await Promise.all([pixel(sharp('work/'+id+'/qa/t-'+t+'.png').resize(480)),pixel(tile.clone())]);
 let delta=0;
 for(let j=0;j<ref.length;j++)delta+=Math.abs(d[j]-ref[j]);
 deltas.push(+(delta/ref.length).toFixed(3));
 if(proof.includes(i)){
  const n=proof.indexOf(i);
  inputs.push({input:await tile.resize(420).png().toBuffer(),left:(n%2)*424,top:Math.floor(n/2)*240});
 }
}
await sharp({create:{width:844,height:1196,channels:3,background:'#323436'}}).composite(inputs).png().toFile('qa/'+id+'-video.png');
profile.samples=times;profile.meanAbsError=deltas;
console.log(id,profile.pcm,Math.max(...deltas),profile.aacPacketsAndTiming);
assert(Math.max(...deltas)<3.5,'Master comparison failed '+deltas);
writeFileSync('qa/'+id+'-verified.json',JSON.stringify(profile,null,2));
