import {ids,read} from './project.mjs';
import sharp from 'sharp';
const rows=[];
for(const id of ids){
 const dir='work/'+id;
 const still=JSON.parse(read('qa/'+id+'-layout.json')).stills[1];
 const input=await sharp('../KICKMOD_PROMOTIONAL_ASSETS/'+id+'/banners/banner-02.png')
   .extract({left:635,top:still.copy[3]-48,width:604,height:64}).png().toBuffer();
 rows.push({input,top:rows.length*68,left:0});
 const stills=await Promise.all([1,2,3,4,5].map(async (n,i)=>({input:await sharp('../KICKMOD_PROMOTIONAL_ASSETS/'+id+'/banners/banner-0'+n+'.png').resize(464).png().toBuffer(),left:i===4?232:(i%2)*468,top:Math.floor(i/2)*294})));
 await sharp({create:{width:932,height:878,channels:3,background:'#323436'}}).composite(stills).png().toFile('qa/'+id+'-stills.png');
 const frames=await Promise.all([1.3,4.2,12,15.5,19.5,24.4,27.7,30.3,36,39.8].map(async (n,i)=>({input:await sharp(dir+'/qa/t-'+n+'.png').resize(500).png().toBuffer(),left:(i%2)*504,top:Math.floor(i/2)*285})));
 await sharp({create:{width:1004,height:1422,channels:3,background:'#323436'}}).composite(frames).png().toFile('qa/'+id+'-story.png');
}
await sharp({create:{width:604,height:68*rows.length-4,channels:3,background:'#323436'}})
  .composite(rows).png().toFile('qa/messages.png');
