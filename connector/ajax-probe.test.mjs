import test from 'node:test';
import assert from 'node:assert/strict';
import {createAjaxProbe,ajaxProbeMetadata,createAjaxExecutionPermit,executableAjaxCandidate} from './ajax-probe.mjs';
const origin='https://example.org',request={url:origin+'/submit',origin,method:'POST',type:'fetch',mainFrame:true,body:Buffer.from('{"private":"synthetic"}'),contentType:'application/json'};
test('AJAX probe emits bounded metadata without retaining or exposing request values',async()=>{
 const p=createAjaxProbe(origin);await p.observe(request);const r=p.result();
 assert.equal(r.singleCandidate,true);assert.equal(r.externalAttempted,false);assert.equal(r.submitted,false);
 assert.equal(r.candidates[0].bytes,request.body.length);assert.equal(r.candidates[0].digest.length,64);assert.ok(!JSON.stringify(r).includes('synthetic'));
});
test('reject off-origin, credentialed, queried, non-POST, frame and unsupported payloads',async()=>{
 for(const patch of [{url:'https://other.org/submit'},{url:origin+'/submit?token=x'},{url:'https://user@example.org/submit'},{method:'PUT'},{type:'document'},{mainFrame:false},{body:null},{body:Buffer.alloc(0)},{contentType:'text/plain'}])assert.equal(await ajaxProbeMetadata({...request,...patch}),null);
 const p=createAjaxProbe(origin);await p.observe(request);await p.observe({...request,method:'PATCH'});assert.equal(p.result().singleCandidate,false);assert.equal(p.result().unsupportedWrites,1);await p.observe(request);assert.equal(p.result().candidates.length,2);
});

test('execute only one matching AJAX request; reject changed payloads and off-origin requests',async()=>{
 const candidate=await ajaxProbeMetadata(request);
 assert.equal(executableAjaxCandidate(candidate),true);
 const permit=createAjaxExecutionPermit(candidate,origin);
 assert.equal(await permit.consume({...request,method:'GET'}),false);
 assert.equal(await permit.consume(request),true);
 assert.equal(await permit.consume(request),false);
 for(const patch of [{body:Buffer.from('changed')},{url:origin+'/other'},{url:'https://other.org/submit'},{mainFrame:false},{contentType:'application/x-www-form-urlencoded'},{method:'PUT'}]){
  const p=createAjaxExecutionPermit(candidate,origin);assert.equal(await p.consume({...request,...patch}),false);assert.equal(p.rejected(),true);assert.equal(await p.consume(request),false);
 }
 for(const patch of [{mime:'text/plain'},{endpoint:origin+'/auth/login'},{endpoint:origin+'/submit?token=x'},{digest:'invalid'}])assert.equal(executableAjaxCandidate({...candidate,...patch}),false);
 assert.throws(()=>createAjaxExecutionPermit(candidate,'https://other.org'));
 const cancelled=createAjaxExecutionPermit(candidate,origin);cancelled.cancel();assert.equal(await cancelled.consume(request),false);
});

async function multipart({text='Applicant text',filename='cv.txt',mime='text/plain',content='synthetic document',reverse=false}={}){
 const f=new FormData(),file=new File([content],filename,{type:mime});
 if(reverse){f.append('cv',file);f.append('name',text)}else{f.append('name',text);f.append('cv',file)}
 const r=new Request(origin+'/submit',{method:'POST',body:f});
 return {...request,body:Buffer.from(await r.arrayBuffer()),contentType:r.headers.get('content-type')};
}
test('multipart boundaries may change but no field or document content may change',async()=>{
 const first=await multipart(),second=await multipart();
 assert.notEqual(first.contentType,second.contentType);
 const c=await ajaxProbeMetadata(first);assert.ok(c);assert.equal(c.mime,'multipart/form-data');assert.deepEqual(await ajaxProbeMetadata(second),c);
 assert.ok(!JSON.stringify(c).includes('cv.txt'));assert.ok(!JSON.stringify(c).includes('Applicant text'));
 const p=createAjaxExecutionPermit(c,origin);assert.equal(await p.consume(second),true);assert.equal(await p.consume(first),false);
 for(const patch of [{text:'changed'},{filename:'other.txt'},{mime:'application/octet-stream'},{content:'altered document'},{reverse:true}]){
  const changed=await multipart(patch),permit=createAjaxExecutionPermit(c,origin);
  assert.equal(await permit.consume(changed),false);assert.equal(permit.rejected(),true);
 }
 assert.equal(await ajaxProbeMetadata({...first,contentType:'multipart/form-data; boundary=wrong'}),null);
 const concurrent=createAjaxExecutionPermit(c,origin);
 assert.deepEqual(await Promise.all([concurrent.consume(first),concurrent.consume(second)]),[false,false]);
 const cancelled=createAjaxExecutionPermit(c,origin),pending=cancelled.consume(first);cancelled.cancel();assert.equal(await pending,false);
});
