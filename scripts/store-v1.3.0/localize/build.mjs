// Use the approved film's render pipeline and stream-copy its audio directly.
import {compose} from './compose.mjs';
import {read,out,hash} from './project.mjs';
import {names} from '../ru/specs.mjs';
import {writeFileSync,copyFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const [id,mode]=process.argv.slice(2);
const work=resolve('work',id),dest=resolve(out,id),root=process.cwd();
assert(['video','samples','banners'].includes(mode));
if(mode==='video'&&id==='ru')throw Error('Use original MP4 directly');
await compose(id);
const exportScript=read('../ru/export.mjs')
 .replace("from './specs.mjs'","from '../../../ru/specs.mjs'")
 .replace(/import \{prepareMusic,prepareRow\}.*\nif\(process\.argv.*\n/,'')
 .replace("  const music=await prepareMusic(duration);","  const music='../../../ru/out/KickMod-v1.3.0-ru.mp4';")
 .replace('title=KICKMOD • Все для чата и модерации на Kick','title=KICKMOD')
 .replace("await rename(temp,'out/KickMod-v1.3.0-ru.mp4')","await rename(temp,"+JSON.stringify(dest+'/promotional-video.mp4')+")")
 .replace("of names.entries()","of names.slice(0,5).entries()")
 .replace('await page.evaluate(()=>window.ready);',String.raw`await page.evaluate(()=>window.ready);
  const details=await page.evaluate(index=>{
    const nodes=s=>[...document.querySelectorAll(s)];
    const summary=[];
    const visible=n=>n.offsetWidth>0;
    const rect=n=>{const b=n.getBoundingClientRect();return [b.x,b.y,b.right,b.bottom].map(x=>Math.round(x))};
    const brand=nodes('.mast .brand,.mast #ver').map(visible);
    if(index&&brand.some(b=>b!==(index===1)))throw Error('Unexpected masthead '+index);
    const row=document.querySelector('#emotes .result');
    if(row&&!row.src.endsWith('/emoteRowFilm.png'))throw Error('7TV backing');
    for(const s of nodes('#art section')){
      if(!s.querySelector('.copy'))continue;
      if(!index)film.seek(film.starts[scenes.indexOf(s)]+1.5);
      const pic=rect(s.querySelector('.picture'));
      const copy=rect(s.querySelector('.copy'));
      const parts=[...s.querySelectorAll('.copy h1 span,.copy p,.copy ul,.setting,.tiers,.preference,.counter img,.launcher,.result')].filter(visible);
      const issues=[];
      for(const element of parts){
        const [x,y,r,b]=rect(element);
        if(x<0||y<0||r>innerWidth||b>innerHeight)issues.push([element.tagName,'overflow',x,y,r,b]);
        if(r>pic[0]+1&&x<pic[2]-1&&b>pic[1]&&y<pic[3])issues.push([element.className,'overlap',x,y,r,b,pic]);
        if(['P','SPAN'].includes(element.tagName)&&element.scrollWidth>element.clientWidth+2)issues.push([element.textContent,'overflow',element.scrollWidth,element.clientWidth]);
      }
      summary.push({id:s.id,copy,pic,h:getComputedStyle(s.querySelector('h1')).fontSize,p:getComputedStyle(s.querySelector('p')).fontSize,issues});
    }
    if(!index)film.seek(0);
    return {brand,summary};
  },index||0);
  await writeFile('qa/layout-'+(index||0)+'.json',JSON.stringify(details,null,2));
  for(const entry of details.summary)if(entry.issues.length)console.log('FIT',JSON.stringify(entry));`);
writeFileSync(work+'/export.mjs',exportScript);
process.argv.push('--'+mode);
await import(pathToFileURL(work+'/export.mjs'));
process.chdir(root);
if(mode!=='video'){
 for(const [i,name] of names.slice(0,5).entries()){
   const file=work+'/out/'+name+'.png';
   if(id==='ru'&&i!==1)assert.equal(hash(file),hash('../ru/out/'+name+'.png'));
   copyFileSync(file,dest+'/banners/banner-0'+(i+1)+'.png');
 }
}
