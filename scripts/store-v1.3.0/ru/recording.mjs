// Original landscape for the sample recording. These layers contain no UI.
// The timeline moves them using the rate and seek delta measured in viewer.mjs.
import sharp from 'sharp';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('.',import.meta.url)));
let seed=2026;
const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const fixed=n=>n.toFixed(2);
const stops=colors=>colors.map((c,i)=>'<stop offset="'+i/(colors.length-1)+'" stop-color="'+c+'"/>').join('');
const gradient=(id,colors)=>'<linearGradient id="'+id+'" x2="0" y2="1">'+stops(colors)+'</linearGradient>';
async function paint(name,w,h,body){
  const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+w*2+'" height="'+h*2+'" viewBox="0 0 '+w+' '+h+'">'+body+'</svg>';
  await sharp(Buffer.from(svg)).png({compressionLevel:9}).toFile('media/'+name+'.png');
}
let stars='';
for(let i=0;i<330;++i){
  const y=random()*136;
  stars+='<circle cx="'+fixed(random()*480)+'" cy="'+fixed(y)+'" r="'+fixed(.14+random()**3*.68)+'" fill="white" opacity="'+fixed((1-y/136)*random()*.83)+'"/>';
}
await paint('sky',480,368,'<defs>'+gradient('sky',['#10232d','#2d626e','#90b4ac','#fdd093','#f3c385','#90b3ae'])+'</defs><rect width="480" height="320" fill="url(#sky)"/>'+stars);
await paint('sun',400,400,'<defs><radialGradient id="haze"><stop stop-color="#fffad5"/><stop offset=".18" stop-color="#ffce82" stop-opacity=".7"/><stop offset=".54" stop-color="#ffaa61" stop-opacity=".24"/><stop offset="1" stop-color="#ffb571" stop-opacity="0"/></radialGradient></defs><circle cx="200" cy="200" r="200" fill="url(#haze)"/><circle cx="200" cy="200" r="26" fill="#ffffdf"/>');
function fir(x,y,h){
  let d='M'+x+' '+fixed(y)+'v-'+fixed(h);
  for(const s of [-1,1]){
    d+='M'+x+' '+fixed(y-h);
    for(let n=1;n<14;n++){
      const delta=h*n/13;
      d+='L'+fixed(x+s*delta*(.14+random()*.1))+' '+fixed(y-h+delta)+'L'+fixed(x+s*delta*.065)+' '+fixed(y-h+delta*.85);
    }
    d+='L'+x+' '+fixed(y+1)+'Z';
  }
  return d;
}
function ridge(i,points,rough,trees,colors){
  const vals=[];
  function divide(a,b,left,right,r){
    if(b-a<2){vals[a]=left;return}
    const mid=(a+b)>>1,ht=(left+right)*.5+(random()-.5)*r;
    divide(a,mid,left,ht,r*.63);divide(mid,b,ht,right,r*.63);
  }
  for(let n=1;n<points.length;n++)divide((n-1)*80,n*80,points[n-1],points[n],rough);
  let d=vals.map((y,x)=>(x?'L':'M')+x+' '+fixed(y)).join('')+'V370H0Z';
  if(trees)for(let x=0;x<vals.length;x+=1+Math.floor(random()*trees/7)){
    d+=fir(x,vals[x]+3,3+trees*(.12+random()**2*.88));
  }
  return '<defs>'+gradient('range'+i,colors)+'</defs><path d="'+d+'" fill="url(#range'+i+')"/>';
}
await paint('ranges',640,368,
  ridge(1,[138,122,177,150,197,164,101,156,147],56,0,['#48696c','#ebb883','#aac2b5'])+
  ridge(2,[198,156,207,178,205,172,140,183,181],44,0,['#385662','#8ea8a0','#ffe3b2'])+
  ridge(3,[122,142,171,214,224,202,166,135,125],31,3,['#233f4b','#486875','#9caea1'])+
  ridge(4,[201,189,208,235,246,226,194,163,151],25,6,['#1a3941','#477071','#8aa39e']));
await paint('pines',800,368,
  ridge(5,[165,164,187,209,249,277,242,252,205,196,182],24,11,['#142b32','#2c4b50','#748c8d'])+
  ridge(6,[195,236,227,264,282,296,285,266,260,230,216],18,19,['#0d2128','#20393e','#486068'])+
  ridge(7,[200,230,268,283,310,322,315,309,288,284,264],24,42,['#091d21','#050d12']));
