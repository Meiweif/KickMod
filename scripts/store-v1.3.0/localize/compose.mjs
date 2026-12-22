// Localized working copies are disposable. No writes in ru/ or the extension.
import {read,setup,langs,out,master,hash} from './project.mjs';
import {copy} from './copy.mjs';
import {chat} from './lines.mjs';
import {prepareRow} from '../ru/prepare.mjs';
import {writeFileSync,copyFileSync,mkdirSync,existsSync} from 'node:fs';
import {resolve} from 'node:path';
import sharp from 'sharp';
import assert from 'node:assert/strict';

export async function compose(id){
 const ru=id==='ru',dest=resolve(out,id),work=setup(id);
 const write=(file,s)=>writeFileSync(work+'/'+file,s);
 const cfg=langs[id], words=copy[id];
 mkdirSync(dest+'/banners',{recursive:true});
 mkdirSync(dest+'/tiles',{recursive:true});
 for(const [name,target] of [['06-kickmod-small-440x280','small-440x280'],['07-kickmod-marquee-1400x560','marquee-1400x560']])
   copyFileSync('../ru/out/'+name+'.png',dest+'/tiles/'+target+'.png');
 const data=key=>JSON.parse(read((ru?'../ru':work)+'/media/'+key+'.js').replace(/^window\.\w+\s*=\s*/,'').replace(/;\s*$/,''));
 const shots=data('shots'),stats=data('stats'),viewer=data('viewer');
 const template=read('../ru/index.html').replace('src="media/emoteRow.png"','src="media/emoteRowFilm.png"');
 assert.equal(shots.travel.resume,192);
 assert.equal(shots.movement.emote,32);
 assert.equal(viewer.recording.speed,1.5);
 assert.equal(viewer.recording.to,6);
 assert.equal(shots.height,642);
 if(ru){
  write('index.html',template.replace('<head>','<head><base href="../../../ru/">'));
  const player=dest+'/promotional-video.mp4';
  if(!existsSync(player))copyFileSync(master,player);
  assert.equal(hash(player),hash(master));
  return;
 }
 assert.equal(shots.submits.emote,chat[id][23]+' peepoHappy');
 assert.equal(shots.phrase,chat[id][23]+' ');
 const dir=process.cwd();
 try{process.chdir(work);await prepareRow()}finally{process.chdir(dir)}
 const style=read('../ru/store.css');
 const {width:counter}=await sharp(work+'/media/counter.png').metadata();
 const latin=read('../../../website/fonts/fonts.css').match(/@font-face\s*{[^}]+}/g)
   .filter(f=>f.includes('-latin-ext.woff2')).join('\n').replaceAll('url(./','url(../../../../../website/fonts/');
 const rules=read('language.css');
 write('store.css',[style,latin,rules,'#stats .picture{aspect-ratio:'+stats.width+' / '+stats.height+'} .counter img{width:'+Math.min(402,Math.round(260*counter/538))+'px}'].join('\n'));
 const heads=[words.hero,words.hero,words.stats,words.picker,words.pause,words.watch,words.badges];
 const captions=[words.lead,words.numbers,words.choose,words.read,...words.steps,words.styles];
 let hn=0,pn=0,tier=0;
 const esc=t=>t.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
 const text=t=>esc(t).replace(/\*([^*]+)\*/g,'<strong>$1</strong>').replaceAll('|','<br>');
 const headline=t=>t.split('|').map((s,i,a)=>'<span>'+text(s)+(i===a.length-1?'<i></i>':'')+'</span>').join(' ');
 // The exported surface is the fixed film or the requested still. No editing controls in either.
 let html=template.replace('lang="ru"','lang="'+cfg.locale+'"'+(cfg.rtl?' dir="rtl"':''))
  .replace('<title>KICKMOD · Все для чата и модерации на Kick','<title>KICKMOD · '+text(words.hero.replaceAll('*','').replaceAll('|',' ')))
  .replace(/(<h1[^>]*>)<span>.*?<\/h1>/g,(_,tag)=>tag+headline(heads[hn++])+'</h1>')
  .replace(/<p>.*?<\/p>/g,()=>'<p>'+text(captions[pn++])+'</p>')
  .replace(/<ul>.*?<\/ul>/,'<ul>'+words.points.map(s=>'<li>'+text(s)+'</li>').join('')+'</ul>')
  .replace('На странице канала',words.channel)
  .replace('Время на каналах Kick',words.tiers[0])
  .replace(/(<li><img [^>]+>).*?<\/li>/g,(_,tag)=>tag+words.tiers[++tier]+'</li>')
  .replace('Установить в Chrome',words.install)
  .replace('height="3900"','height="'+325*shots.phrase.length+'"')
  .replaceAll('alt="Вот это да! Смайл 7TV в отправленном сообщении"', 'alt="'+esc(chat[id][23])+' peepoHappy"')
  .replace(/alt="[^"]*[а-яА-ЯёЁ][^"]*"/g,'alt=""')
  .replace('src="media/beat.m4a"','src="../../../ru/media/beat.m4a"')
  .replace('<script src="motion.js"></script>','<script src="../../fit.js"></script><script src="motion.js"></script>');
 assert.deepEqual([hn,pn,tier],[7,9,4]);
 write('index.html',html);
 // Keep every GSAP label, easing, click and frame. Distribute native input states
 // over the same 0.99-second window for localized messages of different lengths.
 let motion=read('../ru/motion.js')
   .replace("  if(typed.length!==SHOTS.phrase.length)throw Error('Refresh the typing cadence');",
    "  const delays=Array.from(SHOTS.phrase,(_,i)=>{const a=i*(typed.length-1)/(SHOTS.phrase.length-1),k=Math.floor(a);return typed[k]+(a-k)*((typed[k+1]??typed[k])-typed[k])});")
   .replace('  typed.forEach','  delays.forEach')
   .replace('  if(banner)return decoded;','  await decoded; await fitCopy(); if(banner)return decoded;')
   .replace('box.x-104','box.x'+(cfg.rtl?'+104':'-104'));
 write('motion.js',motion);
}
