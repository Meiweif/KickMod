import {chromium} from 'playwright';
import {writeFile,mkdir} from 'node:fs/promises';
import {fileURLToPath,pathToFileURL} from 'node:url';
process.chdir(fileURLToPath(new URL('.',import.meta.url)));
await mkdir('qa',{recursive:true});
const browser=await chromium.launch();
try {
  const page=await browser.newPage({viewport:{width:1920,height:1080}});
  if(process.argv.includes('--movie')){
    // Serve both resources from one intercepted origin so the playback
    // contact sheet can be read without file:// canvas restrictions.
    await page.route('http://playback.local/**',route=>route.request().url().endsWith('.mp4')?
      route.fulfill({path:'out/KickMod-v1.3.0-ru.mp4',contentType:'video/mp4'}):
      route.fulfill({contentType:'text/html',body:'<body style="margin:0"><video src="/film.mp4" preload="auto"></video></body>'}));
    await page.goto('http://playback.local/');
    const playback=await page.evaluate(async()=>{
      const v=document.querySelector('video');
      if(v.readyState<3)await new Promise((ok,fail)=>{v.oncanplay=ok;v.onerror=()=>fail(Error(v.error.message))});
      v.playbackRate=1;
      // Check the decoded audio throughout playback without sending sound to the speakers.
      const context=new AudioContext(),meter=context.createAnalyser(),sink=context.createGain();
      sink.gain.value=0;
      context.createMediaElementSource(v).connect(meter).connect(sink).connect(context.destination);
      await context.resume();
      const peaks=Array(40).fill(0),samples=new Float32Array(meter.fftSize);
      const monitor=setInterval(()=>{
        const second=Math.floor(v.currentTime);
        if(second>=peaks.length)return;
        meter.getFloatTimeDomainData(samples);
        for(const x of samples)peaks[second]=Math.max(peaks[second],Math.abs(x));
      },70);
      const sheet=document.createElement('canvas'), pen=sheet.getContext('2d');
      sheet.width=1600;sheet.height=1440;
      let captured=0;
      const draw=(time,meta)=>{
        if(meta.mediaTime>=captured+.25&&captured<40){
          pen.drawImage(v,(captured%5)*320,Math.floor(captured/5)*180,320,180);
          captured++;
        }
        if(!v.ended)v.requestVideoFrameCallback(draw);
      };
      v.requestVideoFrameCallback(draw);
      const start=performance.now();
      const ended=new Promise((resolve,reject)=>{
        v.onended=resolve;
        v.onerror=()=>reject(Error(v.error.message));
      });
      await v.play();
      await ended;
      clearInterval(monitor);
      await context.close();
      const q=v.getVideoPlaybackQuality();
      pen.drawImage(v,1280,1260,320,180);
      return {elapsed:(performance.now()-start)/1000,position:v.currentTime,ended:v.ended,
        frames:q.totalVideoFrames,dropped:q.droppedVideoFrames,corrupt:q.corruptedVideoFrames,captured,
        secondsWithAudio:peaks.filter(n=>n>.001).length,peak:Math.max(...peaks),
        data:sheet.toDataURL('image/jpeg',.92).split(',')[1]};
    });
    const {data,...stats}=playback;
    console.log(stats);
    if(!stats.ended||stats.captured!==40||stats.corrupt||stats.secondsWithAudio!==40)throw Error('Playback incomplete');
    await writeFile('qa/playthrough.jpg',Buffer.from(data,'base64'));
    await writeFile('qa/decoded-playback.json',JSON.stringify(stats,null,2));
  }else{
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
  }
}finally{await browser.close()}
