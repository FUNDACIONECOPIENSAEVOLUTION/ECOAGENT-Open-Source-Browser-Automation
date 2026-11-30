import {createHash} from 'node:crypto';
// Inspect a browser-generated request only. Never send, retain or expose its body.
// A probe is not an approval or evidence of submission.
export async function ajaxProbeMetadata({url,origin,method,type,mainFrame,body,contentType}){
 try{
  const u=new URL(url);
  if(u.protocol!=='https:'||u.origin!==origin||u.username||u.password||u.port||u.search||u.hash||u.href.length>1024||method!=='POST'||!['xhr','fetch'].includes(type)||mainFrame!==true||!Buffer.isBuffer(body)||!body.length||body.length>55*1024*1024)return null;
  if(typeof contentType!=='string'||contentType.length>512)return null;
  const mime=contentType.split(';')[0].trim().toLowerCase();
  if(!['application/json','application/x-www-form-urlencoded','multipart/form-data'].includes(mime))return null;
  // The browser generates a fresh boundary for each FormData serialization.
  // Bind ordered names, exact text, file names, MIME types, lengths and bytes
  // rather than treating a random boundary as applicant data.
  if(mime==='multipart/form-data'){
   if(!/^multipart\/form-data\s*;\s*boundary=(?:"[A-Za-z0-9_'()+,.\-\/:=?]{1,70}"|[A-Za-z0-9_'()+,.\-\/:=?]{1,70})$/i.test(contentType))return null;
   const data=await new Request('https://example.org/',{method:'POST',headers:{'content-type':contentType},body}).formData();
   const entries=[];let fileBytes=0,files=0;
   for(const [key,value] of data){
    if(entries.length>=1000||key.length>1024)return null;
    if(typeof value==='string')entries.push([key,'text',value]);
    else{
     if(++files>16||value.name.length>1024||value.type.length>256)return null;
     fileBytes+=value.size;if(fileBytes>55*1024*1024)return null;
     entries.push([key,'file',value.name,value.type,value.size,createHash('sha256').update(Buffer.from(await value.arrayBuffer())).digest('hex')]);
    }
   }
   if(!entries.length)return null;
   const canonical=JSON.stringify(entries),bytes=Buffer.byteLength(canonical)+fileBytes;
   if(bytes>55*1024*1024)return null;
   return {endpoint:u.href,method,type,mime,bytes,digest:createHash('sha256').update(canonical).digest('hex')};
  }
  return {endpoint:u.href,method,type,mime,bytes:body.length,digest:createHash('sha256').update(body).digest('hex')};
 }catch{return null}
}
export function createAjaxProbe(origin){
 const found=[];let blocked=0,unsupported=0,pending=0;
 return {async observe(request){blocked++;if(!['POST','PUT','PATCH','DELETE'].includes(request.method))return;pending++;try{const m=await ajaxProbeMetadata({...request,origin});if(!m){unsupported++;return}if(found.length<5)found.push(m);else unsupported++}finally{pending--}},
 result(){return {blockedRequests:blocked,candidates:found.map(x=>({...x})),unsupportedWrites:unsupported,pendingWrites:pending,singleCandidate:found.length===1&&unsupported===0&&pending===0,externalAttempted:false,submitted:false,requiresReview:true}}};
}

// Executable candidates are bound to raw bytes or canonical multipart fields.
export function executableAjaxCandidate(candidate){
 if(!candidate||candidate.method!=='POST'||!['xhr','fetch'].includes(candidate.type)||!['application/json','application/x-www-form-urlencoded','multipart/form-data'].includes(candidate.mime)||!Number.isSafeInteger(candidate.bytes)||candidate.bytes<1||candidate.bytes>55*1024*1024||!(/^[a-f0-9]{64}$/).test(candidate.digest))return false;
 try{const u=new URL(candidate.endpoint);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&!u.search&&!u.hash&&u.href===candidate.endpoint&&!/(?:^|\/)(?:login|logout|auth|oauth|password|reset|payment|payments|checkout|billing|token|captcha)(?:\/|$)/i.test(u.pathname)}catch{return false}
}
export function createAjaxExecutionPermit(candidate,origin){
 if(!executableAjaxCandidate(candidate)||new URL(candidate.endpoint).origin!==origin)throw Error('AJAX candidate unsupported');
 let used=false,rejected=false,checking=false;
 return {
  async consume(request){
   if(used||rejected)return false;
   if(!['POST','PUT','PATCH','DELETE'].includes(request.method))return false;
   if(checking){rejected=true;return false}
   checking=true;
   try{
    const actual=await ajaxProbeMetadata({...request,origin});
    if(used||rejected||!actual||Object.keys(candidate).some(k=>actual[k]!==candidate[k])){rejected=true;return false}
    used=true;return true;
   }finally{checking=false}
  },
  used:()=>used,rejected:()=>rejected,cancel:()=>{rejected=true}
 };
}
