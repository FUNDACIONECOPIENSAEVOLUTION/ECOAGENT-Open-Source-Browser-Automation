import {createHash,randomUUID} from 'node:crypto';
import {mkdirSync,writeFileSync,openSync,closeSync,fsyncSync,readFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {submissionRedirect} from './submission-permit.mjs';
export function storeReceipt({entry,url,bytes,mime,directory,demo=false}){
 const type=String(mime||'').split(';')[0].trim().toLowerCase();
 const ext={'application/pdf':'pdf','text/plain':'txt'}[type];
 if(!ext||!Buffer.isBuffer(bytes)||!bytes.length||bytes.length>10*1024*1024)throw Error('Unsupported receipt');
 if(ext==='pdf'&&!bytes.subarray(0,5).equals(Buffer.from('%PDF-')))throw Error('Invalid PDF signature');
 const id=randomUUID(),sha256=createHash('sha256').update(bytes).digest('hex'),name=id+'.'+ext;
 const meta={id,submission:entry.id,source:url,name,size:bytes.length,sha256,mimeType:type,demo,downloaded:true,confirmed:false,submitted:false};
 if(!demo){
  if(!directory)throw Error('Receipt storage missing');mkdirSync(directory,{recursive:true,mode:0o700});
  for(const [file,data] of [[name,bytes],[id+'.json',JSON.stringify(meta)]]){
   const fd=openSync(join(directory,file),'wx',0o600);try{writeFileSync(fd,data);fsyncSync(fd)}finally{closeSync(fd)}
  }
 }
 return meta;
}

// Store a bounded text capture of the current response only when explicitly requested.
// A capture is evidence for review, not an official receipt or a confirmed application.
const submissionIdPattern=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function responseEvidencePath(directory,id){
 if(!directory||!submissionIdPattern.test(String(id)))throw Error('Invalid response evidence');
 return join(directory,id+'.response.json');
}
export function responseEvidenceMetadata(directory,id){
 const path=responseEvidencePath(directory,id);
 if(!existsSync(path))return null;
 const x=JSON.parse(readFileSync(path,'utf8'));
 if(x.submission!==id||x.kind!=='response_capture'||!Array.isArray(x.capture)||x.capture.length!==3||x.capture.some(v=>typeof v!=='string')||x.capture[1].length>300||x.capture[2].length>12000||x.capture[0].length>2048||!Number.isInteger(x.httpStatus)||x.httpStatus<200||x.httpStatus>=300||x.evidenceSHA256!==createHash('sha256').update(JSON.stringify(x.capture)).digest('hex'))throw Error('Stored response evidence requires local review');
 return {kind:'response_capture',submission:id,httpStatus:x.httpStatus,evidenceSHA256:x.evidenceSHA256,evidenceFile:id+'.response.json',evidenceStored:true,confirmed:false,submitted:false};
}
export function storeResponseEvidence({entry,url,title,body,directory}){
 const status=entry?.responseStatus??entry?.httpStatus;
 const direct=entry?.endpoint===url&&entry?.responseURL==null&&entry?.responseStatus==null;
 const redirected=typeof url==='string'&&entry?.responseURL===url&&submissionRedirect(url,entry.endpoint,entry.httpStatus)===url;
 if(!entry?.attempted||!Number.isInteger(status)||status<200||status>=300||!(direct||redirected)||typeof url!=='string'||url.length>2048||typeof title!=='string'||title.length>300||typeof body!=='string'||body.length>12000)throw Error('Invalid response evidence');
 const capture=[url,title,body],evidenceSHA256=createHash('sha256').update(JSON.stringify(capture)).digest('hex');
 const meta={kind:'response_capture',submission:entry.id,httpStatus:status,evidenceSHA256,confirmed:false,submitted:false};
 if(entry.demo)return {...meta,evidenceStored:false,demo:true};
 const path=responseEvidencePath(directory,entry.id);
 mkdirSync(directory,{recursive:true,mode:0o700});
 if(!existsSync(path)){
  const fd=openSync(path,'wx',0o600);
  try{writeFileSync(fd,JSON.stringify({...meta,capture}));fsyncSync(fd)}finally{closeSync(fd)}
 }
 const prior=responseEvidenceMetadata(directory,entry.id);
 if(prior.evidenceSHA256!==evidenceSHA256||prior.httpStatus!==status)throw Error('Stored response evidence requires local review');
 return prior;
}
