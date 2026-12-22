// Use the original local fixtures and the real strings and measured controls of this version.
import {setup,localScript,read,langs} from './project.mjs';
import {writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
const [id,task]=process.argv.slice(2);
const work=setup(id), lang=langs[id].code;
let src=localScript(id,task);
function splice(start,end,s=''){
 const a=src.indexOf(start),b=src.indexOf(end,a+start.length);
 if(a<0||b<0)throw Error(start);
 src=src.slice(0,a)+s+src.slice(b);
}
if(task==='viewer'){
 const note=read('../../../content/kick-adblock.js').match(new RegExp(' +'+lang+': \\{[^\\n]*skipped: "([^"]+)"'))[1];
 src=src.replace('Реклама пропущена',note).replace("onlineText.includes('смотрят')",'onlineText.includes('+JSON.stringify(KickModText.get(lang,'viewersWord'))+')')
   .replace('7500);opts.setDefaultTimeout(6000)','16000);opts.setDefaultTimeout(14000)')
   .replace("await shot('activityTip')","console.log('activity',await tip.innerText());await shot('activityTip')");
}else if(task==='extension'){
 splice('  await p.setViewportSize({width:364','  await p.setViewportSize({width:488');
 splice('  const ru=','  const stats=');
 splice('  const first=','  const layout=');
 // Keep the 2-column dashboard. Find the narrowest viewport with a stable
 // filter position across the three real (differently sized) KPI labels.
 splice('  const layout=','  await stats.setViewportSize({width:layout.width',`  const layout={width:872};
  for(let width=872;width<=1200;width+=16){
    await stats.setViewportSize({width,height:1400});
    const states=[];
    for(const id of ['toggleBans','toggleTimeouts','toggleAll']){
      await stats.locator('#'+id).click();await pause(stats,110);
      states.push((await stats.locator('#toggleAll').boundingBox()).y);
    }
    console.log(width,states);
    if(Math.max(...states)-Math.min(...states)<1){layout.width=width;break}
    if(width>1184)throw Error('No stable filter layout');
  }
  `);
 src=src.replace('3800);','13000);')
  .replace("parseInt(document.querySelector('#statTotalValue')?.innerText)>0","/[1-9١-٩]/.test(document.querySelector('#statTotalValue')?.innerText||'')")
  .replaceAll("await stats.locator('#statTotalValue').innerText()","(await stats.locator('#statTotalValue').innerText()).replace(/[٠-٩]/g,d=>d.charCodeAt(0)-1632)")
  .replace("  console.log(layout);",`  console.log(layout);
  console.log(await stats.locator('body').innerText().then(s=>s.slice(0,320)));
  await p.setViewportSize({width:1020,height:1010});
  await p.goto(ext+'/pages/options.html#chat-style');
  await p.locator('#nav-chat-style').evaluate(el=>el.click());
  const toggle=p.locator('#showOthersToggle'),pref=p.locator('label[for=showOthersToggle]');
  await toggle.waitFor();await pref.scrollIntoViewIfNeeded();
  await p.evaluate(()=>document.fonts.ready);await pause(p,500);
  const target=await toggle.boundingBox(),bounds=await pref.boundingBox();
  const control={x:target.x-bounds.x+target.width/2,y:target.y-bounds.y+target.height/2,width:bounds.width,height:bounds.height};
  for(const enabled of [false,true]){
    await toggle.setChecked(enabled);await p.mouse.move(10,10);await pause(p,580);
    await pref.screenshot({path:media+(enabled?'badgeOn':'badgeOff')+'.png'});
  }
  await writeFile(media+'badge.js','window.BADGE = '+JSON.stringify(control)+';');
  console.log(control,await pref.innerText());`);
}else throw Error(task);
writeFileSync(work+'/'+task+'.mjs',src);
await import(pathToFileURL(work+'/'+task+'.mjs'));
