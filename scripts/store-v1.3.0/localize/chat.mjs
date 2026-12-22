import {setup,localScript} from './project.mjs';
import {writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {chat} from './lines.mjs';
const id=process.argv[2],data=chat[id];
const work=setup(id);
let src=localScript(id,'capture');
const phrases=[
  ...Array.from(src.matchAll(/style: "[^"]+", text: "([^"]+)"|, text: "([^"]+)"/g),m=>m[1]||m[2]),
  'Приветствие','Всем привет! Рады вас видеть.','Без спойлеров','Давайте без спойлеров, пожалуйста.',
  'Расписание','!расписание','Стримы по будням в 19:00 по Москве.','Рассказать, чем всё кончится?','Вот это да!',
  ...Array.from(src.slice(src.indexOf('await burst([[')).matchAll(/\[\d+,'([^']+)'\]/g),m=>m[1])
];
if(phrases.length!==49||data.length!==phrases.length)throw Error(JSON.stringify([phrases,data.length]));
src=src.replace("reply.room.includes('Ответ пользователю '+lines[2].name)","reply.room.includes(lines[2].name)")
  .replace(/  const board=el\(.*\n  if\(await board.count\(\)\).*/, `  // Bind the existing declutter selector to Kick's localized leaderboard toggle.
  const detected=await el('#channel-chatroom').evaluate(room=>{
    const top=room.getBoundingClientRect().top;
    const buttons=[...room.querySelectorAll('button[aria-label]')].filter(b=>{
      const r=b.getBoundingClientRect();
      return r.y-top>=54 && r.y-top<102 && r.height>0 && !b.closest('#chatroom-messages');
    });
    const labels=buttons.map(b=>b.ariaLabel);
    if(buttons.length===1)buttons[0].setAttribute('aria-label','Expand leaderboard');
    return labels;
  });
  console.log('leaderboard',detected);`)
  .replace("  await list.waitFor();","  console.log('Kick language and title',await page.evaluate(()=>[document.documentElement.lang,document.title]));await list.waitFor();")
  .replace("  const height=712","  console.log('header',await page.locator('#channel-chatroom').innerText().then(s=>s.slice(0,200)));const height=712")
  .replace("    await last.screenshot", "    console.log('row',await last.boundingBox());await last.screenshot")
  .replace("await page.keyboard.type(ch)","await page.keyboard.insertText(ch)");
for(let i=0;i<phrases.length;i++){
 if(data[i].includes("'")||data[i].includes('"'))throw Error('Use typographic apostrophes');
 src=src.replaceAll(phrases[i],data[i]);
}
writeFileSync(work+'/chat.mjs',src);
await import(pathToFileURL(work+'/chat.mjs'));
