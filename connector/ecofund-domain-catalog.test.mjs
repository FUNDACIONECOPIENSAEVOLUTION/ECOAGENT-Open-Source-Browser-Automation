import test from 'node:test';
import assert from 'node:assert/strict';
import {ecofundCandidates,domainCatalog,origins,readURL,enableDomains,requestAllowed,restoreChildDomains} from './desktop-policy.mjs';
import {createReviewedDomainState} from './reviewed-domain-state.mjs';
test('29 exact ECOFUND sites are opt-in, not automatic write permissions',()=>{
 assert.equal(ecofundCandidates.length,29);
 assert.equal(new Set(ecofundCandidates).size,29);
 for(const origin of ecofundCandidates){
  assert.deepEqual(domainCatalog().find(r=>r.origin===origin),{origin,enabled:false});
  assert.equal(origins.includes(origin),false);assert.throws(()=>readURL(origin+'/'));
 }
 assert.throws(()=>enableDomains([...ecofundCandidates,'https://127.0.0.1']));
 assert.equal(ecofundCandidates.some(origin=>origins.includes(origin)),false);
 let saved=[];const state=createReviewedDomainState({catalog:domainCatalog,enable:enableDomains,store:{read:()=>saved,write:rows=>{saved=[...rows]}}});
 state.approve(ecofundCandidates);
 assert.equal(saved.length,29);
 for(const origin of ecofundCandidates){
  assert.equal(readURL(origin+'/').origin,origin);
  assert.throws(()=>readURL(origin+'.evil.test/'));
  assert.throws(()=>readURL(origin+'/?token=secret'));
  assert.equal(requestAllowed(origin+'/',origin,'GET'),true);
  for(const method of ['POST','PUT','PATCH','DELETE'])assert.equal(requestAllowed(origin+'/',origin,method),false);
 }
 restoreChildDomains(JSON.stringify(saved));
 assert.equal(ecofundCandidates.every(origin=>origins.includes(origin)),true);
});
