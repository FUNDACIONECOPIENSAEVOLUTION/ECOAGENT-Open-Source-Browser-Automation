import {createHash} from 'node:crypto';
// Inspect a browser-generated request only. Never send, retain or expose its body.
// A probe is not an approval or evidence of submission.
export function ajaxProbeMetadata({url,origin,method,type,mainFrame,body,contentType}){
 try{
  const u=new URL(url);
  if(u.protocol!=='https:'||u.origin!==origin||u.username||u.password||u.port||u.search||u.hash||u.href.length>1024||method!=='POST'||!['xhr','fetch'].includes(type)||mainFrame!==true||!Buffer.isBuffer(body)||!body.length||body.length>55*1024*1024)return null;
  const mime=String(contentType||'').split(';')[0].trim().toLowerCase();
  if(!['application/json','application/x-www-form-urlencoded','multipart/form-data'].includes(mime))return null;
  return {endpoint:u.href,method,type,mime,bytes:body.length,digest:createHash('sha256').update(body).digest('hex')};
 }catch{return null}
}
export function createAjaxProbe(origin){
 const found=[];let blocked=0,unsupported=0;
 return {observe(request){blocked++;if(!['POST','PUT','PATCH','DELETE'].includes(request.method))return;const m=ajaxProbeMetadata({...request,origin});if(!m){unsupported++;return}if(found.length<5)found.push(m);else unsupported++},
 result(){return {blockedRequests:blocked,candidates:found.map(x=>({...x})),unsupportedWrites:unsupported,singleCandidate:found.length===1&&unsupported===0,externalAttempted:false,submitted:false,requiresReview:true}}};
}
