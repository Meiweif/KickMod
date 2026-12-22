import {chromium} from 'playwright';
import {writeFile,mkdir} from 'node:fs/promises';
import {fileURLToPath,pathToFileURL} from 'node:url';
process.chdir(fileURLToPath(new URL('.',import.meta.url)));
await mkdir('qa',{recursive:true});
const browser=await chromium.launch();
try {
  const page=await browser.newPage({viewport:{width:1920,height:1080}});
  await page.goto(pathToFileURL('index.html').href+'?film');
  await page.evaluate(()=>window.ready);
  const perf=await page.evaluate(()=>new Promise(resolve=>{
    const tasks=[],changes=[],intervals=[];
    new PerformanceObserver(l=>l.getEntries().forEach(e=>tasks.push(Math.round(e.duration)))).observe({type:'longtask'});
    new PerformanceObserver(l=>l.getEntries().forEach(e=>changes.push(e.value))).observe({type:'layout-shift'});
    let start,prev;
    function frame(t){
      if(!prev){start=t;film.play()}
      else intervals.push(t-prev);
      prev=t;
      if(film.time<film.duration)requestAnimationFrame(frame);
      else {
        const times=intervals.slice().sort((a,b)=>a-b);
        resolve({
          seconds:(t-start)/1000,meanFPS:1000*times.length/(t-start),
          medianMs:times[Math.floor(times.length*.5)],p95Ms:times[Math.floor(times.length*.95)],
          over25ms:intervals.filter(d=>d>25).length,longTasks:tasks,shifts:changes
        });
      }
    }
    requestAnimationFrame(frame);
  }));
  console.log(perf);
  await writeFile('qa/playback.json',JSON.stringify(perf,null,2));
}finally{await browser.close()}
