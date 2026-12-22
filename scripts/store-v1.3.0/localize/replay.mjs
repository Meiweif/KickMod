// Play the delivered file through the same browser and audio analyser as the approved cut.
import {read,out,langs} from './project.mjs';
import {writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const id=process.argv[2];assert(langs[id]);
const src=read('../ru/playback.mjs')
 .replace('out/KickMod-v1.3.0-ru.mp4','../../'+out+'/'+id+'/promotional-video.mp4');
const file='work/'+id+'/replay.mjs';
writeFileSync(file,src);
process.argv.push('--movie');
await import(pathToFileURL(file));
