import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createDocumentVault,maxDocumentBytes} from './document-vault.mjs';
import {fileOrigins,importChatGPTFile} from './chatgpt-file-import.mjs';
const origins=fileOrigins('https://files.oaiusercontent.com');
const file={download_url:'https://files.oaiusercontent.com/file?synthetic=1',file_id:'file_fixture',file_name:'fixture.pdf'};
const pdf=Buffer.from('%PDF-1.4\nsynthetic fixture');
function fixture(bytes=pdf,status=200,type='application/pdf'){return {status:()=>status,headers:()=>({'content-type':type}),body:async()=>Buffer.from(bytes),dispose:async()=>{}}}
test('native file reference imports original bytes and digest, never submits',async()=>{
 const vault=createDocumentVault();let request;
 const r=await importChatGPTFile(vault,file,{origins,fetchFile:async(url,opts)=>{request={url,opts};return fixture()}});
 assert.equal(r.received,true);assert.equal(r.submitted,false);assert.equal(r.document.size,pdf.length);
 assert.equal(r.document.sha256,createHash('sha256').update(pdf).digest('hex'));
 assert.deepEqual(vault.get(r.document.id).buffer,pdf);assert.equal(request.opts.maxBytes,maxDocumentBytes);assert.deepEqual(request.opts.allowedMethods,['GET']);assert.equal(request.opts.headers,undefined);
});
test('unapproved origins, private URLs, insecure URLs and path filenames never fetch',async()=>{
 const vault=createDocumentVault();let calls=0;const fetchFile=async()=>{calls++;return fixture()};
 for(const download_url of ['https://evil.example/file','https://files.oaiusercontent.com.evil.example/file','http://files.oaiusercontent.com/file','https://127.0.0.1/file','https://user@files.oaiusercontent.com/file']){
  await assert.rejects(importChatGPTFile(vault,{...file,download_url},{origins,fetchFile}),/origin not approved/);
 }
 await assert.rejects(importChatGPTFile(vault,{...file,file_name:'../fixture.pdf'},{origins,fetchFile}),/Invalid file metadata/);
 assert.equal(calls,0);assert.equal(vault.list().length,0);
});
test('redirect, HTML response, signature mismatch and missing file name fail closed',async()=>{
 const vault=createDocumentVault();
 for(const res of [fixture(pdf,302),fixture(pdf,200,'text/html'),fixture(Buffer.from('not pdf'))]){
  await assert.rejects(importChatGPTFile(vault,file,{origins,fetchFile:async()=>res}));
 }
 await assert.rejects(importChatGPTFile(vault,{...file,file_name:undefined},{origins,fetchFile:async()=>fixture()}),/Invalid file metadata/);
 assert.equal(vault.list().length,0);
 const r=await importChatGPTFile(vault,{...file,file_name:undefined},{name:'fallback.pdf',origins,fetchFile:async()=>fixture()});
 assert.equal(r.document.name,'fallback.pdf');
});
test('origin configuration is exact HTTPS without path, port or userinfo',()=>{
 assert.throws(()=>fileOrigins('http://files.oaiusercontent.com'));assert.throws(()=>fileOrigins('https://files.oaiusercontent.com/path'));assert.throws(()=>fileOrigins('https://files.oaiusercontent.com:8443'));assert.throws(()=>fileOrigins('https://user@files.oaiusercontent.com'));
});
