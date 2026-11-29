import test from 'node:test';import assert from 'node:assert/strict';import {mkdtempSync,readFileSync,rmSync,writeFileSync,existsSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';import {storeReceipt,storeResponseEvidence,responseEvidenceMetadata} from './receipt-store.mjs';
test('original bytes persist with metadata and no confirmation',()=>{const directory=mkdtempSync(join(tmpdir(),'ecoagent-receipt-'));try{const bytes=Buffer.from('receipt test');const r=storeReceipt({entry:{id:'test'},url:'https://example.org/receipt',bytes,mime:'text/plain',directory});assert.deepEqual(readFileSync(join(directory,r.name)),bytes);assert.equal(r.confirmed,false);assert.equal(JSON.parse(readFileSync(join(directory,r.id+'.json'))).sha256,r.sha256);assert.throws(()=>storeReceipt({entry:{id:'test'},url:'https://example.org/receipt',bytes,mime:'application/pdf',directory}))}finally{rmSync(directory,{recursive:true,force:true})}});

test('response captures survive restart without becoming official receipts',()=>{
 const directory=mkdtempSync(join(tmpdir(),'ecoagent-response-'));
 const entry={id:'9de92211-3d90-45c7-90aa-b607a94cfca1',attempted:true,httpStatus:200,endpoint:'https://example.org/apply',demo:false};
 const args={entry,url:entry.endpoint,title:'Application response',body:'Reference TEST-123',directory};
 try{
  const first=storeResponseEvidence(args);
  assert.equal(first.evidenceStored,true);assert.equal(first.confirmed,false);assert.equal(first.submitted,false);
  assert.deepEqual(responseEvidenceMetadata(directory,entry.id),first);
  assert.deepEqual(storeResponseEvidence(args),first);
  assert.equal(JSON.parse(readFileSync(join(directory,first.evidenceFile),'utf8')).capture[2],args.body);
  assert.throws(()=>storeResponseEvidence({...args,body:'different response'}));
  assert.throws(()=>storeResponseEvidence({...args,entry:{...entry,httpStatus:303}}));
  assert.throws(()=>storeResponseEvidence({...args,url:'https://other.example/'}));
  assert.throws(()=>storeResponseEvidence({...args,entry:{...entry,id:'../escape'}}));
  const demo={...entry,id:'9de92211-3d90-45c7-90aa-b607a94cfca2',demo:true};
  const d=storeResponseEvidence({...args,entry:demo});assert.equal(d.evidenceStored,false);assert.equal(existsSync(join(directory,demo.id+'.response.json')),false);
  const path=join(directory,first.evidenceFile);const data=JSON.parse(readFileSync(path,'utf8'));data.capture[2]='changed';writeFileSync(path,JSON.stringify(data));assert.throws(()=>responseEvidenceMetadata(directory,entry.id));
 }finally{rmSync(directory,{recursive:true,force:true})}
});

test('validated post redirect can persist response evidence without claiming receipt confirmation',()=>{
 const directory=mkdtempSync(join(tmpdir(),'ecoagent-redirect-'));
 try{const entry={id:'9de92211-3d90-45c7-90aa-b607a94cfca3',attempted:true,httpStatus:303,endpoint:'https://example.org/apply',responseURL:'https://example.org/thanks',responseStatus:200,demo:false};
 const args={entry,url:entry.responseURL,title:'Thanks',body:'Reference TEST-456',directory};
 const result=storeResponseEvidence(args);assert.equal(result.httpStatus,200);assert.equal(result.submitted,false);assert.equal(result.confirmed,false);assert.deepEqual(responseEvidenceMetadata(directory,entry.id),result);
 for(const invalid of [{...entry,httpStatus:307},{...entry,responseStatus:400},{...entry,responseURL:'https://other.example.org/thanks'},{...entry,responseURL:'https://example.org/thanks?token=123'}])assert.throws(()=>storeResponseEvidence({...args,entry:invalid,url:invalid.responseURL}));
 }finally{rmSync(directory,{recursive:true,force:true})}
});
