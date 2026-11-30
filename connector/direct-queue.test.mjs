import test from 'node:test';import assert from 'node:assert/strict';import {createDirectQueue} from './direct-queue.mjs';
test('direct inspection queue requires local operator and expires; only metadata retained',()=>{let now=0;const q=createDirectQueue({clock:()=>now,ttl:10,limit:2});assert.equal(q.authenticate('Bearer wrong'),false);assert.equal(q.authenticate('Bearer '+q.operatorKey()),true);assert.throws(()=>q.enqueue('http://example.org'));const j=q.enqueue('https://example.org');assert.equal(q.pending().length,1);assert.throws(()=>q.finish(j.id,{status:'completed',results:[]}));q.claim(j.id);assert.throws(()=>q.claim(j.id));q.finish(j.id,{status:'completed',results:[{op:'inspect',elements:[{id:1,tag:'input',type:'text',label:'Name',value:'secret'}]}]});assert.equal(q.status(j.id).result[0].elements[0].value,undefined);assert.throws(()=>q.finish(j.id,{status:'completed',results:[]}));now=10;assert.throws(()=>q.status(j.id))});

test('scroll is one bounded supervised operation; result cannot export page data',()=>{const q=createDirectQueue();assert.throws(()=>q.enqueue('https://example.org','left'));assert.throws(()=>q.enqueue('http://example.org','down'));const j=q.enqueue('https://example.org','down');assert.deepEqual(q.pending()[0].steps,[{op:'scroll',direction:'down'}]);assert.throws(()=>q.finish(j.id,{status:'completed',results:[{op:'scroll',ok:true}]}));q.claim(j.id);q.finish(j.id,{status:'completed',results:[{op:'scroll',ok:true,secret:'not retained'}]});assert.deepEqual(q.status(j.id).result,[{op:'scroll',ok:true}]);assert.throws(()=>q.claim(j.id));const k=q.enqueue('https://example.org','up');q.reject(k.id);assert.throws(()=>q.claim(k.id))});

test('open queues only reviewed public URL and stores boolean outcome',()=>{const q=createDirectQueue();for(const u of ['https://unknown.example/','https://example.org/?x=1','https://example.org/#x','http://example.org','https://user@example.org'])assert.throws(()=>q.open(u));const j=q.open('https://example.org/work');assert.deepEqual(q.pending()[0].steps,[{op:'open',url:'https://example.org/work'}]);q.claim(j.id);q.finish(j.id,{status:'completed',results:[{op:'open',ok:true,secret:'ignored'}]});assert.deepEqual(q.status(j.id).result,[{op:'open',ok:true}])});

test('inspection returns only reviewed same-origin link URLs without credentials, queries or fragments',()=>{const q=createDirectQueue();const j=q.enqueue('https://example.org');q.claim(j.id);const urls=['https://example.org/work','https://example.org/?token=secret','https://example.org/#private','https://www.undp.org/','https://user@example.org/','javascript:alert(1)'];q.finish(j.id,{status:'completed',results:[{op:'inspect',elements:urls.map((url,id)=>({id,tag:'a',type:'link',label:'Enlace público',url})).concat([{id:9,tag:'input',url:urls[0],value:'private'}])}]});const e=q.status(j.id).result[0].elements;assert.equal(e[0].url,urls[0]);assert.ok(e.slice(1).every(x=>x.url===undefined));assert.equal(e.at(-1).value,undefined);assert.equal(q.open(e[0].url).status,'pending')});

test('external document destinations are identified without exporting private link identifiers',()=>{const q=createDirectQueue();const j=q.enqueue('https://example.org');q.claim(j.id);q.finish(j.id,{status:'completed',results:[{op:'inspect',elements:[{id:0,tag:'a',externalOrigin:'https://drive.google.com',url:'https://drive.google.com/file/d/private/view'},{id:1,tag:'a',externalOrigin:'https://docs.google.com/forms/d/private'},{id:2,tag:'a',externalOrigin:'https://127.0.0.1'},{id:3,tag:'input',externalOrigin:'https://drive.google.com'}]}]});const e=q.status(j.id).result[0].elements;assert.equal(e[0].externalOrigin,'https://drive.google.com');assert.equal(e[0].url,undefined);assert.ok(e.slice(1).every(x=>x.externalOrigin===undefined))});

