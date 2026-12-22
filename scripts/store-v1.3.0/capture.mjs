/* Capture original KickMod surfaces, never rebuild their UI. Run from this directory.
 * Each run uses a temporary Chromium profile and intercepts chat traffic. */
import { chromium } from 'playwright';
import { readFile, writeFile, mkdir, copyFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';

process.chdir(fileURLToPath(new URL('.', import.meta.url)));
const root = resolve('../..');
const media = 'media/';
const website = '../../website/';
const read = f => readFile(f, 'utf8');
const meta = {version: JSON.parse(await read('../../manifest.json')).version};
assert.equal(meta.version, '1.3.0', 'Check the release before refreshing the store captures');
await mkdir(media, {recursive:true});
// Register the exact Latin files from memory before layout. Local file
// previews then use the same type metrics on their very first paint.
const faces=(await read(website+'fonts/fonts.css')).match(/@font-face\s*{[^}]+}/g);
const type=[];
for(const family of ['unbounded','onest','jetbrains-mono']){
  const file=family+'-latin.woff2';
  const bytes=await readFile(website+'fonts/'+file);
  const css=faces.find(face=>face.includes('./'+file));
  const name=css.match(/font-family: '([^']+)'/)[1];
  const weight=css.match(/font-weight: ([\d ]+)/)[1];
  type.push(`document.fonts.add(new FontFace('${name}',Uint8Array.from(atob('${bytes.toString('base64')}'),c=>c.charCodeAt(0)),{weight:'${weight}'}));`);
  await copyFile(website+'fonts/'+family+'-OFL.txt',media+family+'-OFL.txt');
}
await writeFile(media+'type.js',type.join('\n'));
if(process.argv.includes('--fonts'))process.exit(0);
await copyFile(website+'icon128.png', media+'icon.png');
await copyFile('node_modules/gsap/dist/gsap.min.js', media+'gsap.min.js');
const icon = (await read(website+'index.html')).match(/<svg class="emote"[\s\S]+?<\/svg>/)[0];
await writeFile(media+'emote.svg',icon.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ').replace('currentColor','#53fc18'));
const chromeIcon=(await read(website+'index.html')).match(/data-link="chrome"[^>]*>(<svg[\s\S]+?<\/svg>)/)[1];
await writeFile(media+'chrome.svg',chromeIcon);
const c = await chromium.launchPersistentContext('', {
  headless:true, channel:'chromium', reducedMotion:'reduce', deviceScaleFactor:2.5,
  locale:'en-US',timezoneId:'UTC', viewport:{width:1440,height:712},
  args:['--disable-extensions-except='+root,'--load-extension='+root,'--mute-audio','--disable-background-networking','--enable-unsafe-swiftshader']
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
  { name: "night_crawler", color: "#BC66FF", roles: ["subscriber"], text: "this round is insane PogU" },
  { name: "pixel_nomad", color: "#FFD899", roles: ["subscriber"], tier: 0, style: "#7df9c2", text: "already clipped that EZ" },
  { name: "luna_plays", color: "#FF9D00", roles: ["subscriber"], text: "catJAM catJAM this song" },
  { name: "Kira_99", color: "#FBCFD8", text: "first time here, hi chat peepoHappy" },
  { name: "dusk_walker", color: "#B9D6F6", text: "1v4?? no shot monkaS" },
  { name: "VortexGG", color: "#31D6C2", roles: ["vip"], tier: 1, style: "fx:tide", text: "he's got this, trust Clap" },
  { name: "skyline_77", color: "#72ACFF", text: "BEHIND YOU Pepega" },
  { name: "alex_stream", color: "#93EBE0", roles: ["verified"], text: "OMEGALUL he turned around", reply: "skyline_77" },
  { name: "frostbite_tv", color: "#1475E1", roles: ["subscriber"], style: "fx:glacier", text: "clip it clip it clip it" },
  { name: "ShadowByte", color: "#75FD46", roles: ["moderator"], tier: 2, style: "fx:aurora", text: "enjoy the clutch everyone Clap" },
  { name: "zenith_pro", color: "#FF7CFF", text: "W W W" },
  { name: "solar_flare", color: "#FFD76A", roles: ["subscriber"], text: "you said it was over KEKW" },
  { name: "neon_drifter", color: "#FF8FCF", style: "fx:orchid", text: "love this stream Clap" },
  { name: "TurboNova", color: "#FF9D00", roles: ["founder"], tier: 3, style: "fx:ember", text: "THAT FLICK GIGACHAD" },
  { name: "cyber_punk", color: "#C6E56B", roles: ["og"], style: "fx:ultraviolet", text: "GG @TurboNova W" }
];

// A local demo message for the moderation feed.
const SPAM = { name: "promo_guy77", color: "#DEB2FF", text: "FREE SKINS!! check my profile now" };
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
        "kickmod:lang": "en",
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
  lines=CHAT.slice(2);
  // A signed-out channel, no external socket. Messages enter the renderer
  // through the local Playwright server in exactly the format used by Kick.
  let sent=200;
  function post(line,content){
    const id=messageId(++sent);
    send('ChatMessageEvent',{id,chatroom_id:chatId,content,type:'message',
      created_at:new Date().toISOString(),metadata:{message_ref:String(Date.now())},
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
  await page.goto("https://kick.com/xqc",{waitUntil:'domcontentloaded',timeout:45000});
  await list.getByText('cyber_punk',{exact:true}).first().waitFor();
  await el('.km-emote').waitFor();
  for (const label of [/reject/i,/decline/i,/necessary/i]) {
    const button=page.getByRole('button',{name:label}).first();
    if(await button.isVisible())await button.click({timeout:1500}).catch(()=>{});
  }
  await page.mouse.move(400,250);
  const pictures=()=>page.waitForFunction(()=>[...document.querySelectorAll('#chatroom-messages img')].every(i=>i.complete&&i.naturalWidth));
  await pictures();await wait(4400);
  assert(rooms.size&&served,'Staged history and chat server must both be ready');
  const clip=await el('#channel-chatroom').boundingBox();
  assert.equal(clip.width,480);
  assert.equal(clip.height,632);
  // Keep the original pixels only where the intermediate states change.
  // All complete banner states stay full-size. Coordinates in CSS pixels.
  const bands={draft:[502,130],one:[462,170],suggest:[462,170],match:[462,170],modrole:[308,36],clip:[278,32]};
  const shot=async n=>{
    assert.equal(await el('[data-kickmod-welcome]').count(),0);
    assert(!/connection to chat failed/i.test(await el('#channel-chatroom').innerText()),'Chat failed to connect');
    const [offset,height]=bands[n]||[0,clip.height];
    await page.screenshot({path:media+n+'.png',clip:{...clip,y:clip.y+offset,height},caret:'hide'});
    console.log(n);
  };
  const measure=async locator=>{
    const {x,y,width,height}=await locator.boundingBox();
    return {x:x-clip.x,y:y-clip.y,width,height};
  };
  meta.width=clip.width;meta.height=clip.height;
  meta.list=await measure(list);
  assert.deepEqual(meta.list,{x:0,y:64,width:480,height:438},'Check framing against the latest Kick layout');
  const roles={vip:true,verified:true,og:true,moderator:true};
  await set({'kickmod:sevenTvInput':false,'kickmod:highlight':{vip:false,verified:false,og:false,moderator:false},'kickmod:hlColor':'#53fc18'});
  await wait(350);await set({'kickmod:sevenTvInput':true});
  await wait(350);
  await shot('plain');
  await set({'kickmod:hlKeywords':'clip*'});
  await el('[data-km-kw]').waitFor();await shot('clip');
  await set({'kickmod:hlKeywords':'clip*,stream'});
  await wait(370);await shot('words');
  await set({'kickmod:hlKeywords':'','kickmod:highlight':{moderator:true}});
  await wait(840);await shot('modrole');
  await set({'kickmod:highlight':roles});
  await wait(850);await shot('chat');

  const editor=el('[data-lexical-editor]');
  meta.editor=await measure(editor);
  await editor.click();
  await page.keyboard.type('GG ',{delay:80});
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
  await page.keyboard.press('End');
  for(const [suffix,keys] of [['one',' c'],['suggest','at'],['match','JA'],['hero','M ']]){
    await page.keyboard.type(keys,{delay:65});await wait(350);await shot(suffix);
  }
  await page.keyboard.press('Escape');
  assert.equal(await editor.locator('[style*="--km-7tv"]').count(),2);
  await editor.fill('');await wait(260);
  await editor.blur();
  await page.mouse.move(400,250);
  await wait(350);
  assert.equal((await editor.innerText()).trim(),'');
  await set({'kickmod:highlight':{moderator:true}});
  await wait(890);await shot('beforefeed');
  const spamId=post(SPAM,SPAM.text);
  await wait(550);await shot('spam');
  send('MessageDeletedEvent',{id:'demo-delete',message:{id:spamId},aiModerated:false,violatedRules:[]});
  await el('[data-km-deleted]').waitFor();await wait(300);await shot('deleted');
  const person=(username,id)=>({id,username,slug:username.replace(/_/g,'-')});
  const mod=person('mod_helper',2);
  send('UserBannedEvent',{id:'demo-timeout',user:person(SPAM.name,999),banned_by:mod,permanent:false,duration:10,expires_at:new Date(Date.now()+600000).toISOString()});
  await wait(850);await shot('timeout');
  send('UserBannedEvent',{id:'demo-ban',user:person('spam_bot_404',11),banned_by:mod,permanent:true});
  await wait(850);await shot('banned');
  send('UserUnbannedEvent',{id:'demo-unban',user:person('sleepy_otter',13),unbanned_by:mod,permanent:true});
  await page.waitForFunction(()=>document.documentElement.getAttribute('data-km-modlog-status')==='unban: written');
  await wait(850);await shot('feed');

  // Record the hold, receive six more messages, then release to the new
  // bottom. One tall capture supplies the scroll between the native states.
  const burst=async batch=>{
    for(const [i,text] of batch){post(lines[i],text);await wait(140)}
    await wait(480);await pictures();
  };
  await set({'kickmod:highlight':{vip:false,verified:true,og:false,moderator:true}});
  await burst([[7,'Next round starts in a minute'],[6,'Did anyone get that clip?'],[2,'saved it!'],[3,'that last shot PogU'],
    [0,'chat is flying tonight'],[8,'Clap Clap'],[5,'Here we go again'],[1,'first match today?'],[11,'round three'],
    [9,'I missed the start Sadge'],[4,'this is so close'],[12,'hold on'],[3,'two left monkaS'],
    [7,'Watch the left side'],[11,'that was close'],[6,'How did he get out?'],[9,'no way KEKW'],[1,'GG'],[8,'W']]);
  const top=()=>list.evaluate(e=>e.scrollTop);
  const a=await top();
  await shot('running');
  await page.keyboard.down('Alt');
  const status=el('[data-kickmod-paused]');
  await status.waitFor();await wait(200);
  meta.pill=await measure(status);
  await shot('paused');
  await burst([[4,'what a finish'],[10,'clip that!'],[2,'did you see that?'],[11,'again again'],[8,'POGGERS'],[9,'GG chat']]);
  const b=await top();
  await page.keyboard.up('Alt');
  await status.waitFor({state:'hidden'});await wait(620);
  const d=await top();
  console.log('scroll',a,b,d);
  assert(Math.abs(a-b)<2&&d>b+100&&d-b<360);
  await shot('released');
  const extra=432;
  await page.setViewportSize({width:1440,height:712+extra});
  await wait(900);await pictures();
  await list.evaluate(e=>e.scrollTop=e.scrollHeight);
  await wait(450);
  await page.screenshot({path:media+'tape.png',clip:await list.boundingBox(),caret:'hide'});
  meta.travel={extra,resume:Math.round(d-b)};
  await writeFile(media+'shots.js','window.SHOTS = '+JSON.stringify(meta,null,2)+';\n');
} finally { await c.close() }
