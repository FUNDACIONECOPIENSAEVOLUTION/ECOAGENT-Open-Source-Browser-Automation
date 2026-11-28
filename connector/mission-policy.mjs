import {randomUUID} from 'node:crypto';
import {readURL} from './desktop-policy.mjs';
// Policy core only. Wire decisions exclusively to the authenticated local operator UI.
// No browser execution, credential access, financial activity or external writes.
const allowed=new Set(['public-read','public-inspect','public-scroll','public-follow']);
export function createMissionPolicy({clock=Date.now,maxTtl=86400000,limit=32}={}){
 const missions=new Map();
 const copy=m=>({...m,origins:[...m.origins],operations:[...m.operations]});
 const clean=()=>{for(const [id,m] of missions)if(clock()>=m.expires)missions.delete(id)};
 const get=id=>{clean();const m=missions.get(id);if(!m)throw Error('Mission unavailable');return m};
 function origin(value){if(typeof value!=='string')throw Error('Invalid origin');const u=readURL(value);if(u.origin!==value)throw Error('Exact origin required');return u.origin}
 return {
  request({description,origins,operations,ttl=3600000,maxActions=null}){
   clean();
   if(missions.size>=limit||typeof description!=='string'||!description.trim()||description.length>300||!Array.isArray(origins)||!origins.length||origins.length>10||!Array.isArray(operations)||!operations.length||operations.length>allowed.size||operations.some(op=>!allowed.has(op))||!Number.isSafeInteger(ttl)||ttl<1000||ttl>maxTtl||(maxActions!==null&&(!Number.isSafeInteger(maxActions)||maxActions<1)))throw Error('Invalid mission scope');
   const m={id:randomUUID(),description,origins:[...new Set(origins.map(origin))],operations:[...new Set(operations)],expires:clock()+ttl,remaining:maxActions,used:0,state:'pending'};
   missions.set(m.id,m);return copy(m);
  },
  requestPublic(spec){const m=this.request({...spec,operations:['public-read'],maxActions:null});const saved=get(m.id);saved.state='approved';return copy(saved)},
  complete(id){const m=get(id);if(m.state!=='approved')throw Error('Mission not active');m.state='completed';return copy(m)},
  list(){clean();return [...missions.values()].map(copy)},
  // These methods belong to the trusted operator boundary, never to agent tools.
  decideLocal(id,allow){const m=get(id);if(m.state!=='pending'||typeof allow!=='boolean')throw Error('Invalid mission decision');m.state=allow?'approved':'denied';return copy(m)},
  revokeLocal(id){const m=get(id);m.state='revoked';return copy(m)},
  stopAllLocal(){for(const m of missions.values())m.state='revoked'},
  consume(id,{origin:site,operation,anonymous}){
   const m=get(id);
   if(m.state!=='approved'||(m.remaining!==null&&m.remaining<1)||anonymous!==true||!allowed.has(operation)||!m.operations.includes(operation)||!m.origins.includes(origin(site)))throw Error('Mission action denied');
   m.used++;if(m.remaining!==null){m.remaining--;if(!m.remaining)m.state='completed';}return copy(m);
  }
 };
}
