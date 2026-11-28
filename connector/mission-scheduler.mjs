// Scheduling only: executors must independently enforce operation and identity permissions.
import {availableParallelism,freemem} from 'node:os';
export function resourceCapacity({cpu=availableParallelism(),freeBytes=freemem(),reserveBytes=1024**3,bytesPerTask=512*1024**2,requested=100}={}){
 if(![cpu,freeBytes,reserveBytes,bytesPerTask,requested].every(Number.isFinite)||cpu<1||freeBytes<0||reserveBytes<0||bytesPerTask<=0||requested<1)throw Error('Invalid resource estimate');
 return Math.max(0,Math.min(Math.floor(requested),Math.floor(cpu),Math.floor((freeBytes-reserveBytes)/bytesPerTask)));
}
export function createMissionScheduler({capacity=()=>resourceCapacity(),limit=1000}={}){
 const tasks=new Map();let stopped=false,pumping=false;
 const snapshot=()=>({stopped,items:[...tasks.values()].map(t=>({...t}))});
 function add(items){
  if(stopped||!Array.isArray(items)||!items.length||tasks.size+items.length>limit)throw Error('Queue unavailable');
  const ids=new Set();for(const x of items){if(!x||typeof x.id!=='string'||!x.id.trim()||x.id.length>160||tasks.has(x.id)||ids.has(x.id)||typeof x.identity!=='string'||!x.identity.trim()||x.identity.length>160)throw Error('Invalid or duplicate task');ids.add(x.id)}
  for(const x of items)tasks.set(x.id,{id:x.id,identity:x.identity,state:'queued'});return snapshot();
 }
 async function pump(execute){
  if(stopped||pumping)return snapshot();pumping=true;
  const active=new Set();
  try{
   while(!stopped){
    const slots=capacity();if(!Number.isSafeInteger(slots)||slots<0)throw Error('Invalid capacity');
    while(!stopped&&active.size<slots){
     const t=[...tasks.values()].find(x=>x.state==='queued');if(!t)break;t.state='running';
     const work=Promise.resolve().then(()=>execute({id:t.id,identity:t.identity})).then(result=>{
      const state=result?.state;
      t.state=['completed','blocked','failed'].includes(state)?state:'failed';
      if(t.state==='completed'&&result.verified!==true)t.state='unverified';
      t.reason=t.state==='blocked'&&['captcha','authentication','identity','review','rate_limit'].includes(result.reason)?result.reason:undefined;
     },()=>{t.state='failed'}).finally(()=>active.delete(work));
     active.add(work);
    }
    if(!active.size)break;await Promise.race(active);
   }
  }finally{await Promise.allSettled(active);pumping=false}
  return snapshot();
 }
 return {add,pump,snapshot,stop(){stopped=true;return snapshot()},resumeBlocked(id){const t=tasks.get(id);if(stopped||!t||t.state!=='blocked')throw Error('Task not resumable');t.state='queued';delete t.reason;return snapshot()}};
}
