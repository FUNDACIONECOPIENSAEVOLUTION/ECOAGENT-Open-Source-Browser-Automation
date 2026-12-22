import test from 'node:test';
import assert from 'node:assert/strict';
import {instantRead} from './instant-reader.mjs';
const u='https://example.org/';
const ok={status:200,outcome:'ok',title:'Public page',text:'General material. Funding applications now open. More information.',links:[{url:u,label:'Funding'}],fields:[{label:'Private field'}]};
test('compact mode retains provenance, relevant excerpts, not fields',async()=>{const r=await instantRead([u],async()=>ok,{focus:'funding'});assert.equal(r.pages[0].url,u);assert.match(r.pages[0].excerpt,/Funding/);assert.equal(r.pages[0].fields,undefined);assert.equal(r.untrustedPageContent,true);assert.equal(r.allAccessible,true)});
test('deny unknown origins before any read',async()=>{let calls=0;await assert.rejects(instantRead(['https://unapproved.example/'],async()=>{calls++;return ok}));assert.equal(calls,0)});
test('denials and rate limits preserve handoff and stop',async()=>{let calls=0;const r=await instantRead([u,'https://example.org/next','https://www.undp.org/','https://www.grants.gov/'],async()=>{calls++;return {status:calls===1?403:429}});assert.equal(calls,2);assert.equal(r.pages[1].outcome,'skipped_access_denied');assert.equal(r.stopReason,'rate_limited');assert.equal(r.complete,false)});
test('bounded output and no additional model calls',async()=>{const r=await instantRead([u],async()=>({...ok,text:'hello '.repeat(900),links:Array.from({length:25},(_,i)=>({url:u+'a'.repeat(1900)+i,label:'funding'}))}));assert.ok(JSON.stringify(r).length<=12000);assert.ok(r.pages[0].excerpt.length<=800)});

test('offline network failure stops batch without retry or leaking exception',async()=>{
 const calls=[];
 const r=await instantRead([u,'https://example.org/next','https://www.undp.org/'],async url=>{
  calls.push(url);if(calls.length===2)throw Error('synthetic private diagnostic');return ok;
 });
 assert.deepEqual(calls,[u,'https://example.org/next']);
 assert.equal(r.complete,false);assert.equal(r.allAccessible,false);
 assert.equal(r.stopReason,'read_failed');assert.equal(r.pages[1].nextAction,'inspect_connection');
 assert.ok(!JSON.stringify(r).includes('synthetic private diagnostic'));
});
test('offline authentication denial suppresses content and skips same origin',async()=>{
 const calls=[];
 const r=await instantRead([u,'https://example.org/next','https://www.undp.org/'],async url=>{
  calls.push(url);return url===u?{...ok,status:401,text:'synthetic private content'}:ok;
 });
 assert.deepEqual(calls,[u,'https://www.undp.org/']);
 assert.equal(r.complete,true);assert.equal(r.allAccessible,false);
 assert.deepEqual(r.manualReview,[u,'https://example.org/next']);
 assert.equal(r.pages[0].excerpt,undefined);assert.equal(r.pages[0].links,undefined);
 assert.ok(!JSON.stringify(r).includes('synthetic private content'));
});
test('offline duplicate URLs are read once and invalid options fail before reading',async()=>{
 let calls=0;const read=async()=>{calls++;return ok};
 const r=await instantRead([u,u],read);
 assert.equal(calls,1);assert.equal(r.pages.length,1);
 await assert.rejects(instantRead([u],read,{detail:'invalid'}));
 await assert.rejects(instantRead([u],read,{focus:'x'.repeat(161)}));
 assert.equal(calls,1);
});