test('diagnostic distinguishes excluded automatic origins, active scope and expiration',()=>{let now=1000;const q=createDirectQueue({clock:()=>now,ttl:1000});const l=q.enqueue('https://www.linkedin.com'),j=q.enqueue('https://example.org');assert.equal(q.status(l.id).diagnostic.reason,'outside_automatic_scope');assert.equal(q.status(j.id).diagnostic.reason,'awaiting_extension');q.observePoll({version:'0.7.7',scope:'https://www.undp.org',inspectPublic:true,backgroundOpen:true,secret:'never retain'});assert.equal(q.status(j.id).diagnostic.reason,'inspection_scope_mismatch');assert.equal(q.status(j.id).diagnostic.extensionVersion,'0.7.7');q.observePoll({version:'0.7.7',scope:'https://example.org',inspectPublic:true});assert.equal(q.status(j.id).diagnostic.reason,'waiting_claim');q.claim(j.id);assert.equal(q.status(j.id).diagnostic.reason,'execution_unconfirmed');now=2000;assert.equal(q.status(l.id).status,'expired');assert.equal(q.status(l.id).diagnostic.reason,'not_claimed');assert.equal(q.status(j.id).diagnostic.reason,'execution_unconfirmed');assert.throws(()=>q.claim(j.id));assert.equal(q.pending().length,0);now+=900000;assert.throws(()=>q.status(j.id))});

test('health reports sanitized recent or stale polling without a job; completion requires positive evidence',()=>{let now=0;const q=createDirectQueue({clock:()=>now});assert.equal(q.health().pollState,'not_observed');q.observePoll({version:'0.7.7',scope:'https://example.org',inspectPublic:true,secret:'private'});assert.equal(q.health().pollState,'recent');assert.equal(q.health().extensionVersion,'0.7.7');assert.equal(q.health().secret,undefined);const j=q.open('https://example.org/');q.claim(j.id);q.finish(j.id,{status:'completed',results:[{op:'open',ok:false}]});assert.equal(q.status(j.id).status,'failed');const k=q.enqueue('https://example.org');q.claim(k.id);q.finish(k.id,{status:'completed',results:[]});assert.equal(q.status(k.id).status,'failed');now=91000;assert.equal(q.health().pollState,'stale')});

test('local cancellation affects only pending jobs and activity preserves prior expiry reason without page content',()=>{let now=1000;const q=createDirectQueue({clock:()=>now,ttl:100});const a=q.enqueue('https://www.instagram.com'),b=q.open('https://example.org/work'),c=q.enqueue('https://www.facebook.com');q.claim(b.id);assert.throws(()=>q.cancelPending(b.id));assert.equal(q.cancelPending(c.id).ok,true);assert.equal(q.status(c.id).status,'cancelled');assert.throws(()=>q.claim(c.id));now=1100;const list=q.activity();const expired=list.find(x=>x.id===a.id);assert.equal(expired.status,'expired');assert.equal(expired.diagnostic.priorReason,'outside_automatic_scope');assert.equal(expired.result,undefined);assert.equal(list.find(x=>x.id===b.id).diagnostic.reason,'execution_unconfirmed');assert.equal(q.pending().length,0);});

