// SPDX-License-Identifier: MIT
// Synthetic benchmark only; never imported by MCP or production.
import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {isAbsolute} from 'node:path';
import {performance} from 'node:perf_hooks';
import {encodeFrame,jsScores} from '../native-score.mjs';

const binary=process.env.ECOAGENT_NATIVE_CORE;
test('persistent native parity and latency', {skip:!binary,timeout:30000}, async()=>{
 assert.ok(isAbsolute(binary));
 const env=Object.fromEntries(['SystemRoot','SYSTEMROOT','WINDIR'].filter(k=>process.env[k]).map(k=>[k,process.env[k]]));
 const child=spawn(binary,['--benchmark-stream'],{env,windowsHide:true,shell:false,stdio:['pipe','pipe','ignore']});
 let pending=null,buffer=Buffer.alloc(0),failure=null;
 function fail(){failure=Error('stream worker failed');if(pending){const p=pending;pending=null;clearTimeout(p.timer);p.reject(failure)}if(child.exitCode===null&&child.signalCode===null)child.kill('SIGKILL')}
 child.on('error',fail);child.stdin.on('error',fail);
 const closed=new Promise(resolve=>child.once('close',(code)=>{if(pending||code!==0)fail();resolve(code)}));
 child.stdout.on('data',chunk=>{
  if(!pending||buffer.length+chunk.length>10004){fail();return}
  buffer=Buffer.concat([buffer,chunk]);
  if(buffer.length<4)return;
  const n=buffer.readUInt32BE(0);
  if(n!==pending.count||buffer.length>n+4){fail();return}
  if(buffer.length===n+4){const p=pending;pending=null;clearTimeout(p.timer);const scores=[...buffer.subarray(4)];buffer=Buffer.alloc(0);p.resolve(scores)}
 });
 function request(words,items){
  assert.ok(!pending&&!failure);
  const frame=encodeFrame(words,items);assert.ok(frame);
  const header=Buffer.alloc(4);header.writeUInt32BE(frame.length);
  return new Promise((resolve,reject)=>{
   pending={resolve,reject,count:items.length,timer:setTimeout(fail,1000)};
   child.stdin.write(Buffer.concat([header,frame]));
  });
 }
 const percentile=(values,p)=>[...values].sort((a,b)=>a-b)[Math.ceil(values.length*p)-1];
 try{
  const words=['café','funding','café'];
  await request(words,['warmup']);
  for(const count of [10,1500,5000]){
   const items=Array.from({length:count},(_,i)=>i%3===0?'funding café '+i:'other '+i);
   const js=[],rust=[];
   for(let i=0;i<20;i++){
    let t=performance.now();const expected=jsScores(words,items);js.push(performance.now()-t);
    t=performance.now();const actual=await request(words,items);rust.push(performance.now()-t);
    assert.deepEqual(actual,expected);
   }
   console.log(JSON.stringify({synthetic:true,count,iterations:20,jsP50:percentile(js,.5),jsP95:percentile(js,.95),rustP50:percentile(rust,.5),rustP95:percentile(rust,.95)}));
  }
  child.stdin.end();assert.equal(await closed,0);assert.equal(failure,null);
 }finally{if(child.exitCode===null&&child.signalCode===null)child.kill('SIGKILL');await closed}
});
