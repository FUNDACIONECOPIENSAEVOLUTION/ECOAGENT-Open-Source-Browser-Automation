import {publicURL} from './public-network.mjs';
// Only anonymous, same-origin static assets with bounded cache-busting parameters.
// Never relax top-level navigation, document, iframe, fetch/XHR or POST policies.
export function versionedStaticAsset(raw,origin,method,type){
 try{
  const u=publicURL(raw);
  if(method!=='GET'||u.origin!==origin||u.hash||!u.search||!['script','stylesheet','font','image'].includes(type)||u.search.length>256)return false;
  const extension={script:/\.(js|mjs)$/i,stylesheet:/\.css$/i,font:/\.(woff2?|ttf|otf)$/i,image:/\.(png|jpe?g|webp|svg|gif|ico)$/i}[type];
  if(!extension.test(u.pathname))return false;
  const entries=[...u.searchParams];
  return entries.length>0&&entries.length<=4&&entries.every(([key,value])=>/^(v|ver|version|rev|hash|t|ts|_)$/i.test(key)&&/^[a-zA-Z0-9._-]{1,80}$/.test(value));
 }catch{return false}
}

// Restricted anonymous pre-edit bootstrap for the exact observed public job route.
const reviewedBootstrapPages=new Set([
 'https://www.comeet.com/jobs/tripleten/98.008/ai-automation-teaching-experts/5E.A6A',
 'https://www.comeet.com/jobs/tripleten/98.008/ai-automation-teaching-experts/5E.A6A-69.40C',
 'https://www.comeet.co/jobs/98.008/5E.A6A-69.40C/apply'
]);
const pollinationLogin='https://thepollinationproject.smapply.us/acc/l/';
reviewedBootstrapPages.add(pollinationLogin);
const comeetReleaseScripts=new Set([
 '/common/careers.js',
 '/common/vendor/1.8.2/angular.min.js',
 '/common/vendor/1.8.2/angular-animate.min.js',
 '/common/vendor/1.8.2/angular-cookies.min.js',
 '/common/vendor/1.8.2/angular-resource.min.js',
 '/common/vendor/1.8.2/angular-sanitize.min.js',
 '/common/vendor/1.8.2/angular-touch.min.js',
 '/common/vendor/1.8.2/underscore-min.js'
]);
function pollinationTranslation(u){
 if(u.origin!=='https://thepollinationproject.smapply.us'||u.pathname!=='/jsi18n/')return false;
 const entries=[...u.searchParams];
 return entries.length===1&&entries[0][0]==='c'&&/^[A-Za-z0-9_.-]{1,80}$/.test(entries[0][1]);
}
export function reviewedDraftBootstrapAsset({raw,origin,method,type,pageURL,visualAssetsFrozen=false}){
 try{
  if(visualAssetsFrozen||!reviewedBootstrapPages.has(pageURL)||new URL(pageURL).origin!==origin||method!=='GET')return false;
  const u=publicURL(raw);
  if(u.origin!==origin||u.port||u.hash||u.search.length>512||!['script','stylesheet'].includes(type))return false;
  // Translation script observed in the public login page, not an authentication API.
  if(pageURL===pollinationLogin)return type==='script'&&pollinationTranslation(u);
  // Exact paths observed in the careers HTML. Permit only a bounded bare release marker.
  if(type==='script'&&comeetReleaseScripts.has(u.pathname)&&/^\?rc-\d{1,8}-\d{1,8}$/.test(u.search))return true;
  const extension=(type==='script'?/\.(js|mjs)$/i:/\.css$/i).test(u.pathname);
  // The public careers application uses bundled assets under /common/assets/.
  // Permit only clean extensionless bundle names in that public directory.
  const bundle=type==='script'&&/^\/common\/assets\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_-]{1,120}$/.test(u.pathname)&&u.pathname.length<=240;
  if(!extension&&!bundle)return false;
  if(/(?:^|\/)(?:auth|login|logout|account|submit|upload|private)(?:\/|$)/i.test(u.pathname))return false;
  // Comeet's public careers CSS uses a bare release marker, not a key/value pair.
  if(type==='stylesheet'&&u.pathname==='/common/css/career.css'&&/^\?rc-\d{1,8}-\d{1,8}$/.test(u.search))return true;
  if(/^\/common\/(?:assets|js|css)\//.test(u.pathname)&&/^\?rc-\d{1,8}-\d{1,8}$/.test(u.search))return true;
  if(bundle)return !u.search||/^\?version=rc-\d{1,8}-\d{1,8}$/.test(u.search);
  const entries=[...u.searchParams];
  return entries.length<=6&&entries.every(([k,v])=>/^[a-zA-Z0-9_.-]{1,40}$/.test(k)&&!/(token|secret|auth|pass|session|cookie|email|credential|key|signature|user)/i.test(k)&&/^[a-zA-Z0-9_.-]{1,100}$/.test(v));
 }catch{return false}
}

