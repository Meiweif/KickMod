import {mkdir,readdir} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import sharp from 'sharp';
process.chdir(fileURLToPath(new URL('.',import.meta.url)));
await mkdir('qa/compare',{recursive:true});
for(const width of ['1440','390']){
  const input=(await readdir('qa/before')).filter(f=>f.endsWith(width+'.webm'));
  const tiles=[];
  const h=width==='1440'?162:378, w=width==='1440'?520:350;
  for(const [i,name] of input.entries()){
    const out='qa/compare/'+name.replace('.webm','.mp4');
    execFileSync('ffmpeg',['-y','-loglevel','error','-i','qa/before/'+name,'-i','qa/after/'+name,
      '-filter_complex','[0:v][1:v]hstack=inputs=2:shortest=0[v]','-map','[v]','-an','-c:v','libx264','-preset','veryfast','-crf','20','-pix_fmt','yuv420p','-movflags','+faststart',out],{windowsHide:true});
    const total=Number(execFileSync('ffprobe',['-v','error','-select_streams','v:0','-show_entries','stream=nb_frames','-of','csv=p=0',out]));
    const selection=[.25,.5,.75,.98].map(t=>'eq(n,'+Math.floor(total*t)+')').join('+');
    const buffer=execFileSync('ffmpeg',['-v','error','-i',out,'-vf',
      "select='"+selection+"',scale="+w+':'+h+',tile=4x1',
      '-frames:v','1','-c:v','png','-f','image2pipe','-'],{windowsHide:true,maxBuffer:6400000});
    tiles.push({input:buffer,top:i*(h+6),left:0});
  }
  await sharp({create:{width:w*4,height:tiles.length*(h+6),channels:3,background:'#333'}})
    .composite(tiles).jpeg({quality:90}).toFile('qa/compare/check-'+width+'.jpg');
  console.log('Compared',input.length,'cold loads at',width);
}
