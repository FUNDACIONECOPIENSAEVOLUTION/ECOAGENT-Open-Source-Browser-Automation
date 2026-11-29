import {randomUUID,createHash} from 'node:crypto';
import {basename,extname} from 'node:path';
export const maxDocumentBytes=25*1024*1024;
const types={'.pdf':'application/pdf','.docx':'application/vnd.openxmlformats-officedocument.wordprocessingml.document','.xlsx':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','.pptx':'application/vnd.openxmlformats-officedocument.presentationml.presentation','.txt':'text/plain','.csv':'text/csv','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg'};
export function createDocumentVault({clock=Date.now,ttl=900000,limit=4,maxTotal=50*1024*1024,store=null}={}){
 const docs=new Map();let status=store?'ready':'temporary';
 function metadata(d){const {buffer,...meta}=d;return meta}
 function validate(name,buffer){
  if(typeof name!=='string'||name!==basename(name)||/[\\/\u0000-\u001f\u007f]/.test(name)||name.length>180||!Buffer.isBuffer(buffer)||!buffer.length||buffer.length>maxDocumentBytes)throw Error('Invalid file name or size');
  const mimeType=types[extname(name).toLowerCase()];if(!mimeType)throw Error('File type not permitted');return mimeType;
 }
 function digest(buffer){return createHash('sha256').update(buffer).digest('hex')}
 function persist(rows){
  if(status==='restore_failed')throw Error('Protected document store requires local review');
  if(store)store.write(rows.map(d=>({...metadata(d),data:d.buffer.toString('base64')})));
 }
 function expire(){
  const expired=[...docs.values()].filter(d=>clock()>=d.expires);
  if(!expired.length)return;
  for(const d of expired){d.buffer.fill(0);docs.delete(d.id)}
  persist([...docs.values()]);
 }
 if(store){
  const restored=[];let total=0;
  try{
   const rows=store.read();
   if(!Array.isArray(rows)||rows.length>limit)throw Error('Invalid protected document records');
   const seen=new Set();
   for(const r of rows){
    if(!r||typeof r.id!=='string'||!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(r.id)||seen.has(r.id)||!Number.isSafeInteger(r.expires)||r.expires>clock()+ttl||!Number.isSafeInteger(r.size)||r.size<1||r.size>maxDocumentBytes||typeof r.data!=='string'||r.data.length!==4*Math.ceil(r.size/3))throw Error('Invalid protected document metadata');
    seen.add(r.id);total+=r.size;if(total>maxTotal)throw Error('Protected document capacity exceeded');
    const buffer=Buffer.from(r.data,'base64');
    try{
     const mimeType=validate(r.name,buffer);if(buffer.length!==r.size||buffer.toString('base64')!==r.data||mimeType!==r.mimeType||digest(buffer)!==r.sha256)throw Error('Protected document integrity mismatch');
     if(clock()<r.expires)restored.push({id:r.id,name:r.name,mimeType,size:r.size,sha256:r.sha256,expires:r.expires,buffer});
     else buffer.fill(0);
    }catch(e){buffer.fill(0);throw e}
   }
   if(restored.length!==rows.length)persist(restored);
   for(const d of restored)docs.set(d.id,d);
  }catch{for(const d of restored)d.buffer.fill(0);docs.clear();status='restore_failed'}
 }
 return {
 status:()=>status,
 add(name,buffer){
  expire();const mimeType=validate(name,buffer),sha256=digest(buffer);
  // Re-ingesting exact original bytes is explicit renewal, never a metadata-only extension.
  // Keep the existing ID; previously issued approvals retain their original deadlines.
  const same=[...docs.values()].find(d=>d.name===name&&d.mimeType===mimeType&&d.size===buffer.length&&d.sha256===sha256&&d.buffer.equals(buffer));
  if(same){
   const renewed={...same,expires:clock()+ttl};
   persist([...docs.values()].map(d=>d.id===same.id?renewed:d));
   docs.set(same.id,renewed);return metadata(renewed);
  }
  if(docs.size>=limit||[...docs.values()].reduce((n,d)=>n+d.size,0)+buffer.length>maxTotal)throw Error('Document vault full');
  const id=randomUUID(),d={id,name,mimeType,size:buffer.length,sha256,expires:clock()+ttl,buffer:Buffer.from(buffer)};
  try{persist([...docs.values(),d])}catch(e){d.buffer.fill(0);throw e}
  docs.set(id,d);return metadata(d);
 },
 list(){expire();return [...docs.values()].map(metadata)},
 get(id){expire();const d=docs.get(id);if(!d)throw Error('Document missing or expired');return {...metadata(d),buffer:Buffer.from(d.buffer)}},
 remove(id){expire();const d=docs.get(id);if(!d)return false;persist([...docs.values()].filter(v=>v.id!==id));d.buffer.fill(0);return docs.delete(id)}
 };
}