// A dependency is not a navigation grant. Cross-origin assets require the exact
// already reviewed and locally enabled origin; no iframe, API, login or upload.
export function approvedStaticDependency(raw,origin,method,type,approved){
 try{
  const u=publicURL(raw);
  if(u.origin===origin||!Array.isArray(approved)||!approved.includes(u.origin)||u.port||u.hash||method!=='GET')return false;
  if(!['script','stylesheet','font','image'].includes(type))return false;
  if(u.search)return versionedStaticAsset(raw,u.origin,method,type);
  const extension={script:/\.(js|mjs)$/i,stylesheet:/\.css$/i,font:/\.(woff2?|ttf|otf)$/i,image:/\.(png|jpe?g|webp|svg|gif|ico)$/i}[type];
  return extension.test(u.pathname);
 }catch{return false}
}

// Fixed shape categories only, never emit paths, keys, parameter values or tokens.
export function staticQueryShape(raw,type){
 try{
  const u=publicURL(raw);
  if(!['script','stylesheet','font','image'].includes(type))return 'not_static';
  const ext={script:/\.(js|mjs)$/i,stylesheet:/\.css$/i,font:/\.(woff2?|ttf|otf)$/i,image:/\.(png|jpe?g|webp|svg|gif|ico)$/i}[type];
  if(!ext.test(u.pathname))return 'nonstandard_asset_path';
  if(u.hash)return 'fragment_present';
  if(!u.search)return 'no_query';
  if(u.search.length>256)return 'query_too_long';
  if(/^\?[0-9]{1,20}$/.test(u.search))return 'bare_numeric_version';
  const entries=[...u.searchParams];
  if(entries.length>4)return 'too_many_parameters';
  if(entries.some(([key])=>!/^(v|ver|version|rev|hash|t|ts|_)$/i.test(key)))return 'unreviewed_parameter';
  if(entries.some(([,value])=>!/^[a-zA-Z0-9._-]{1,80}$/.test(value)))return 'nonstandard_parameter_value';
  return 'recognized_version';
 }catch{return 'invalid_public_url'}
}

 // Anonymous public rendering and dynamic drafts share the same reviewed asset permissions.
export function allowRenderAsset({raw,origin,method,type,approved,demo=false,draftMode=false,dynamicDraft=false,localView=false,stagedOffline=false,localInteraction=false,handoff=false,humanAuth=false,authenticatedPreviewBlocked=false,visualAssetsFrozen=false,pageURL=''}){
 if(demo||localView||stagedOffline||localInteraction||handoff||humanAuth||authenticatedPreviewBlocked)return false;
 // Static drafts keep JavaScript disabled; permit only approved presentation assets before editing.
 if(draftMode&&!dynamicDraft){
  if(visualAssetsFrozen||!['stylesheet','font','image'].includes(type))return false;
  return versionedStaticAsset(raw,origin,method,type)||approvedStaticDependency(raw,origin,method,type,approved);
 }
 if(dynamicDraft&&visualAssetsFrozen)return false;
 return (dynamicDraft&&(versionedStaticAsset(raw,origin,method,type)||reviewedDraftBootstrapAsset({raw,origin,method,type,pageURL,visualAssetsFrozen})))||approvedStaticDependency(raw,origin,method,type,approved);
}

