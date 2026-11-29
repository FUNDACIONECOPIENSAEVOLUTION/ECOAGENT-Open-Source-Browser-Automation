import test from 'node:test';
import assert from 'node:assert/strict';
import {createReviewedDomainState} from './reviewed-domain-state.mjs';
const site='https://example.com',cdn='https://cdn.example.com';
function boot(store){
 const enabled=new Set();
 const catalog=()=>[site,cdn].map(origin=>({origin,enabled:enabled.has(origin),...(origin===cdn?{purpose:'static-assets'}:{})}));
 const state=createReviewedDomainState({catalog,enable:list=>{for(const origin of list)enabled.add(origin);return catalog()},disable:list=>{for(const origin of list)enabled.delete(origin);return catalog()},store});
 return {state,catalog};
}
test('explicit catalog approvals survive recreation without changing their purpose',()=>{
 let saved=[];const store={read:()=>saved,write:rows=>{saved=[...rows]}};
 let b=boot(store);assert.equal(b.catalog().filter(r=>r.enabled).length,0);
 b.state.approve([site]);b=boot(store);assert.equal(b.catalog()[0].enabled,true);assert.equal(b.catalog()[1].enabled,false);
 b.state.approve([cdn]);b=boot(store);assert.deepEqual(b.catalog()[1],{origin:cdn,enabled:true,purpose:'static-assets'});
});
test('unknown, duplicate and corrupt entries fail closed; failed writes never enable sites',()=>{
 for(const stored of [[site,'https://unknown.example'],[site,site],null]){
  const b=boot({read:()=>stored,write:()=>{}});assert.equal(b.state.status(),'restore_failed');assert.equal(b.catalog().some(r=>r.enabled),false);
 }
 const b=boot({read:()=>[],write:()=>{throw Error('write failed')}});
 assert.throws(()=>b.state.approve([site]),/write failed/);assert.equal(b.catalog().some(r=>r.enabled),false);
 assert.throws(()=>b.state.approve(['https://unknown.example']));assert.throws(()=>b.state.approve([site,site]));
});
test('without local persistent storage the approvals remain temporary',()=>{
 const b=boot(null);b.state.approve([site]);assert.equal(b.state.status(),'temporary');assert.equal(boot(null).catalog().some(r=>r.enabled),false);
});

test('local catalog revocation persists and failed writes preserve prior authorization',()=>{
 let saved=[],fail=false;const store={read:()=>saved,write:rows=>{if(fail)throw Error('write failed');saved=[...rows]}};
 let b=boot(store);b.state.approve([site,cdn]);fail=true;assert.throws(()=>b.state.revoke([site]));assert.equal(b.catalog()[0].enabled,true);fail=false;
 b.state.revoke([site]);assert.equal(b.catalog()[0].enabled,false);assert.equal(b.catalog()[1].enabled,true);b=boot(store);assert.equal(b.catalog()[0].enabled,false);assert.equal(b.catalog()[1].enabled,true);
 assert.throws(()=>b.state.revoke([site,'https://unknown.example']));assert.equal(b.catalog()[1].enabled,true);
 b.state.revoke([cdn]);assert.equal(boot(store).catalog().some(r=>r.enabled),false);
});
