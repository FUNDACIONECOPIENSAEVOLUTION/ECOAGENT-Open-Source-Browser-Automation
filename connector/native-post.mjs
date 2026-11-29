import {createHash} from 'node:crypto';
const normalize=s=>String(s).replace(/\r\n|\r|\n/g,'\r\n');
// Compare only the actual bounded native browser POST with the approved form.
// Never return or log request values or file contents.
export async function nativePostMatches({body,contentType,enctype,digest}){
 try{
  if(!Buffer.isBuffer(body)||body.length>55*1024*1024||typeof contentType!=='string'||contentType.length>512||!['multipart/form-data','application/x-www-form-urlencoded'].includes(enctype)||contentType.split(';')[0].trim().toLowerCase()!==enctype||!(/^[a-f0-9]{64}$/).test(digest))return false;
  const data=await new Request('https://example.org/',{method:'POST',headers:{'content-type':contentType},body}).formData();
  const entries=[];for(const [key,value] of data){if(typeof value==='string')entries.push([normalize(key),normalize(value)]);else entries.push([normalize(key),value.name,value.size,createHash('sha256').update(Buffer.from(await value.arrayBuffer())).digest('hex')]);if(entries.length>1000)return false}
  return createHash('sha256').update(JSON.stringify(entries)).digest('hex')===digest;
 }catch{return false}
}
