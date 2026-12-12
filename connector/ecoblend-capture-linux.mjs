// Explicitly authorized, bounded Linux capture mission. No generic local URL or command input.
import {open,mkdir,rename,unlink} from 'node:fs/promises';
import {constants} from 'node:fs';
import {spawn} from 'node:child_process';
import {randomBytes} from 'node:crypto';
import {join,resolve} from 'node:path';
import {homedir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {authorize,revoke} from './ecoblend-shared-review-linux.mjs';
const TTL=20*60*1000, LIMIT=3;
const JOB=/^job-[A-Za-z0-9_-]{1,120}$/;
const base=()=>join(homedir(),'.local/state/ecoblend/reviews');
const permitPath=root=>join(root,'.ecoagent-capture-permit.json');
const lockPath=root=>join(root,'.ecoagent-capture-lock');
async function readPermit(root,now){
 const fd=await open(permitPath(root),constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
 try{
  const st=await fd.stat();
  if(!st.isFile()||st.size>4096||st.size<1)throw Error('Invalid permit');
  const p=JSON.parse(await fd.readFile('utf8'));
  if(!p||typeof p.job!=='string'||!JOB.test(p.job)||typeof p.nonce!=='string'||!/^[0-9a-f]{32}$/.test(p.nonce)||!Number.isSafeInteger(p.issued)||p.expires!==p.issued+TTL||now<p.issued||now>=p.expires||!Number.isSafeInteger(p.remaining)||p.remaining<0||p.remaining>LIMIT)throw Error('Invalid or expired capture permit');
  return p;
 }finally{await fd.close()}
}
async function writePermit(root,p){
 const tmp=join(root,'.capture-'+randomBytes(12).toString('hex'));
 const fd=await open(tmp,'wx',0o600);
 try{await fd.writeFile(JSON.stringify(p));await fd.close();await rename(tmp,permitPath(root))}
 finally{await fd.close().catch(()=>{});await unlink(tmp).catch(()=>{})}
}
async function withLock(root,fn){
 let lock;
 try{lock=await open(lockPath(root),'wx',0o600)}catch(e){if(e.code==='EEXIST')throw Error('Capture operation active or interrupted; no permission changed');throw e}
 try{return await fn()}finally{await lock.close();await unlink(lockPath(root)).catch(()=>{})}
}
export async function grantProject(job,{root=base(),now=Date.now()}={}){
 if(typeof job!=='string'||!JOB.test(job))throw Error('Invalid project ID');
 await mkdir(root,{recursive:true,mode:0o700});
 return withLock(root,async()=>{
  await revoke(root);
  const p={job,nonce:randomBytes(16).toString('hex'),issued:now,expires:now+TTL,remaining:LIMIT};
  await writePermit(root,p);
  return {job,expires:p.expires,remaining:p.remaining};
 });
}
export async function revokeProject(root=base()){
 // Serialize grant, capture and revoke. Never silently claim revocation while a capture is in progress.
 await mkdir(root,{recursive:true,mode:0o700});
 return withLock(root,async()=>{
  await unlink(permitPath(root)).catch(e=>{if(e.code!=='ENOENT')throw e});
  await revoke(root);
 });
}
export async function captureStatus({root=base(),now=Date.now()}={}){
 try{const p=await readPermit(root,now);return {authorized:true,job:p.job,expires:p.expires,remaining:p.remaining}}
 catch{return {authorized:false}}
}
export function captureId(stdout){
 const matches=[...stdout.matchAll(/^Capturas locales: (job-[\w-]+) \d+ mallas .*\/(review-[\w-]{1,64})\r?$/gm)];
 if(matches.length!==1)throw Error('No unique completed capture');
 return {job:matches[0][1],id:matches[0][2]};
}
async function runCapture(job){
 const home=homedir(),cwd=join(home,'EcoBlendStudio','creador-3d-online','direct');
 // Fixed installed capture script; reuses live 8788, never launches a new HTTP server.
 const env={...Object.fromEntries(['HOME','PATH','XDG_CACHE_HOME','XDG_RUNTIME_DIR','DISPLAY','WAYLAND_DISPLAY'].filter(k=>process.env[k]).map(k=>[k,process.env[k]])),ECOBLEND_REVIEW_JOB:job,PLAYWRIGHT_BROWSERS_PATH:join(home,'.cache/ecoagent/browsers'),LIBGL_ALWAYS_SOFTWARE:'1',DRI_PRIME:'0'};
 return new Promise((resolve,reject)=>{
  const child=spawn(process.execPath,[join(cwd,'ecoagent_views_linux.mjs')],{cwd,env,detached:true,stdio:['ignore','pipe','ignore']});
  let out='',done=false;
  function stop(){if(child.pid)try{process.kill(-child.pid,'SIGKILL')}catch{}}
  const timer=setTimeout(()=>{stop();finish(Error('Capture timeout'))},90000);
  function finish(err,value){if(done)return;done=true;clearTimeout(timer);err?reject(err):resolve(value)}
  child.stdout.on('data',c=>{out+=c.toString();if(out.length>32768){stop();finish(Error('Capture output too large'))}});
  child.on('error',e=>finish(e));
  child.on('close',code=>code===0?finish(null,out):finish(Error('Local capture failed')));
 });
}
export async function captureProject(job,{root=base(),clock=Date.now,run=runCapture}={}){
 if(typeof job!=='string'||!JOB.test(job))throw Error('Invalid project');
 return withLock(root,async()=>{
  const p=await readPermit(root,clock());
  if(p.job!==job||!p.remaining)throw Error('Project not authorized or capture budget exhausted');
  // Consume even on failures. Revocation is checked before returning any result.
  const next={...p,remaining:p.remaining-1};
  await writePermit(root,next);
  const {id,job:captured}=captureId(await run(job));
  if(captured!==job)throw Error('Capture project mismatch');
  const active=await readPermit(root,clock());
  if(active.nonce!==p.nonce||active.remaining!==next.remaining)throw Error('Authorization changed');
  const meta=await authorize(id,{root,now:p.issued,expectedJob:job});
  try{
   const current=await readPermit(root,clock());
   if(current.nonce!==p.nonce)throw Error('Authorization changed');
  }catch(e){await revoke(root);throw e}
  return {...meta,remaining:next.remaining,localCapture:true,remoteVerified:false};
 });
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{
  if(process.platform!=='linux')throw Error('Linux only');
  const [action,job,...extra]=process.argv.slice(2);
  if(extra.length)throw Error('Unexpected arguments');
  if(action==='grant'&&job)console.log(JSON.stringify(await grantProject(job),null,2));
  else if(action==='revoke'&&!job){await revokeProject();console.log('Capture and review authorization revoked')}
  else if(action==='status'&&!job)console.log(JSON.stringify(await captureStatus(),null,2));
  else throw Error('Usage: node connector/ecoblend-capture-linux.mjs grant job-ID | status | revoke');
 }catch(e){console.error(e.message);process.exitCode=1}
}
