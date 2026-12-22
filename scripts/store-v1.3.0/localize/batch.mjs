import {ids} from './project.mjs';
import {spawn} from 'node:child_process';
import {createWriteStream} from 'node:fs';
const [script,jobs,task,...args]=process.argv.slice(2);
const work=args.length?args:ids.filter(i=>i!=='ru');
const bad=[];
async function run(){
 while(work.length){
  const id=work.shift();
  const log=createWriteStream('qa/'+id+'-'+task+'.log');
  const p=spawn(process.execPath,[script+'.mjs',id,task],{windowsHide:true,stdio:['ignore','pipe','pipe']});
  p.stdout.pipe(log,{end:false});p.stderr.pipe(log,{end:false});
  const code=await new Promise(r=>p.on('close',r));log.end();
  console.log(new Date().toISOString(),task,id,code);
  if(code)bad.push(id);
 }
}
await Promise.all(Array.from({length:+jobs},run));
if(bad.length){console.error(bad);process.exitCode=1}
