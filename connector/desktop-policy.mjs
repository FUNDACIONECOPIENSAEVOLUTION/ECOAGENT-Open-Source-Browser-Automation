import {publicURL} from './public-network.mjs';
// Legacy Chrome Direct catalogue; not a restriction on independent public navigation.
const baseline=Object.freeze(['https://example.org','https://www.grants.gov','https://www.globalgiving.org','https://www.ungm.org','https://www.minciencias.gov.co','https://minciencias.gov.co','https://www.undp.org']);
// Direct remains opt-in until its separate extension policy is migrated.
const candidates=Object.freeze(['https://www.awesomefoundation.org','https://thepollinationproject.org','https://thepollinationproject.smapply.us','https://nlnet.nl','https://claude.com','https://opportunities.arki1.com','https://docs.google.com','https://drive.google.com','https://forms.gle','https://co.linkedin.com']);
const enabled=new Set();
export let origins=Object.freeze([...baseline]);
export function domainCatalog(){return candidates.map(origin=>({origin,enabled:enabled.has(origin)}))}
export function enableDomain(origin){if(!candidates.includes(origin))throw Error('Site not in reviewed catalog');enabled.add(origin);origins=Object.freeze([...baseline,...enabled]);return domainCatalog()}
export function restoreChildDomains(raw){if(!raw)return;const list=JSON.parse(raw);if(!Array.isArray(list)||list.length>candidates.length||list.some(x=>!candidates.includes(x)))throw Error('Invalid child domain list');for(const origin of list)enableDomain(origin)}
// Syntactic preflight only; DNS and the actual socket are checked by publicFetch.
export function destinationStatus(raw){
 try{publicURL(raw);return {allowed:true,reason:'public_destination',networkCheck:'required_at_connection'}}catch(e){return {allowed:false,reason:e.message}}
}
export function readURL(raw){return publicURL(raw)}
// Chrome Direct retains its separate extension protocol until it is migrated.
export function readDirectURL(raw){
 const u=new URL(raw);
 if(u.protocol!=='https:'||!origins.includes(u.origin)||u.username||u.password||u.search||u.hash)throw Error('url_not_allowed');
 return u;
}
export function requestAllowed(raw,origin,method,{publicResources=false}={}){try{const u=readURL(raw);return (publicResources||u.origin===origin)&&['GET','HEAD'].includes(method)}catch{return false}}
// Drafts remain same-origin; anonymous navigation may follow public destinations.
export function safeReadRedirect(location,current,origin,status,method,allowExternal=false){
 if(![301,302,303,307,308].includes(status)||!['GET','HEAD'].includes(method)||typeof location!=='string'||!location.trim())return null;
 try{const u=readURL(new URL(location,current).href);return allowExternal||u.origin===origin?u.href:null}catch{return null}
}
export function cleanLinks(items,origin){const seen=new Set();return items.flatMap(x=>{try{const u=readURL(x.url);if(u.origin!==origin||seen.has(u.href))return [];seen.add(u.href);return [{url:u.href,label:String(x.label||'').trim().slice(0,180)}]}catch{return []}}).slice(0,80)}

export function pageOutcome(status){return status===401||status===403?'access_denied':status===429?'rate_limited':status>=400?'http_error':status>=200&&status<300?'ok':'unknown'}
export function cleanFields(items){return items.slice(0,80).map(x=>({tag:String(x.tag||'').slice(0,20),type:String(x.type||'').slice(0,30),label:String(x.label||'').trim().slice(0,160),required:!!x.required,disabled:!!x.disabled})).filter(x=>['input','textarea','select','button'].includes(x.tag)&&!['hidden','password','file'].includes(x.type))}

// Main-document redirects for anonymous research; each connection is checked and pinned.
export function publicReadRedirect(location,current,origin,status,method,visited){
 const target=safeReadRedirect(location,current,origin,status,method,true);
 if(!target)return {blocked:true,reason:'redirect_policy'};
 if(!Array.isArray(visited)||visited.length>=5||visited.includes(target))return {blocked:true,reason:'redirect_loop_or_limit'};
 return {target};
}
