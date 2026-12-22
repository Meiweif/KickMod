import '../../../lib/languages.js';
import '../../../content/kick-i18n.js';
import {readFileSync,readdirSync,mkdirSync,writeFileSync,copyFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
process.chdir(fileURLToPath(new URL('.',import.meta.url)));
export const read=file=>readFileSync(file,'utf8').replace(/\r/g,'');
export const hash=file=>createHash('sha256').update(readFileSync(file)).digest('hex');
export const master='../ru/out/KickMod-v1.3.0-ru.mp4';
assert.equal(hash(master),'09319cf19b53079dbe017fbdf2c4324bbd68c91af36258cebd6722e68ba3ddd3');
export const out='../KICKMOD_PROMOTIONAL_ASSETS';
export const langs=Object.fromEntries(KickModLang.LANGUAGES.map(l=>[l.code==='zh'?'zh_CN':l.code,l]));
export const ids=Object.keys(langs);
assert.deepEqual([...ids].sort(),readdirSync('../../../_locales').sort());
assert.equal(JSON.parse(read('../../../manifest.json')).version,'1.3.0');
const english=Object.keys(JSON.parse(read('../../../_locales/en/messages.json')));
export const locales=ids.map(id=>{
 const keys=JSON.parse(read('../../../_locales/'+id+'/messages.json'));
 const lang=langs[id].code;
 return {id,...langs[id],messages:Object.keys(keys).length,missing:english.filter(k=>!keys[k]?.message),
  terms:Object.fromEntries(['counts','paused','stvTabEmotes','stvSearch','viewersWord','speed'].map(k=>[k,KickModText.get(lang,k,{b:7,m:10})]))};
});
mkdirSync('qa',{recursive:true});
writeFileSync('qa/locales.json',JSON.stringify(locales,null,2));
export function setup(id){
 assert(langs[id]);
 const work=resolve('work',id);
 mkdirSync(work+'/media',{recursive:true});mkdirSync(work+'/qa',{recursive:true});
 for(const file of ['silk.png','gsap.min.js','icon.png','type.js','chrome.svg','scout.png','mod.png','hyper.png','godmode.png','sun.png','sky.png','ranges.png','pines.png'])
   copyFileSync('../ru/media/'+file,work+'/media/'+file);
 return work;
}
export function localScript(id,name){
 const {code,locale}=langs[id];
 return read('../ru/'+name+'.mjs')
  .replaceAll("../../../","../../../../../").replaceAll("'../../..'","'../../../../..'")
  .replaceAll("'../../promo-banners/","'../../../../promo-banners/")
  .replaceAll("'../media/gsap.min.js'","'../../../ru/media/gsap.min.js'")
  .replaceAll('ru-RU',locale).replaceAll('"ru"',JSON.stringify(code)).replaceAll("'ru'","'"+code+"'");
}
