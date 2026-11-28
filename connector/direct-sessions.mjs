import {randomBytes,createHash} from 'node:crypto';
const digest=s=>createHash('sha256').update(s).digest('hex');
const validToken=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
// Internal only. Does not grant browser actions or expose an endpoint.
export function createDirectSessions({devices,clock=Date.now,ttl=15*60*1000,limit=8}={}){
 if(!devices||typeof devices.verify!=='function'||typeof devices.list!=='function')throw Error('Device registry required');
 if(!Number.isSafeInteger(ttl)||ttl<1||!Number.isSafeInteger(limit)||limit<1)throw Error('Invalid session limits');
 const sessions=new Map();
 function clean(){const now=clock(),registered=devices.list();for(const [key,s] of sessions)if(s.expires<=now||!registered.some(d=>d.id===s.id&&d.origin===s.origin))sessions.delete(key)}
 return {
  renew({id,origin,secret}={}){
   clean();if(!devices.verify({id,origin,secret}))throw Error('Device authorization required');
   for(const [key,s] of sessions)if(s.id===id)sessions.delete(key);
   if(sessions.size>=limit)throw Error('Session limit');
   const token=randomBytes(32).toString('hex'),expires=clock()+ttl;
   sessions.set(digest(token),{id,origin,expires});
   return {token,expires};
  },
  authenticate({token,origin}={}){
   if(!validToken(token))return false;
   clean();const s=sessions.get(digest(token));return !!s&&s.origin===origin;
  },
  invalidate(id){for(const [key,s] of sessions)if(s.id===id)sessions.delete(key)}
 };
}
