import {publicFetch} from './public-network.mjs';
import {maxDocumentBytes} from './document-vault.mjs';
const supported=/\.(pdf|docx|xlsx|pptx|txt|csv|png|jpg|jpeg|webp)$/i;
// Exact HTTPS origins only. A deployment may explicitly configure another verified file host.
export function fileOrigins(raw=process.env.ECOAGENT_CHATGPT_FILE_ORIGINS||'https://files.oaiusercontent.com'){
 const result=new Set();
 for(const item of raw.split(',').map(s=>s.trim()).filter(Boolean)){
  let u;try{u=new URL(item)}catch{throw Error('Invalid ChatGPT file origin')}
  if(u.protocol!=='https:'||u.username||u.password||u.port||u.pathname!=='/'||u.search||u.hash)throw Error('Invalid ChatGPT file origin');
  result.add(u.origin);
 }
 return result;
}
export async function importChatGPTFile(vault,file,{name,origins=fileOrigins(),fetchFile=publicFetch}={}){
 if(!file||typeof file.file_id!=='string'||!file.file_id||file.file_id.length>512)throw Error('Invalid ChatGPT file reference');
 const filename=file.file_name||name;
 if(typeof filename!=='string'||filename.length>180||!supported.test(filename)||/[\\/\u0000-\u001f\u007f]/.test(filename))throw Error('Invalid file metadata');
 let u;try{u=new URL(file.download_url)}catch{throw Error('Invalid ChatGPT file reference')}
 if(u.protocol!=='https:'||u.username||u.password||u.port||u.hash||!origins.has(u.origin))throw Error('ChatGPT file origin not approved');
 // Do not follow redirects, log signed URLs, or send cookies/authorization headers.
 const response=await fetchFile(u.href,{method:'GET',allowedMethods:['GET'],maxBytes:maxDocumentBytes,timeout:20000});
 let bytes;
 try{
  if(response.status()!==200)throw Error('ChatGPT file download failed');
  const contentType=(response.headers()['content-type']||'').split(';')[0].trim().toLowerCase();
  if(contentType==='text/html'||contentType==='application/json')throw Error('ChatGPT file download failed');
  bytes=await response.body();
  if(!Buffer.isBuffer(bytes)||!bytes.length||bytes.length>maxDocumentBytes)throw Error('Invalid file metadata');
  if(/\.pdf$/i.test(filename)&&bytes.subarray(0,5).toString('ascii')!=='%PDF-')throw Error('ChatGPT file signature mismatch');
  if(/\.(docx|xlsx|pptx)$/i.test(filename)&&!bytes.subarray(0,4).equals(Buffer.from([0x50,0x4b,0x03,0x04])))throw Error('ChatGPT file signature mismatch');
  return {document:vault.add(filename,bytes),received:true,submitted:false};
 }finally{if(Buffer.isBuffer(bytes))bytes.fill(0);await response.dispose()}
}