// Extensionless reviewed scripts must actually be served as JavaScript.
// A login page or JSON API cannot masquerade as a public bundle.
export function reviewedBundleResponseOK(raw,type,contentType){
 try{
  const u=publicURL(raw);
  if(type!=='script')return true;
  const reviewed=(['https://www.comeet.com','https://www.comeet.co'].includes(u.origin)&&(comeetReleaseScripts.has(u.pathname)||/^\/common\/assets\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_-]{1,120}$/.test(u.pathname)))||pollinationTranslation(u);
  if(!reviewed)return true;
  return /^(?:application|text)\/(?:javascript|ecmascript|x-javascript)(?:\s*;|$)/i.test(String(contentType||''));
 }catch{return false}
}

 // During initial navigation Chromium may not have committed the main frame URL.
 // The pending URL is supplied only by an approved navigate() call and belongs
 // to that exact page; never substitute it for a different committed document.
export function bootstrapPageURL({frameURL,pendingURL,mainFrame,samePage}){
 if(!mainFrame||!samePage)return '';
 if(frameURL==='about:blank'||frameURL==='')return reviewedBootstrapPages.has(pendingURL)?pendingURL:'';
 return reviewedBootstrapPages.has(frameURL)?frameURL:'';
}

// Bounded anonymous initialization on a specifically reviewed public form.
// This is not an API write grant or an authentication mechanism. All requests
// are same-origin main-frame GETs before any draft data is entered.
const reviewedDataPages=new Set(['https://www.comeet.co/jobs/98.008/5E.A6A-69.40C/apply']);
export function anonymousBootstrapRead({raw,origin,method,type,pageURL,body=null,dynamicDraft=false,stagedOffline=false,visualAssetsFrozen=false,handoff=false,humanAuth=false,localInteraction=false,authenticatedPreviewBlocked=false}){
 try{
  if(!dynamicDraft||stagedOffline||visualAssetsFrozen||handoff||humanAuth||localInteraction||authenticatedPreviewBlocked||!reviewedDataPages.has(pageURL)||new URL(pageURL).origin!==origin||method!=='GET'||body!==null||!['xhr','fetch','script'].includes(type))return false;
  const u=publicURL(raw);
  if(u.origin!==origin||u.port||u.hash||u.href.length>2048||!/^\/[A-Za-z0-9_.\/-]{1,240}$/.test(u.pathname)||u.pathname.includes('//'))return false;
  if(/(?:^|[\/_.-])(?:auth|login|logout|account|session|password|reset|delete|remove|submit|apply|upload|payment|private|admin|track|analytics|token|invite|unsubscribe|register|write|update|create|save)(?:[\/_.-]|$)/i.test(u.pathname))return false;
  if(type==='script'&&!/\.(?:js|mjs)$/i.test(u.pathname))return false;
  const entries=[...u.searchParams];
  if(u.search&&(!entries.length||entries.length>8||new Set(entries.map(([k])=>k)).size!==entries.length))return false;
  return entries.every(([k,v])=>/^[A-Za-z0-9_.-]{1,40}$/.test(k)&&!/token|secret|auth|pass|session|cookie|email|credential|signature|key|user|phone|name|redirect|url/i.test(k)&&/^[A-Za-z0-9_.-]{1,100}$/.test(v));
 }catch{return false}
}
export function anonymousBootstrapResponseOK(type,contentType){
 const mime=String(contentType||'').split(';')[0].trim().toLowerCase();
 return type==='script'?['application/javascript','text/javascript','application/ecmascript','text/ecmascript','application/x-javascript'].includes(mime):['application/json','text/json','text/html','text/plain'].includes(mime);
}
