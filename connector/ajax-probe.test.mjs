import test from 'node:test';
import assert from 'node:assert/strict';
import {createAjaxProbe,ajaxProbeMetadata,createAjaxExecutionPermit,executableAjaxCandidate} from './ajax-probe.mjs';
const origin='https://example.org',request={url:origin+'/submit',origin,method:'POST',type:'fetch',mainFrame:true,body:Buffer.from('{"private":"synthetic"}'),contentType:'application/json'};
test('AJAX probe emits bounded metadata without retaining or exposing request values',()=>{
 const p=createAjaxProbe(origin);p.observe(request);const r=p.result();
 assert.equal(r.singleCandidate,true);assert.equal(r.externalAttempted,false);assert.equal(r.submitted,false);
 assert.equal(r.candidates[0].bytes,request.body.length);assert.equal(r.candidates[0].digest.length,64);assert.ok(!JSON.stringify(r).includes('synthetic'));
});
test('reject off-origin, credentialed, queried, non-POST, frame and unsupported payloads',()=>{
 for(const patch of [{url:'https://other.org/submit'},{url:origin+'/submit?token=x'},{url:'https://user@example.org/submit'},{method:'PUT'},{type:'document'},{mainFrame:false},{body:null},{body:Buffer.alloc(0)},{contentType:'text/plain'}])assert.equal(ajaxProbeMetadata({...request,...patch}),null);
 const p=createAjaxProbe(origin);p.observe(request);p.observe({...request,method:'PATCH'});assert.equal(p.result().singleCandidate,false);assert.equal(p.result().unsupportedWrites,1);p.observe(request);assert.equal(p.result().candidates.length,2);
});

test('execute only one matching AJAX request; reject changed payloads and off-origin requests',()=>{
 const candidate=ajaxProbeMetadata(request);
 assert.equal(executableAjaxCandidate(candidate),true);
 const permit=createAjaxExecutionPermit(candidate,origin);
 assert.equal(permit.consume({...request,method:'GET'}),false);
 assert.equal(permit.consume(request),true);
 assert.equal(permit.consume(request),false);
 for(const patch of [{body:Buffer.from('changed')},{url:origin+'/other'},{url:'https://other.org/submit'},{mainFrame:false},{contentType:'application/x-www-form-urlencoded'},{method:'PUT'}]){
  const p=createAjaxExecutionPermit(candidate,origin);assert.equal(p.consume({...request,...patch}),false);assert.equal(p.rejected(),true);assert.equal(p.consume(request),false);
 }
 for(const patch of [{mime:'multipart/form-data'},{endpoint:origin+'/auth/login'},{endpoint:origin+'/submit?token=x'},{digest:'invalid'}])assert.equal(executableAjaxCandidate({...candidate,...patch}),false);
 assert.throws(()=>createAjaxExecutionPermit(candidate,'https://other.org'));
 const cancelled=createAjaxExecutionPermit(candidate,origin);cancelled.cancel();assert.equal(cancelled.consume(request),false);
});