const sharedSnapshot='11111111-1111-4111-8111-111111111111';
function shared(q,elements,snapshot=sharedSnapshot){const j=q.enqueue('https://example.org');q.claim(j.id);q.finish(j.id,{status:'completed',results:[{op:'inspect',snapshot,elements}]});return j.id}
test('universal action uses one exact locally shared inspection and requires verified fill',()=>{
 const q=createDirectQueue();const source=shared(q,[{id:0,tag:'input',type:'text',label:'Project title'}]);
 assert.equal(q.sharedTabs()[0].actionAvailable,true);
 const j=q.action({source,element:0,op:'fill',value:'Synthetic text'});
 assert.equal(q.pending().length,0);
 assert.equal(q.pending({supervised:true})[0].steps[0].snapshot,sharedSnapshot);
 assert.equal(q.sharedTabs()[0].actionAvailable,false);
 assert.throws(()=>q.action({source,element:0,op:'fill',value:'duplicate'}));
 q.claim(j.id);q.finish(j.id,{status:'completed',results:[{op:'fill',ok:true,verified:true,value:'must not be returned'}]});
 assert.deepEqual(q.status(j.id).result,[{op:'fill',ok:true,verified:true}]);
 assert.throws(()=>q.claim(j.id));
});
test('universal rejects missing or expired inspection, duplicate identifiers, credentials and submit controls',()=>{
 let now=1000;const q=createDirectQueue({clock:()=>now,ttl:300000,limit:30});
 const auto=q.enqueue('https://example.org');q.claim(auto.id);q.finish(auto.id,{status:'completed',results:[{op:'inspect',elements:[{id:0,tag:'input',type:'text',label:'Title'}]}]});
 assert.throws(()=>q.action({source:auto.id,element:0,op:'fill',value:'text'}));
 for(const elements of [[{id:0,tag:'input',type:'password',label:'Password'}],[{id:0,tag:'button',type:'submit',label:'Apply'}],[{id:0,tag:'button',type:'button',label:'Publish'}],[{id:0,tag:'a',label:'Delete account'}],[{id:0,tag:'input',type:'text',label:'Title'},{id:0,tag:'input',type:'text',label:'Other'}]]){
 const source=shared(q,elements);
 assert.throws(()=>q.action({source,element:0,op:elements[0].tag==='input'?'fill':'click',...(elements[0].tag==='input'?{value:'x'}:{})}));
 }
 const source=shared(q,[{id:0,tag:'input',type:'text',label:'Title'}]);now+=120001;
 assert.throws(()=>q.action({source,element:0,op:'fill',value:'x'}));
});
test('universal click requires a shared non-submit control; unverified completion fails',()=>{
 const q=createDirectQueue();
 const source=shared(q,[{id:0,tag:'button',type:'button',label:'Expand details'}]);
 const click=q.action({source,element:0,op:'click'});q.claim(click.id);q.finish(click.id,{status:'completed',results:[{op:'click',ok:true}]});
 assert.equal(q.status(click.id).status,'completed');
 const next=shared(q,[{id:0,tag:'select',type:'select-one',label:'Country'}]);
 const fill=q.action({source:next,element:0,op:'fill',value:'Colombia'});q.claim(fill.id);q.finish(fill.id,{status:'completed',results:[{op:'fill',ok:true,verified:false}]});
 assert.equal(q.status(fill.id).status,'failed');
});

test('universal toggle accepts only exact radio or checkbox state and requires verification',()=>{
 const q=createDirectQueue();const source=shared(q,[{id:0,tag:'input',type:'radio',label:'Full time'}]);
 assert.throws(()=>q.action({source,element:0,op:'toggle',checked:false}));
 const j=q.action({source,element:0,op:'toggle',checked:true});assert.equal(q.pending().length,0);
 assert.equal(q.pending({supervised:true})[0].steps[0].checked,true);
 q.claim(j.id);q.finish(j.id,{status:'completed',results:[{op:'toggle',ok:true,verified:true}]});
 assert.equal(q.status(j.id).status,'completed');
});

test('supervised inspection and action work on a user-selected HTTPS site outside the automatic public catalog',()=>{
 const q=createDirectQueue();
 const job=q.enqueue('https://arbitrary-user-selected.example');
 q.claim(job.id);
 q.finish(job.id,{status:'completed',results:[{op:'inspect',snapshot:sharedSnapshot,elements:[{id:0,tag:'input',type:'text',label:'Project title'}]}]});
 const action=q.action({source:job.id,element:0,op:'fill',value:'Synthetic draft'});
 assert.equal(action.origin,'https://arbitrary-user-selected.example');
 assert.equal(q.pending().length,0);
 assert.equal(q.pending({supervised:true})[0].id,action.id);
});
