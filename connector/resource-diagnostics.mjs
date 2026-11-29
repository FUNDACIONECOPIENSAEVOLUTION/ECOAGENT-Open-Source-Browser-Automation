import {staticQueryShape} from './dynamic-asset-policy.mjs';
import {isIP} from 'node:net';
import {publicURL} from './public-network.mjs';
// Only anonymous dynamic pages opt in to dependency origins. Never retain paths or queries.
const reasons=['policy_block','draft_url_block','redirect_block','upstream_error'];
const types=['document','stylesheet','image','media','font','script','texttrack','xhr','fetch','eventsource','websocket','manifest','other'];
export function createResourceDiagnostics({dependencyOrigins=false}={}){
 const counts=new Map(),dependencies=new Map(),staticRejections=new Map();let truncated=false;
 return {record(reason,type,raw){if(!reasons.includes(reason))return;const t=types.includes(type)?type:'other';const key=reason+':'+t;counts.set(key,Math.min(1000000,(counts.get(key)||0)+1));
 if(dependencyOrigins&&['draft_url_block','policy_block'].includes(reason)&&typeof raw==='string'&&['script','stylesheet','font','image'].includes(t)){const shape=staticQueryShape(raw,t);const k=t+':'+shape;staticRejections.set(k,Math.min(1000000,(staticRejections.get(k)||0)+1))}
 if(dependencyOrigins&&typeof raw==='string'&&['document','script','stylesheet','xhr','fetch','font'].includes(t)){
  try{const u=publicURL(raw);if(u.port||isIP(u.hostname)||u.hostname.length>253)return;const k=JSON.stringify([u.origin,t,reason]);if(!dependencies.has(k)&&dependencies.size>=24){truncated=true;return}dependencies.set(k,Math.min(1000000,(dependencies.get(k)||0)+1))}catch{}
 }},snapshot(){return {scope:'session',counts:Object.fromEntries([...counts].sort(([a],[b])=>a.localeCompare(b))),...(dependencyOrigins?{dependencies:[...dependencies].map(([k,count])=>{const [origin,type,reason]=JSON.parse(k);return {origin,type,reason,count}}),dependenciesTruncated:truncated,staticRejections:Object.fromEntries(staticRejections)}:{})}}};
}
