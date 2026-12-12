// Linux-only review sharing: one explicitly selected local capture set, bounded TTL.
// No remote path, URL, shell command or arbitrary file reads. No automatic upload.
import {open,lstat,realpath,rename,unlink} from 'node:fs/promises';
import {constants} from 'node:fs';
import {homedir} from 'node:os';
import {join,resolve} from 'node:path';
import {createHash,randomBytes} from 'node:crypto';
import {fileURLToPath} from 'node:url';
const VIEWS=['front','side','top','iso','top_open','iso_open'];
const ID=/^review-[A-Za-z0-9_-]{1,64}$/;
const JOB=/^job-[A-Za-z0-9_-]{1,120}$/;
const REV=/^\d{1,30}$/;
const MAX=2*1024*1024;
const TTL=20*60*1000;
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const base=()=>join(homedir(),'.local/state/ecoblend/reviews');
const grantPath=root=>join(root,'.ecoagent-share.json');
async function safeRead(path,max){
 const fd=await open(path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
 try{
  const st=await fd.stat();
  if(!st.isFile()||st.size<1||st.size>max)throw Error('Invalid local review file');
  const buffer=Buffer.alloc(st.size);
  let offset=0;
  while(offset<buffer.length){
   const {bytesRead}=await fd.read(buffer,offset,buffer.length-offset,offset);
   if(!bytesRead)throw Error('Review file changed');
   offset+=bytesRead;
  }
  const after=await fd.stat();
  if(after.size!==st.size||after.mtimeMs!==st.mtimeMs)throw Error('Review file changed');
  return buffer;
 }finally{await fd.close()}
}
async function folder(root,id){
 if(typeof id!=='string'||!ID.test(id))throw Error('Invalid review ID');
 const canonical=await realpath(root);
 const p=join(canonical,id);
 const st=await lstat(p);
 if(!st.isDirectory()||st.isSymbolicLink()||await realpath(p)!==p)throw Error('Invalid review directory');
 return p;
}
function parseReport(bytes){
 const r=JSON.parse(bytes);
 if(!r||typeof r.job!=='string'||!JOB.test(r.job)||typeof r.revision!=='string'||!REV.test(r.revision)||!Number.isSafeInteger(r.meshes)||r.meshes<1||!Array.isArray(r.views)||r.views.length<4||r.views.length>6||new Set(r.views).size!==r.views.length||!r.views.every(v=>VIEWS.includes(v))||!['front','side','top','iso'].every(v=>r.views.includes(v))||!['orthographic','perspective'].includes(r.projection))throw Error('Invalid review report');
 return {job:r.job,revision:r.revision,meshes:r.meshes,views:r.views,projection:r.projection};
}
async function png(p,view){
 if(!VIEWS.includes(view))throw Error('Invalid view');
 const bytes=await safeRead(join(p,view+'.png'),MAX);
 if(bytes.length<33||!bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))||bytes.toString('ascii',12,16)!=='IHDR'||bytes.readUInt32BE(8)!==13||!bytes.readUInt32BE(16)||!bytes.readUInt32BE(20)||bytes.readUInt32BE(16)>2048||bytes.readUInt32BE(20)>2048)throw Error('Invalid PNG');
 return bytes;
}
export async function authorize(id,{root=base(),now=Date.now(),expectedJob}={}){
 const p=await folder(root,id);
 const report=await safeRead(join(p,'report.json'),16384),r=parseReport(report);
 if(expectedJob!==undefined&&r.job!==expectedJob)throw Error('Capture belongs to a different project');
 const images={};
 for(const v of r.views)images[v]=hash(await png(p,v));
 const g={id,issued:now,expires:now+TTL,report:hash(report),images};
 const tmp=join(root,'.share-'+randomBytes(12).toString('hex'));
 const fd=await open(tmp,'wx',0o600);
 try{await fd.writeFile(JSON.stringify(g));}finally{await fd.close()}
 try{await rename(tmp,grantPath(root));}finally{await unlink(tmp).catch(()=>{})}
 return {id,...r,expires:g.expires};
}
export async function revoke(root=base()){await unlink(grantPath(root)).catch(e=>{if(e.code!=='ENOENT')throw e});}
export async function readShared({view}={}, {root=base(),now=Date.now()}={}){
 const g=JSON.parse(await safeRead(grantPath(root),8192));
 if(!g||!Number.isSafeInteger(g.issued)||!Number.isSafeInteger(g.expires)||g.expires-g.issued!==TTL||now<g.issued||now>=g.expires)throw Error('Local review authorization missing or expired');
 const p=await folder(root,g.id);
 const bytes=await safeRead(join(p,'report.json'),16384);
 if(hash(bytes)!==g.report)throw Error('Review changed after authorization');
 const r=parseReport(bytes);
 const meta={id:g.id,...r,expires:g.expires,localCapture:true};
 if(view===undefined)return {meta};
 if(!r.views.includes(view))throw Error('View unavailable');
 const image=await png(p,view);
 if(hash(image)!==g.images?.[view])throw Error('Image changed after authorization');
 // Recheck the grant after reading; a revoked or replaced grant invalidates this request.
 const latest=JSON.parse(await safeRead(grantPath(root),8192));
 if(JSON.stringify(latest)!==JSON.stringify(g))throw Error('Authorization changed');
 return {meta:{...meta,view},image};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{
  if(process.platform!=='linux')throw Error('Linux only');
  const [action,id,...extra]=process.argv.slice(2);
  if(extra.length)throw Error('Unexpected arguments');
  if(action==='grant'&&id){console.log(JSON.stringify(await authorize(id),null,2));}
  else if(action==='revoke'&&!id){await revoke();console.log('Local sharing revoked');}
  else throw Error('Usage: node connector/ecoblend-shared-review-linux.mjs grant review-ID | revoke');
 }catch(e){console.error(e.message);process.exitCode=1}
}
