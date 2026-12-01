import {reviewedEntryURL} from './public-entry-routes.mjs';
import {localWorkSites,localWorkOrigin} from './local-work-sites.mjs';
// Explicit trusted public origins. No arbitrary URLs, credentials or private hosts.
const baseline=Object.freeze(['https://example.org','https://www.grants.gov','https://www.globalgiving.org','https://www.ungm.org','https://www.minciencias.gov.co','https://minciencias.gov.co','https://www.undp.org']);
// Only locally enabled, explicitly reviewed public sites; never accept arbitrary hosts.
const candidates=Object.freeze(['https://www.awesomefoundation.org','https://thepollinationproject.org','https://thepollinationproject.smapply.us','https://nlnet.nl','https://claude.com','https://opportunities.arki1.com','https://docs.google.com','https://drive.google.com','https://forms.gle','https://co.linkedin.com','https://comeet.com','https://www.comeet.com','https://www.comeet.co','https://fundacionecopiensaevolution.github.io','https://instructorandradedcc.github.io','https://www.facebook.com','https://www.instagram.com','https://www.linkedin.com','https://github.com','https://incept3dlabs.com','https://www.cocora.org','https://www.rapiddirect.com','https://job-boards.greenhouse.io','https://jobs.lever.co','https://jobs.ashbyhq.com','https://experts.risedatalabs.com','https://bancodeinstructores.sena.edu.co']);
// Exact public asset hosts observed in anonymous recruitment and grant pages; static resources only.
const assetCandidates=Object.freeze(['https://code.jquery.com','https://maxcdn.bootstrapcdn.com','https://cdn.jsdelivr.net','https://cdnjs.cloudflare.com','https://d13mwkvpspjvzo.cloudfront.net','https://netdna.bootstrapcdn.com','https://releases.transloadit.com','https://d3ovk0g3go3fof.cloudfront.net','https://job-boards.cdn.greenhouse.io','https://s101-recruiting.cdn.greenhouse.io','https://cdn.lever.co','https://cdn.ashbyprd.com']);
// User-requested ECOFUND research candidates. Disabled until explicit local approval.
export const ecofundCandidates=Object.freeze(["https://www.mozillafoundation.org","https://mozillafoundation.tfaforms.net","https://www.ardc.net","https://grants.ardc.net","https://openai.com","https://grants.openai.com","https://openai.smapply.org","https://ieeeht.org","https://www.grantinterface.com","https://zindi.world","https://sentient.foundation","https://huggingface.co","https://transformhealthcoalition.org","https://www.isocfoundation.org","https://www.gsma.com","https://www.nvidia.com","https://academicgrants.nvidia.com","https://www.elrha.org","https://www.grandchallenges.ca","https://gcgh.grandchallenges.org","https://www.google.org","https://www.microsoft.com","https://aws.amazon.com","https://www.unicefventurefund.org","https://bidlab.org","https://aiforgood.itu.int","https://www.apccolombia.gov.co","https://www.undrr.org","https://preparecenter.org"]);
const reviewed=Object.freeze([...candidates,...ecofundCandidates,...assetCandidates]);
const enabled=new Set();
export function approvedAssetOrigins(){return [...origins,...assetCandidates.filter(x=>enabled.has(x))]}
export let origins=Object.freeze([...baseline]);
export function domainCatalog(){return reviewed.map(origin=>({origin,enabled:enabled.has(origin),...(assetCandidates.includes(origin)?{purpose:'static-assets'}:{})}))}
export function enableDomains(list){if(!Array.isArray(list)||!list.length||list.length>reviewed.length||new Set(list).size!==list.length||list.some(origin=>!reviewed.includes(origin)))throw Error('Site not in reviewed catalog');for(const origin of list)enabled.add(origin);origins=Object.freeze([...baseline,...[...candidates,...ecofundCandidates].filter(x=>enabled.has(x))]);return domainCatalog()}
export function enableDomain(origin){return enableDomains([origin])}
export function restoreChildDomains(raw){if(!raw)return;const list=JSON.parse(raw);if(!Array.isArray(list)||list.length>reviewed.length||list.some(x=>!reviewed.includes(x)))throw Error('Invalid child domain list');for(const origin of list)enableDomain(origin)}
export function readURL(raw){
 const u=new URL(raw);
 if(u.protocol!=='https:'||!origins.includes(u.origin)||u.username||u.password||u.search||u.hash)throw Error('URL not allowed: use an approved HTTPS origin without query or fragment');
 return u;
}
export function requestAllowed(raw,origin,method){try{const u=new URL(raw);return u.origin===origin&&!u.username&&!u.password&&['GET','HEAD'].includes(method)}catch{return false}}
// Bounded same-origin read redirects only.
export function safeReadRedirect(location,current,origin,status,method){
 if(![301,302,303,307,308].includes(status)||!['GET','HEAD'].includes(method)||typeof location!=='string'||!location.trim())return null;
 try{const u=readURL(new URL(location,current).href);return u.origin===origin?u.href:null}catch{return null}
}
export function cleanLinks(items,origin){const seen=new Set();return items.flatMap(x=>{try{const u=readURL(x.url);if(u.origin!==origin||seen.has(u.href))return [];seen.add(u.href);return [{url:u.href,label:String(x.label||'').trim().slice(0,180)}]}catch{return []}}).slice(0,80)}

export function pageOutcome(status){return status===401||status===403?'access_denied':status===429?'rate_limited':status>=400?'http_error':status>=200&&status<300?'ok':'unknown'}
export function cleanFields(items){return items.slice(0,80).map(x=>({tag:String(x.tag||'').slice(0,20),type:String(x.type||'').slice(0,30),label:String(x.label||'').trim().slice(0,160),required:!!x.required,disabled:!!x.disabled})).filter(x=>['input','textarea','select','button'].includes(x.tag)&&!['hidden','password','file'].includes(x.type))}

// Main-document redirects for anonymous research only; retain the original origin boundary.
export function publicReadRedirect(location,current,origin,status,method,visited){
 const target=safeReadRedirect(location,current,origin,status,method);
 if(!target)return {blocked:true,reason:'redirect_policy'};
 if(!Array.isArray(visited)||visited.length>=5||visited.includes(target))return {blocked:true,reason:'redirect_loop_or_limit'};
 return {target};
}

export function readReviewedNavigationURL(raw){return reviewedEntryURL(raw,origins)||readURL(raw)}
export function readViewURL(raw){
 try{return readReviewedNavigationURL(raw)}catch{
  const u=new URL(raw);if(u.search||u.hash||!localWorkSites.enabled(localWorkOrigin(raw)))throw Error('URL not allowed: use an approved HTTPS origin without query or fragment');
  return u;
 }
}
