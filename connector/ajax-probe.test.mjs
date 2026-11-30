import test from 'node:test';
import assert from 'node:assert/strict';
import {createAjaxProbe,ajaxProbeMetadata} from './ajax-probe.mjs';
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
