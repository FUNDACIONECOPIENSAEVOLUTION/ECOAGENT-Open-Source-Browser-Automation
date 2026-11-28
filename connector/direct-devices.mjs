import {randomBytes,randomUUID,createHash,timingSafeEqual} from 'node:crypto';
// Internal primitive only. Caller must enforce explicit local enrollment and trusted storage.
// No HTTP or MCP endpoint is registered by this module.
const validOrigin=x=>typeof x==='string'&&/^chrome-extension:\/\/[a-p]{32}$/.test(x);
const validSecret=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const digest=x=>createHash('sha256').update(x).digest('hex');
export function createDirectDevices({store,clock=Date.now,limit=8,lifetime=90*86400000}={}){
 if(!store||typeof store.read!=='function'||typeof store.write!=='function')throw Error('Protected store required');
 function read(){
  const rows=store.read();
  if(!Array.isArray(rows)||rows.length>limit||rows.some(r=>!r||typeof r.id!=='string'||!validOrigin(r.origin)||!validSecret(r.verifier)||!Number.isSafeInteger(r.expires)))throw Error('Invalid device registry');
  if(new Set(rows.map(r=>r.id)).size!==rows.length)throw Error('Duplicate device');
  return rows;
 }
 function active(){return read().filter(r=>r.expires>clock())}
 return {
  enroll(origin){
   if(!validOrigin(origin))throw Error('Invalid extension origin');
   const rows=active();if(rows.length>=limit)throw Error('Device limit');
   const id=randomUUID(),secret=randomBytes(32).toString('hex'),expires=clock()+lifetime;
   store.write([...rows,{id,origin,verifier:digest(secret),expires}]);
   return {id,secret,expires};
  },
  verify({id,origin,secret}={}){
   if(!validOrigin(origin)||!validSecret(secret))return false;
   const row=active().find(r=>r.id===id&&r.origin===origin);
   return !!row&&timingSafeEqual(Buffer.from(row.verifier,'hex'),Buffer.from(digest(secret),'hex'));
  },
  list(){return active().map(({id,origin,expires})=>({id,origin,expires}))},
  revoke(id){const rows=read();const remaining=rows.filter(r=>r.id!==id);if(remaining.length===rows.length)return false;store.write(remaining);return true}
 };
}
