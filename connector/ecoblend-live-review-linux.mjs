// Fixed EcoBlend Linux viewer only. Local operator grants one project, max 3 captures/20 min.
import {safeRead,folder,parseReport,png} from './ecoblend-shared-review-linux.mjs';
import {open,mkdir,rename,unlink,lstat} from 'node:fs/promises';
import {homedir} from 'node:os';
import {join,resolve,basename} from 'node:path';
import {randomUUID,createHash} from 'node:crypto';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const TTL=1200000, JOB=/^job-[A-Za-z0-9_-]{1,120}$/, ID=/^review-[A-Za-z0-9_-]{1,64}$/;
const rootDefault=()=>join(homedir(),'.local/state/ecoblend/reviews');
const digest=b=>createHash('sha256').update(b).digest('hex');
const path=(root,name)=>join(root,'.ecoagent-live-'+name+'.json');
async function write(root,name,data){
 const tmp=join(root,'.ecoagent-'+randomUUID());
 const fd=await open(tmp,'wx',0o600);
 try{await fd.writeFile(JSON.stringify(data));await fd.close();await rename(tmp,path(root,name));}
 finally{await fd.close().catch(()=>{});await unlink(tmp).catch(()=>{});}
}
const json=async(root,name)=>JSON.parse(await safeRead(path(root,name),16384));
async function grantState(root,now){
 const g=await json(root,'grant');
 if(typeof g.job!=='string'||!JOB.test(g.job)||typeof g.id!=='string'||!/^[a-f0-9-]{36}$/.test(g.id)||!Number.isSafeInteger(g.start)||g.end!==g.start+TTL||now<g.start||now>=g.end)throw Error('Local project permission expired or invalid');
 return g;
}
export async function grant(job,{root=rootDefault(),now=Date.now(),revision}={}){
 if(revision!==undefined&&(typeof revision!=='string'||!/^\d{1,30}$/.test(revision)))throw Error('Invalid revision');
 if(typeof job!=='string'||!JOB.test(job))throw Error('Invalid project ID');
 await mkdir(root,{recursive:true,mode:0o700});
 const g={id:randomUUID(),job,revision,start:now,end:now+TTL};
 await write(root,'grant',g);
 return {job,revision,expires:g.end,maxCaptures:3};
}
export async function revoke(root=rootDefault()){await unlink(path(root,'grant')).catch(e=>{if(e.code!=='ENOENT')throw e});}
async function verifyResult(root,g,id){
 const p=await folder(root,id),raw=await safeRead(join(p,'report.json'),16384),r=parseReport(raw);
 if(r.job!==g.job||(g.revision!==undefined&&r.revision!==g.revision))throw Error('Unexpected project or revision');
 const images={};
 for(const v of r.views)images[v]=digest(await png(p,v));
 return {id,report:r,reportHash:digest(raw),images};
}
const CAPTURE_FAILURES=['capture_timeout','viewer_conflict','viewer_start_failed','viewer_unavailable','browser_unavailable','model_unavailable','webgl_or_model_error','capture_failed'];
export function classifyCapture(output){
 if(/8788 ocupado por un servicio sin identificar/.test(output))return 'viewer_conflict';
 if(/visor terminó|Tiempo de inicio agotado/.test(output))return 'viewer_start_failed';
 if(/Local 8788/.test(output))return 'viewer_unavailable';
 if(/Falta Chromium|No se encontró Node|Revisar Playwright/.test(output))return 'browser_unavailable';
 if(/Sin GLB disponible|proyecto solicitado no disponible/.test(output))return 'model_unavailable';
 if(/Revisar Three.js|Revisar carga GLB|Revisar fijar modelo/.test(output))return 'webgl_or_model_error';
 return 'capture_failed';
}
async function runCapture(job,root){
 const script=join(homedir(),'EcoBlendStudio/creador-3d-online/direct/review_linux.py');
 const st=await lstat(script);
 if(!st.isFile()||st.isSymbolicLink())throw Error('Missing trusted capture script');
 const env=Object.fromEntries(['HOME','PATH','DISPLAY','WAYLAND_DISPLAY','XDG_RUNTIME_DIR','XDG_CACHE_HOME','PLAYWRIGHT_BROWSERS_PATH'].filter(k=>process.env[k]).map(k=>[k,process.env[k]]));
 env.ECOBLEND_REVIEW_JOB=job;
 const output=await new Promise((ok,fail)=>{
  const child=spawn('/usr/bin/python3',[script],{cwd:join(homedir(),'EcoBlendStudio/creador-3d-online'),env,detached:true,stdio:['ignore','pipe','pipe']});
  let out='',err='',bad=false,timedOut=false;
  function stop(){bad=true;try{process.kill(-child.pid,'SIGKILL')}catch{}}
  const timer=setTimeout(()=>{timedOut=true;stop()},180000);
  child.stdout.on('data',b=>{out+=b.toString();if(out.length>32768)stop()});
  child.stderr.on('data',b=>{err+=b.toString();if(err.length>16384)stop()});
  child.once('error',e=>{clearTimeout(timer);fail(e)});
  child.once('close',code=>{clearTimeout(timer);if(bad||code!==0){const summary=timedOut?'capture_timeout':classifyCapture(out+'\n'+err);fail(Error(summary))}else ok(out)});
 });
 const line=output.split(/\r?\n/).find(l=>l.startsWith('Capturas locales: '));
 const prefix='Capturas locales: '+job+' ';
 if(!line?.startsWith(prefix))throw Error('Capture result missing');
 const match=line.slice(prefix.length).match(/^\d+ mallas (.+)$/);
 if(!match)throw Error('Invalid capture response');
 const id=basename(match[1]);
 if(!ID.test(id)||resolve(match[1])!==resolve(root,id))throw Error('Invalid capture result path');
 return id;
}
export async function operation({action,view},{root=rootDefault(),clock=Date.now,run=runCapture}={}){
 const g=await grantState(root,clock());
 if(action==='status'){
  let s;
  try{s=await json(root,'state')}catch(e){if(e.code!=='ENOENT')throw e}
  const last=s?.grant===g.id?s.evidence:null;
  let available=null;
  if(last){
   // Re-verify the grant, manifest and all image hashes before advertising recovery.
   const now=await verifyResult(root,g,last.id);
   if(now.reportHash!==last.reportHash||now.report.views.some(v=>now.images[v]!==last.images[v]))throw Error('Review changed');
   available={id:last.id,revision:now.report.revision,views:now.report.views};
  }
  if((await grantState(root,clock())).id!==g.id)throw Error('Grant changed');
  return {meta:{job:g.job,expectedRevision:g.revision??null,available,expires:g.end,maxCaptures:3,remaining:s?.grant===g.id?Math.max(0,3-s.used):3,lastFailure:s?.grant===g.id?s.failure??null:null}}}
 if(action==='capture'){
  // Exclusive lock across connector instances; permission checked again after the capture.
  const lock=await open(join(root,'.ecoagent-live.lock'),'wx',0o600);
  try{
   if((await grantState(root,clock())).id!==g.id)throw Error('Grant changed');
   let s;
   try{s=await json(root,'state')}catch(e){if(e.code!=='ENOENT')throw e}
   const used=s?.grant===g.id?s.used:0;
   if(!Number.isInteger(used)||used<0||used>=3)throw Error('Capture limit reached');
   await write(root,'state',{grant:g.id,used:used+1});
   const started=clock();let id;try{id=await run(g.job,root)}catch(e){if((await grantState(root,clock())).id===g.id)await write(root,'state',{grant:g.id,used:used+1,failure:CAPTURE_FAILURES.includes(e.message)?e.message:'capture_failed'});throw e}
   const p=await folder(root,id),st=await lstat(join(p,'report.json'));
   if(st.mtimeMs<started-1000)throw Error('Stale capture');
   const evidence=await verifyResult(root,g,id);
   if((await grantState(root,clock())).id!==g.id)throw Error('Grant changed');
   await write(root,'state',{grant:g.id,used:used+1,evidence});
   return {meta:{...evidence.report,id,remaining:2-used,expires:g.end}};
  }finally{await lock.close();await unlink(join(root,'.ecoagent-live.lock'));}
 }
 if(action!=='view'||typeof view!=='string')throw Error('Invalid operation');
 const s=await json(root,'state');
 if(s.grant!==g.id||!s.evidence)throw Error('No approved capture');
 const e=s.evidence,p=await folder(root,e.id),raw=await safeRead(join(p,'report.json'),16384),r=parseReport(raw);
 if(r.job!==g.job||(g.revision!==undefined&&r.revision!==g.revision)||digest(raw)!==e.reportHash||!r.views.includes(view))throw Error('Review changed');
 const image=await png(p,view);
 if(digest(image)!==e.images[view]||(await grantState(root,clock())).id!==g.id)throw Error('Review or permission changed');
 return {meta:{...r,id:e.id,view,sha256:digest(image),expires:g.end},image};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{
  if(process.platform!=='linux')throw Error('Linux only');
  const [cmd,job,revision,...rest]=process.argv.slice(2);
  if(rest.length)throw Error('Unexpected arguments');
  if(cmd==='grant'&&job)console.log(JSON.stringify(await grant(job,{revision})));
  else if(cmd==='revoke'&&!job){await revoke();console.log('Local permission revoked')}
  else throw Error('Usage: node connector/ecoblend-live-review-linux.mjs grant job-ID [revision] | revoke');
 }catch(e){console.error(e.message);process.exitCode=1}
}
