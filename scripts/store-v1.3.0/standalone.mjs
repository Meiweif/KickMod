/* Package the same player, GSAP and captured pixels for one-file sharing. */
import {readFile, writeFile, mkdir} from 'node:fs/promises';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {chromium} from 'playwright';
import assert from 'node:assert/strict';

process.chdir(fileURLToPath(new URL('.',import.meta.url)));
const text=file=>readFile(file,'utf8');
let html=await text('index.html');
const style=await text('store.css');
html=html.replace('<link rel="stylesheet" href="store.css">',()=>'<style>'+style+'</style>');
for(const [tag,file] of html.matchAll(/<script src="([^"]+)"><\/script>/g)){
  const script=await text(file);
  html=html.replace(tag,()=>'<script>\n'+script.replace(/<\/script/gi,'<\\/script')+'\n</script>');
}
for(const file of new Set(Array.from(html.matchAll(/(?:href|src)="(media\/[^"]+\.(?:png|svg))"/g),m=>m[1]))){
  const mime=file.endsWith('.svg')?'svg+xml':'png';
  const data=(await readFile(file)).toString('base64');
  html=html.replaceAll('"'+file+'"','"data:image/'+mime+';base64,'+data+'"');
}
const out='out/KickMod-v1.3.0.html';
await mkdir('out',{recursive:true});
await writeFile(out,html);
const browser=await chromium.launch();
try{
  const p=await browser.newPage({offline:true,viewport:{width:1440,height:900}});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('requestfailed',r=>errors.push(r.url().slice(0,100)));
  await p.goto(pathToFileURL(out).href);
  await p.evaluate(()=>window.ready);
  await p.click('#play');
  await p.waitForTimeout(300);
  await p.click('#play');
  assert(await p.evaluate(()=>film.time>0));
  const result=await p.evaluate(()=>{
    const chapters=film.starts.map(time=>{
      film.seek(time+.7);
      return document.querySelectorAll('section')[sceneAt(film.time)].id;
    });
    return {chapters,complete:[...document.images].every(img=>img.complete&&img.naturalWidth>0)};
  });
  assert.equal(result.chapters.length,8);
  assert(result.complete);
  assert.deepEqual(errors,[]);
  console.log(out,result);
}finally{await browser.close()}
