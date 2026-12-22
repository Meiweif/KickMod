/* Capture original KickMod surfaces, never rebuild their UI. Run from this directory.
 * Each run uses a temporary Chromium profile and intercepts chat traffic. */
import sharp from 'sharp';
import { chromium } from 'playwright';
import { readFile, writeFile, mkdir, copyFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';

process.chdir(fileURLToPath(new URL('.', import.meta.url)));
const root = resolve('../../..');
const media = 'media/';
const website = '../../../website/';
const read = f => readFile(f, 'utf8');
const meta = {version: JSON.parse(await read('../../../manifest.json')).version};
assert.equal(meta.version, '1.3.0', 'Check the release before refreshing the store captures');
await mkdir(media, {recursive:true});
await mkdir('qa',{recursive:true});
// Register the exact Cyrillic and Latin files from memory before layout. Local file
// previews then use the same type metrics on their very first paint.
const faces=(await read(website+'fonts/fonts.css')).match(/@font-face\s*{[^}]+}/g);
const type=[];
for(const family of ['unbounded','onest','jetbrains-mono']){
  for(const script of ['latin','cyrillic']){
  const file=family+'-'+script+'.woff2';
  const bytes=await readFile(website+'fonts/'+file);
  const css=faces.find(face=>face.includes('./'+file));
  const name=css.match(/font-family: '([^']+)'/)[1];
  const weight=css.match(/font-weight: ([\d ]+)/)[1];
  const range=css.match(/unicode-range: ([^;]+)/)[1];
  type.push(`document.fonts.add(new FontFace('${name}',Uint8Array.from(atob('${bytes.toString('base64')}'),c=>c.charCodeAt(0)),{weight:'${weight}',unicodeRange:'${range}'}));`);
  }
  await copyFile(website+'fonts/'+family+'-OFL.txt',media+family+'-OFL.txt');
}
await writeFile(media+'type.js',type.join('\n'));
if(process.argv.includes('--fonts'))process.exit(0);
await copyFile(website+'icon128.png', media+'icon.png');
await copyFile('../media/gsap.min.js',media+'gsap.min.js');
const icon = (await read(website+'index.html')).match(/<svg class="emote"[\s\S]+?<\/svg>/)[0];
await writeFile(media+'emote.svg',icon.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ').replace('currentColor','#53fc18'));
const chromeIcon=(await read(website+'index.html')).match(/data-link="chrome"[^>]*>(<svg[\s\S]+?<\/svg>)/)[1];
await writeFile(media+'chrome.svg',chromeIcon);
const c = await chromium.launchPersistentContext('', {
  headless:true, channel:'chromium', reducedMotion:'reduce', deviceScaleFactor:2.5,
  locale:'ru-RU',timezoneId:'UTC', viewport:{width:1440,height:712},
  args:['--lang=ru-RU','--disable-extensions-except='+root,'--load-extension='+root,'--mute-audio','--disable-background-networking','--enable-unsafe-swiftshader']
});
// Reuse the repository’s promo-demo conversation and 7TV set as data only.
// name, [7TV id, 1x width, animated]
const EMOTES = {
  KEKW: ["01F61B1440000991F7SWQNMVX7", 32],
  Pepega: ["01EZTD6KQ800012PTN006Q50PV", 32],
  catJAM: ["01F6MQ33FG000FFJ97ZB8MWV52", 32, 1],
  PogU: ["01F6M3N17G000B5V5G2M2RYJN7", 32],
  OMEGALUL: ["01M35KZ5SVTB12V1B95Y4FEA1Q", 32],
  GIGACHAD: ["01F6MZGCNG000255K4X1K7NTHR", 32, 1],
  aware: ["01FFWH9WV80000JT8GHDKHJNZC", 35, 1],
  FeelsStrongMan: ["01F604RDP8000B1Q26TYT3H5PQ", 32],
  Clap: ["01F6NE9AER000CKKT9BSDYGT0J", 32, 1],
  W: ["01GM9KFF4G000BYX6NYFV0K5MZ", 32, 1],
  peepoHappy: ["01F6RC8C1G0003SBEQ3QZTEE99", 43],
  monkaS: ["01F78CHJ2G0005TDSTZFBDGMK4", 32],
  EZ: ["01F9FS6EEG0006XXD6DX0K9Y04", 32],
  Sadge: ["01EZPG1FN80001SNAW00ADK2DY", 42],
  LULW: ["01F22WE74G000F9Q0G00A2DE8N", 28],
  POGGERS: ["01F6P0803G000898NRWSAKGYXT", 32]
};

// name, Kick colour, Kick role badges, KickMod badge tier (0 Scout .. 3 Godmode), KickMod name style
// the order is the chat order: the tiers sit on rows 2, 6, 10 and 14
const CHAT = [
  { name: "night_crawler", color: "#BC66FF", roles: ["subscriber"], text: "Вот это поворот PogU" },
  { name: "pixel_nomad", color: "#FFD899", roles: ["subscriber"], tier: 0, style: "#7df9c2", text: "Уже сделал клип EZ" },
  { name: "luna_plays", color: "#FF9D00", roles: ["subscriber"], text: "Какой трек catJAM catJAM" },
  { name: "Kira_99", color: "#FBCFD8", text: "Всем привет peepoHappy" },
  { name: "dusk_walker", color: "#B9D6F6", text: "Один против четверых monkaS" },
  { name: "VortexGG", color: "#31D6C2", roles: ["vip"], tier: 1, style: "fx:tide", text: "Верю в победу Clap" },
  { name: "skyline_77", color: "#72ACFF", text: "За спиной! Pepega" },
  { name: "alex_stream", color: "#93EBE0", roles: ["verified"], text: "Вы только посмотрите на это!" },
  { name: "frostbite_tv", color: "#1475E1", roles: ["subscriber"], style: "fx:glacier", text: "Запишите этот момент" },
  { name: "ShadowByte", color: "#75FD46", roles: ["moderator"], tier: 2, style: "fx:aurora", text: "Всем приятного просмотра Clap" },
  { name: "zenith_pro", color: "#FF7CFF", text: "Какой раунд!" },
  { name: "solar_flare", color: "#FFD76A", roles: ["subscriber"], text: "А мы уже не верили KEKW" },
  { name: "neon_drifter", color: "#FF8FCF", style: "fx:orchid", text: "Люблю такие стримы Clap" },
  { name: "TurboNova", color: "#FF9D00", roles: ["founder"], tier: 3, style: "fx:ember", text: "Вот это реакция GIGACHAD" },
  { name: "cyber_punk", color: "#C6E56B", roles: ["og"], style: "fx:ultraviolet", text: "Красиво сыграно" }
];

let lines = CHAT; // what the next page load gets
const messageId = (i) => `00000000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`;

const ROLE_TEXT = { subscriber: "Subscriber", moderator: "Moderator", vip: "VIP", og: "OG", verified: "Verified channel", founder: "Founder" };

/** Kick's chat history answer, for the channel Kick is asking about. */
function history(chatId) {
  const start = Date.now() - lines.length * 4000;
  const messages = lines.map((line, i) => {
    const metadata = { message_ref: String(start + i * 4000) };
    if (line.reply !== undefined) {
      const to = lines.findIndex((other) => other.name === line.reply);
      metadata.original_sender = { id: 1000 + to, username: lines[to].name };
      metadata.original_message = { id: messageId(to), content: lines[to].text };
    }
    return {
      id: messageId(i),
      chat_id: chatId,
      user_id: 1000 + i,
      content: line.text,
      type: line.reply === undefined ? "message" : "reply",
      metadata: JSON.stringify(metadata),
      sender: {
        id: 1000 + i,
        slug: line.name.toLowerCase().replace(/_/g, "-"),
        username: line.name,
        identity: {
          color: line.color,
          badges: (line.roles || []).map((type) => ({ type, text: ROLE_TEXT[type], ...(type === "subscriber" ? { count: 3 } : {}) })),
          badges_v2: []
        }
      },
      created_at: new Date(start + i * 4000).toISOString(),
      thread_parent_id: null
    };
  });
  // Kick sends the newest first
  return { data: { messages: messages.reverse(), cursor: "0", pinned_message: null }, message: "OK" };
}

try {
  const worker=c.serviceWorkers()[0]||await c.waitForEvent('serviceworker');

  await new Promise(resolve=>setTimeout(resolve,700));
  await c.route(/^https?:/,r=>{
    const req=r.request(), host=new URL(req.url()).hostname;
    const path=new URL(req.url()).pathname;
    // Only the anonymous, read-only chat connection lookup may use POST.
    if(host==='web.kick.com'&&/^\/api\/v1\/realtime\/(channels\/\d+\/chat\/|auth\/)?connection$/.test(path))return r.continue();
    if (req.method()!=='GET'||req.resourceType()==='media'||!/(^|\.)(kick\.com|kick\.com\.cdn\.cloudflare\.net|7tv\.app|7tv\.io|kickcdn\.com|kickstatic\.com)$/.test(host)) return r.abort();
    return r.continue();
  });
  await worker.evaluate(
    async ({ emotes, users }) => {
      const recent = ["catJAM", "KEKW", "PogU", "Clap", "EZ", "peepoHappy"];
      const channelSet = Object.entries(emotes).map(([n, [i, w, a]]) => ({ n, i, w, h: 32, ...(a ? { a: 1 } : {}) }));
      const actual = await KickMod7tv.sets("");
      KickMod7tv.sets = async () => ({ global: actual.global, channel: channelSet, failed: { global: false, channel: false } });
      // eslint-disable-next-line no-global-assign
      badgeSync = async () => ({ users });
      await chrome.storage.local.set({
        "kickmod:lang": "ru",
        "kickmod:followCounter":true,
        "kickmod:cmdResponder":true,
        "kickmod:cmdRules":[{id:'one',trigger:'!расписание',response:'Стримы по будням в 19:00 по Москве.'}],
        "kickmod:quickPresets":[{id:'a',title:'Приветствие',message:'Всем привет! Рады вас видеть.'},{id:'b',title:'Без спойлеров',message:'Давайте без спойлеров, пожалуйста.'},{id:'c',title:'Расписание',message:'Стримы по будням в 19:00 по Москве.'}],
        "kickmod:sevenTv": true,
        "kickmod:badgeShowOthers": true,
        "kickmod:badgeShowOwn": false,
        "kickmod:modVisibility": true,
        "kickmod:welcome": "shown",
        "kickmod:chatWidth": 480,
        "kickmod:highlight": {moderator:true, vip:true, verified:true, og:true},
        "kickmod:sevenTvInput": true,
        "kickmod:altPause": true,"kickmod:chatSearch":true,"kickmod:quickButtons":true,
        // KickMod's own switch: no "Connecting to chatroom..." line
        "kickmod:hide": { connecting: true, gifterBoard: true, kicksBanner: true },
        "kickmod:7tvRecent": channelSet.filter((emote) => recent.includes(emote.n))
      });
    },
    {
      emotes: EMOTES,
      users: CHAT.filter((line) => line.tier !== undefined || line.style).map((line) => ({
        username: line.name,
        badge: line.tier !== undefined,
        tier: line.tier ?? 0,
        color: line.style || null
      }))
    }
  );

  await c.route("https://api.kickmod.dev/**", (route) => route.abort());
  // no live chat: this script is the server, speaking Kick's realtime protocol (one JSON per line)
  let socket = null;
  const timer=setInterval(()=>{socket?.send('{}')},3500);
  timer.unref();
  const rooms = new Set();
  await c.routeWebSocket(/.*/, (ws) => {

    if (!/realtime\..*kick\.com|pusher\.com/.test(ws.url())) return;
    ws.onMessage((data) => {
      String(data).split("\n").filter(Boolean).forEach((line) => {
        const request = JSON.parse(line);
        if (request.connect) {
          socket = ws;
          ws.send(JSON.stringify({ id: request.id, connect: { client: "demo", version: "5.0.0", ping: 25, pong: true } }));
        } else if (request.subscribe) {
          if (/^chatrooms?[._]\d+/.test(request.subscribe.channel)) {
            rooms.add(request.subscribe.channel);
          }
          ws.send(JSON.stringify({ id: request.id, subscribe: {} }));
        }
      });
    });
  });
  const send = (event, data) =>
    rooms.forEach((channel) =>
      socket.send(JSON.stringify({ push: { channel, pub: { data: { event: `App\\Events\\${event}`, data: JSON.stringify(data) } } } }))
    );
  let chatId,served=false;
  lines=CHAT.slice(1);
  // A signed-out channel, no external socket. Messages enter the renderer
  // through the local Playwright server in exactly the format used by Kick.
  let sent=200;
  function post(line,content,reply){
    const id=messageId(++sent);
    send('ChatMessageEvent',{id,chatroom_id:chatId,content,type:reply?'reply':'message',
      created_at:new Date().toISOString(),metadata:{message_ref:String(Date.now()),...reply},
      sender:{id:1000+lines.indexOf(line),username:line.name,slug:line.name.toLowerCase().replace(/_/g,'-'),
        identity:{color:line.color,badges:(line.roles||[]).map(type=>({type,text:ROLE_TEXT[type]}))}}});
    return id;
  }
  await c.route(/web\.kick\.com\/api\/v1\/chat\/(\d+)\/history/, (route) => {
    served = true;
    chatId = Number(/chat\/(\d+)\/history/.exec(route.request().url())[1]);
    route.fulfill({
      json: history(chatId),
      headers: { "access-control-allow-origin": "https://kick.com", "access-control-allow-credentials": "true" }
    });
  });
  const page=c.pages()[0]||await c.newPage();
  const wait=ms=>page.waitForTimeout(ms);
  const el=sel=>page.locator(sel).first();
  const list=el('#chatroom-messages');
  page.setDefaultTimeout(13000);
  const set=data=>worker.evaluate(data=>chrome.storage.local.set(data),data);
  // Intercept the extension's real submits at the editor. The anonymous
  // session cannot write to Kick, and only our local socket echoes text.
  await page.exposeFunction('resetDraft', async()=>{
    const editor=el('[data-lexical-editor]');await editor.click();await page.keyboard.press('Control+a');await page.keyboard.press('Backspace');await editor.blur();
  });
  await page.addInitScript(()=>{
    window.takes=[];
    function intercept(e){
      const editor=document.querySelector('[data-lexical-editor]');
      if(!editor)return;
      if(e.type==='click'?!e.target.closest?.('#send-message-button'):e.key!=='Enter'||!editor.contains(e.target))return;
      e.preventDefault();e.stopImmediatePropagation();
      window.takes.push({text:editor.innerText.trim(),room:document.querySelector('#channel-chatroom').innerText});
      window.resetDraft();
    }
    for(const ev of ['click','keydown'])window.addEventListener(ev,intercept,true);
  });
  await page.goto("https://kick.com/xqc",{waitUntil:'domcontentloaded',timeout:45000});
  await list.waitFor();await wait(7000);
  assert(served&&rooms.size>0);
  // Remove only Kick's native top fade before taking ANY marketing image.
  // Never cover the top of the transcript with a tinted header or mask.
  // Kick can re-apply the mask on scroll or put it on a wrapper. Clear
  // the source before sampling any frame, including the long ALT strip.
  const unmask=()=>list.evaluate(n=>{
    for(let el=n;el&&el.id!=='channel-chatroom';el=el.parentElement){
      if(el===n||getComputedStyle(el).maskImage!=='none')el.style.setProperty('mask','none','important');
      if(getComputedStyle(el).maskImage!=='none')throw Error('Masked transcript');
    }
    return getComputedStyle(n).maskImage;
  });
  // Match v1.3.0's existing hide-gifterboard CSS in the Russian client:
  // Kick now localizes this non-visible attribute, but v1.3.0 matches English.
  const board=el('#channel-chatroom button[aria-label="Развернуть лидерборд"]');
  if(await board.count())await board.evaluate(b=>b.setAttribute('aria-label','Expand leaderboard'));
  await wait(340);
  const height=712+448-(await list.evaluate(n=>n.clientHeight));
  await page.setViewportSize({width:1440,height});await wait(680);
  const clip=await el('#channel-chatroom').boundingBox();
  const raw=path=>page.screenshot({path,clip,caret:'hide'});
  await raw('qa/edge-before.png');
  assert.equal(await unmask(),'none');
  await raw('qa/edge-after.png');
  const pictures=()=>list.evaluate(async n=>Promise.all([...n.querySelectorAll('img')].map(img=>img.decode().catch(()=>{}))));
  const shot=async n=>{
    assert.equal(await unmask(),'none');
    await raw(media+n+'.png');
    console.log(n);
  };
  const measure=async locator=>{
    const {x,y,width,height}=await locator.boundingBox();
    return {x:x-clip.x,y:y-clip.y,width,height};
  };
  meta.width=clip.width;meta.height=clip.height;meta.list=await measure(list);
  console.log(meta);
  assert.deepEqual(meta.list,{x:0,y:64,width:480,height:448});
  // Local moderator session. The marker on the existing header lets the
  // v1.3.0 selector find Kick's nested toolbar. Neither hook draws UI.
  await worker.evaluate(()=>{channelCounts=async()=>({found:true,bans:7,timeouts:10})});
  await set({'kickmod:liveCounts:xqc':{bans:7,timeouts:10}});
  await page.evaluate(()=>{
    document.querySelector('#chatroom-messages [data-index]').style.setProperty('--chatroom-mod-actions-display','none');
    document.querySelector('#channel-chatroom h2').parentElement.classList.add('capture-min-h-[38px]');
  });
  await wait(2300);
  const counter=el('[data-kickmod-counter]');
  await counter.waitFor();
  const box=await counter.boundingBox();
  const rect={x:Math.floor(box.x)-6,y:Math.floor(box.y)-4,width:Math.ceil(box.width)+12,height:Math.ceil(box.height)+8};
  await page.screenshot({path:media+'counter.png',clip:rect});
  const icon=el('[data-kickmod-quick]');
  await icon.waitFor();
  meta.quick=await measure(icon);
  await set({'kickmod:sevenTvInput':false});await wait(350);
  await set({'kickmod:sevenTvInput':true});await wait(500);
  // Capture the real preference change and its effect on the same rows.
  const options=await c.newPage();
  const ext=worker.url().split('/background/')[0];
  await options.setViewportSize({width:1020,height:1010});
  await options.goto(ext+'/pages/options.html#chat-style');
  await options.locator('#nav-chat-style').evaluate(el=>el.click());
  const toggle=options.locator('#showOthersToggle');
  const pref=options.locator('label[for=showOthersToggle]');
  await toggle.waitFor();await pref.scrollIntoViewIfNeeded();
  await options.evaluate(()=>document.fonts.ready);await wait(450);
  assert(await toggle.isChecked());
  const target=await toggle.boundingBox(), bounds=await pref.boundingBox();
  const control={x:target.x-bounds.x+target.width/2,y:target.y-bounds.y+target.height/2,width:bounds.width,height:bounds.height};
  console.log('preference',control);
  for(const enabled of [false,true]){
    await toggle.setChecked(enabled);await options.mouse.move(10,10);await wait(850);
    await pref.screenshot({path:media+(enabled?'badgeOn':'badgeOff')+'.png'});
    await page.bringToFront();await wait(400);await pictures();
    await shot(enabled?'badges':'plain');
    const tiers=await list.locator('[data-km-tier]').evaluateAll(nodes=>nodes.map(n=>n.dataset.kmTier));
    console.log('tiers',tiers);
    assert.deepEqual(tiers,enabled?['0','1','2','3']:[]);
  }
  await options.close();
  await writeFile(media+'badge.js','window.BADGE = '+JSON.stringify(control)+';\n');
  if(!process.argv.includes('--badges-only')){
    await captureConversation();
  }
  async function captureConversation(){
    await pictures();await shot('chat');
    const editor=el('[data-lexical-editor]');
    await editor.blur();
    const take=async()=>{
      await page.waitForFunction(()=>window.takes.length>0,null,{timeout:5500});
      const result=await page.evaluate(()=>window.takes.splice(0).at(-1));
      console.log('intercept',result.text);
      return result;
    };
    const top=()=>list.evaluate(e=>e.scrollTop);
    const movement={};
    let prev=await top();
    const measureStep=async name=>{
      const now=await top();
      movement[name]=now-prev;
      prev=now;
      console.log(name,movement[name]);
    };
    const config=await worker.evaluate(()=>chrome.storage.local.get(['kickmod:cmdRules','kickmod:quickPresets']));
    post(lines[6],'Рассказать, чем всё кончится?');
    await wait(800);await shot('beforeQuick');await measureStep('viewer');
    await icon.hover();await wait(410);await shot('menu');
    const items=await worker.evaluate(async()=>{
      const [tab]=await chrome.tabs.query({url:"https://kick.com/*"});
      const [r]=await chrome.scripting.executeScript({target:{tabId:tab.id}, func:()=>[...chrome.dom.openOrClosedShadowRoot(document.querySelector('[data-kickmod-quick-menu]')).querySelectorAll('.item')].map(e=>[e.textContent,e.getBoundingClientRect().toJSON()])});
      return r.result;
    });
    const {x,y,width,height:ih}=items.find(([t])=>t.includes('Без спойлеров'))[1];
    meta.item={x:x-clip.x,y:y-clip.y,width,height:ih};
    await page.mouse.move(x+width/2,y+ih/2,{steps:10});await wait(190);
    await shot('menuHover');
    await page.mouse.click(x+width/2,y+ih/2);
    const quick=await take();
    const msg=config['kickmod:quickPresets'][1].message;
    assert.equal(quick.text,msg);
    await page.mouse.move(400,200);await wait(350);
    post(lines[8],quick.text);await wait(600);await shot('quickResult');
    await measureStep('warning');
    // The actual responder must select Kick's threaded reply, never its
    // @mention fallback. Echo the intercepted text on the local socket only.
    const commandId=post(lines[2],'!расписание');
    const reply=await take();
    assert.equal(reply.text,config['kickmod:cmdRules'][0].response);
    assert(reply.room.includes('Ответ пользователю '+lines[2].name),'No native reply context');
    await wait(1900);
    await shot('command');await measureStep('ask');
    post(lines[8],reply.text,{original_sender:{id:1002,username:lines[2].name},original_message:{id:commandId,content:'!расписание'}});
    await wait(750);await shot('reply');await measureStep('answer');
    assert((await list.innerText()).includes(reply.text));
    await page.mouse.move(400,200);
    meta.editor=await measure(editor);
    await editor.click();
    // Capture native editor and character counter at each keystroke.
    const phrase='Вот это да! ';
    const strips=[];
    for(const ch of phrase){
      await page.keyboard.type(ch);
      await wait(100);
      strips.push(await page.screenshot({clip:{...clip,y:clip.y+512,height:130},caret:'initial'}));
    }
    await sharp({create:{width:1200,height:325*strips.length,channels:3,background:'#0b0e0f'}})
      .composite(strips.map((input,i)=>({input,left:0,top:325*i}))).png().toFile(media+'typing.png');
    meta.phrase=phrase;
    await wait(350);await shot('draft');
    const trigger=el('.km-7tv-button');
    meta.trigger=await measure(trigger);
    await trigger.click();
    await page.mouse.move(400,250);
    const choice=el('.km-7tv-cell[aria-label="peepoHappy"]');
    await choice.waitFor();await wait(2600);
    meta.cell=await measure(choice);
    meta.panel=await measure(el('.km-7tv-panel'));
    await shot('picker');
    await choice.hover();await wait(320);
    await choice.locator('img').evaluate(img=>img.decode());
    assert((await choice.locator('img').getAttribute('src')).includes(EMOTES.peepoHappy[0]));
    await shot('choice');
    await choice.click();
    await wait(400);
    await page.mouse.move(400,250);
    await wait(300);

    if(!await editor.locator('[style*="--km-7tv"]').count()){
      await set({'kickmod:sevenTvInput':false});await wait(250);
      await set({'kickmod:sevenTvInput':true});await wait(700);
    }
    assert((await editor.innerText()).includes('peepoHappy'),'Picker did not insert the selected emote');
    assert.equal(await editor.locator('[style*="--km-7tv"]').count(),1);
    await shot('picked');
    const sendButton=el('#send-message-button');
    meta.send=await measure(sendButton);
    await sendButton.click();
    const posted=await take();
    assert.equal(posted.text,phrase+'peepoHappy');
    await page.mouse.move(400,250);await wait(550);
    await shot('empty');
    post(lines[8],posted.text);await wait(900);await pictures();
    await shot('emoteSent');await measureStep('emote');
    const last=list.locator('[data-index]').last();
    assert((await last.innerText()).includes('Вот это да!'));
    await last.locator('img[src*="'+EMOTES.peepoHappy[0]+'"]').first().evaluate(img=>img.decode());
    await last.screenshot({path:media+'emoteRow.png'});
    assert(Object.values(movement).every(n=>n>0&&n<meta.list.height),'Check the chat movement before exporting');
    meta.movement=movement;
    meta.submits={command:reply.text,quick:quick.text,emote:posted.text,thread:commandId};
    // Record the hold, receive six more messages, then release to the new
    // bottom. One tall capture supplies the scroll between the native states.
    const burst=async batch=>{
      for(const [i,text] of batch){post(lines[i],text);await wait(140)}
      await wait(480);await pictures();
    };
    await set({'kickmod:highlight':{vip:false,verified:true,og:false,moderator:true}});
    await burst([[7,'Через минуту следующий раунд'],[6,'Кто-нибудь сделал клип?'],[2,'Уже сохранила!'],[3,'Как он попал?! PogU'],
      [0,'Чат сегодня летит'],[8,'Отличное начало!'],[5,'Ну, поехали'],[1,'Это первая игра?'],[11,'Уже третья'],
      [9,'Я пропустил начало Sadge'],[4,'Пока ничья'],[12,'Тише, тише'],[3,'Осталось двое monkaS'],
      [7,'Смотри налево!'],[11,'Чуть не попали'],[6,'Как он выбрался?'],[9,'Да ладно! KEKW'],[1,'Хорош!'],[2,'Ура!']]);
    const a=await top();
    await shot('running');
    await page.keyboard.down('Alt');
    const status=el('[data-kickmod-paused]');
    await status.waitFor();await wait(200);
    meta.pill=await measure(status);
    await shot('paused');
    await burst([[4,'Какой финал!'],[10,'В клипы!'],[2,'Вы это видели?'],[11,'Ещё раз!'],[8,'Красота!'],[9,'Вот это матч!']]);
    const b=await top();
    await page.keyboard.up('Alt');
    await status.waitFor({state:'hidden'});await wait(620);
    const d=await top();
    console.log('scroll',a,b,d);
    assert(Math.abs(a-b)<2&&d>b+100&&d-b<360);
    await shot('released');
    await page.mouse.move(400,200);
    const extra=432;
    await page.setViewportSize({width:1440,height:height+extra});
    await wait(900);await page.mouse.move(450,240);await pictures();
    await list.evaluate(e=>e.scrollTop=e.scrollHeight);
    await wait(450);
    assert.equal(await unmask(),'none');
    await page.screenshot({path:media+'tape.png',clip:await list.boundingBox(),caret:'hide'});
    meta.travel={extra,resume:Math.round(d-b),before:a,held:b,after:d};
    await writeFile(media+'shots.js','window.SHOTS = '+JSON.stringify(meta,null,2)+';\n');
  }
} finally { await c.close() }
