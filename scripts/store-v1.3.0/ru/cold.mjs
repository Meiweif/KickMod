/* Check from first paint, including interactions. No external server required. */
import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,sep,extname} from 'node:path';
import {once} from 'node:events';
import assert from 'node:assert/strict';
process.chdir(fileURLToPath(new URL('.',import.meta.url)));
const before=process.argv.includes('--before');
const folder='qa/'+(before?'before':'after');
await mkdir(folder,{recursive:true});
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.svg':'image/svg+xml','.m4a':'audio/mp4'};
const server=createServer(async(req,res)=>{
  const file=resolve('.'+new URL(req.url,'http://127.0.0.1/').pathname);
  if(!file.startsWith(process.cwd()+sep)||!types[extname(file)])return res.writeHead(404).end();
  try{
    const body=await readFile(file);
    res.writeHead(200,{'Content-Type':types[extname(file)],'Content-Length':body.length,'Cache-Control':'no-store'});
    res.end(body);
  }catch{res.writeHead(404).end()}
});
server.listen(0,'127.0.0.1');await once(server,'listening');
const root='http://127.0.0.1:'+server.address().port+'/index.html';
const browser=await chromium.launch();
const results=[];
async function run(width,n){
  const viewport={width,height:width===390?844:900},name=(n?'banner-'+n:'preview')+'-'+width;
  const page=await browser.newPage({viewport,recordVideo:{dir:folder,size:width===390?viewport:{width:960,height:600}}});
  const errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  const client=await page.context().newCDPSession(page);
  await client.send('Network.enable');
  await client.send('Network.setCacheDisabled',{cacheDisabled:true});
  await client.send('Network.emulateNetworkConditions',{offline:false,latency:562.5,downloadThroughput:188744,uploadThroughput:86400});
  if(width===390)await client.send('Emulation.setCPUThrottlingRate',{rate:4});
  await page.addInitScript(()=>{
    window.changes=[];
    new PerformanceObserver(list=>{for(const r of list.getEntries())changes.push([r.startTime,r.value,r.hadRecentInput,r.sources.map(s=>[s.node?.textContent?.trim().slice(0,12),s.previousRect.x,s.previousRect.y,s.currentRect.x,s.currentRect.y])])}).observe({type:'layout-shift',buffered:true});
  });
  await page.goto(root+(n?'?banner='+n:''),{timeout:100000});
  await page.evaluate(()=>window.ready);
  if(!n){
    await page.locator('#play').click();await page.waitForTimeout(600);
    await page.locator('#play').click();
    await page.locator('#seek').press('ArrowRight');
    for(const i of [1,2,3,4,5,6,0]){
      await page.locator('#chapters').selectOption({index:i});
      await page.waitForTimeout(160);
    }
  }
  await page.waitForTimeout(450);
  const rec=await page.evaluate(()=>({changes,overflow:document.documentElement.scrollWidth-innerWidth,cls:changes.reduce((total,x)=>total+x[1],0)}));
  const result={name,...rec,errors};results.push(result);
  console.log(JSON.stringify(result));
  const video=page.video();await page.close();
  await video.saveAs(folder+'/'+name+'.webm');await video.delete();
}
try{
  const cases=[0,1,2,3,4,5,6,7].flatMap(n=>[390,1440].map(w=>[w,n]));
  for(let i=0;i<cases.length;i+=6)await Promise.all(cases.slice(i,i+6).map(args=>run(...args)));
  await writeFile(folder+'/report.json',JSON.stringify(results,null,2));
  if(!before)assert(results.every(r=>!r.errors.length&&r.cls===0&&r.overflow===0));
}finally{await browser.close();server.close()}
