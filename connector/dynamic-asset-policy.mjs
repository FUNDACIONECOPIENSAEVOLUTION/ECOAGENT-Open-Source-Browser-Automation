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
