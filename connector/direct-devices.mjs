import {randomBytes,randomUUID,createHash,timingSafeEqual} from 'node:crypto';
// Internal primitive only. Caller must enforce explicit local enrollment and trusted storage.
// No HTTP or MCP endpoint is registered by this module.
const validOrigin=x=>typeof x==='string'&&/^chrome-extension:\/\/[a-p]{32}$/.test(x);
const validSecret=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const digest=x=>createHash('sha256').update(x).digest('hex');
export function createDirectDevices({store,limit=8}={}){
 if(!store||typeof store.read!=='function'||typeof store.write!=='function')throw Error('Protected store required');
 function read(){
  const rows=store.read();
  if(!Array.isArray(rows)||rows.length>limit||rows.some(r=>!r||typeof r.id!=='string'||!validOrigin(r.origin)||!validSecret(r.verifier)))throw Error('Invalid device registry');
  if(new Set(rows.map(r=>r.id)).size!==rows.length)throw Error('Duplicate device');
  return rows;
 }
 return {
  enroll(origin){
   if(!validOrigin(origin))throw Error('Invalid extension origin');
   const rows=read();if(rows.length>=limit)throw Error('Device limit');
   const id=randomUUID(),secret=randomBytes(32).toString('hex');
   store.write([...rows,{id,origin,verifier:digest(secret)}]);
   return {id,secret};
  },
  verify({id,origin,secret}={}){
   if(!validOrigin(origin)||!validSecret(secret))return false;
   const row=read().find(r=>r.id===id&&r.origin===origin);
   return !!row&&timingSafeEqual(Buffer.from(row.verifier,'hex'),Buffer.from(digest(secret),'hex'));
  },
  list(){return read().map(({id,origin})=>({id,origin}))},
  revoke(id){const rows=read();const remaining=rows.filter(r=>r.id!==id);if(remaining.length===rows.length)return false;store.write(remaining);return true}
 };
}
