import {chromium} from 'playwright';
import {langs} from './project.mjs';
const id=process.argv[2];if(!langs[id])throw Error('Unknown language')
import {writeFileSync} from 'node:fs';
await (async()=>{
 const browser=await chromium.launch();
 try {
  const page=await browser.newPage({viewport:{width:1920,height:1080}});
  await page.route('http://playback.local/**',route=>route.request().url().endsWith('.mp4')?
      route.fulfill({path:'../KICKMOD_PROMOTIONAL_ASSETS/'+id+'/promotional-video.mp4',contentType:'video/mp4'}):
      route.fulfill({contentType:'text/html',body:'<body style="margin:0"><video preload="auto" src="/film.mp4" muted></video></body>'}));
  await page.goto('http://playback.local/');
  const stats=await page.evaluate(async()=>{
    const v=document.querySelector('video');
    if(v.readyState<4)await new Promise(r=>v.oncanplaythrough=r);
    const complete=new Promise(r=>v.onended=r);
    const before=v.getVideoPlaybackQuality(),start=performance.now();
    const changes=[];
    let dropped=0;
    function observe(){
      const q=v.getVideoPlaybackQuality();
      if(q.droppedVideoFrames>dropped)changes.push({time:v.currentTime,dropped:q.droppedVideoFrames});
      dropped=q.droppedVideoFrames;
      if(!v.ended) v.requestVideoFrameCallback(observe);
    }
    v.requestVideoFrameCallback(observe);
    await v.play();await complete;
    const q=v.getVideoPlaybackQuality();
    return {elapsed:(performance.now()-start)/1000,ended:v.ended,time:v.currentTime,rate:v.playbackRate,loadedAtStart:before.totalVideoFrames,frames:q.totalVideoFrames,dropped:q.droppedVideoFrames,corrupt:q.corruptedVideoFrames,changes};
  });
  if(!stats.ended||stats.frames!==2400||stats.corrupt)throw Error(JSON.stringify(stats));
  console.log(stats);writeFileSync('qa/'+id+'-preloaded.json',JSON.stringify(stats,null,2));
 }finally{await browser.close()}
})()
