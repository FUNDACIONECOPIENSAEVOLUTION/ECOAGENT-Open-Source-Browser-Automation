// SPDX-License-Identifier: MIT
import {execFile} from 'node:child_process';
import {isAbsolute} from 'node:path';
import {performance} from 'node:perf_hooks';
const MAX=131072;
export const jsScores=(words,items)=>items.map(s=>words.reduce((n,w)=>n+Number(s.includes(w)),0));
export function encodeFrame(words,items){
 if(words.length>12||items.length>10000)return null;
 const chunks=[];let size=0;
 function number(n){const b=Buffer.alloc(4);b.writeUInt32BE(n);chunks.push(b);size+=4}
 for(const group of [words,items]){
  number(group.length);
  for(const s of group){const b=Buffer.from(s,'utf8');if(b.toString('utf8')!==s)return null;number(b.length);chunks.push(b);size+=b.length;if(size>MAX)return null}
 }
 return Buffer.concat(chunks,size);
}
function runNative(path,frame){
 return new Promise((resolve,reject)=>{
  const env=Object.fromEntries(['SystemRoot','SYSTEMROOT','WINDIR'].filter(k=>process.env[k]).map(k=>[k,process.env[k]]));
  const child=execFile(path,[],{env,encoding:'buffer',timeout:1000,maxBuffer:16384,windowsHide:true},(err,stdout)=>err?reject(err):resolve(stdout));
  child.stdin.on('error',()=>{});child.stdin.end(frame);
 });
}
// Operator opt-in only; never accept executable paths from web pages or MCP clients.
export async function rankCandidates(words,items,{path=process.env.ECOAGENT_NATIVE_CORE,run=runNative}={}){
 const start=performance.now();
 const finish=(scores,engine)=>({scores,engine,ms:Math.round((performance.now()-start)*100)/100});
 if(path&&isAbsolute(path)&&words.length&&items.length){
  const frame=encodeFrame(words,items);
  if(frame)try{
   const result=await run(path,frame);
   if(Buffer.isBuffer(result)&&result.length===items.length&&result.every(n=>n<=words.length))return finish([...result],'rust');
  }catch{/* pure local computation only; no browser requests retried */}
  return finish(jsScores(words,items),'js-fallback');
 }
 return finish(jsScores(words,items),'js');
}
