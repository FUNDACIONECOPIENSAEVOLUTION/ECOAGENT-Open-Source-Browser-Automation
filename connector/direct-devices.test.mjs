import test from 'node:test';
import assert from 'node:assert/strict';
import {createDirectDevices} from './direct-devices.mjs';
const origin='chrome-extension://'+ 'a'.repeat(32);
function fixture(){let rows=[],now=100;const store={read:()=>structuredClone(rows),write:x=>{rows=structuredClone(x)}};return {store,clock:()=>now,advance:x=>now+=x}}
test('device survives registry recreation, exact origin and verifier only',()=>{
 const f=fixture(),a=createDirectDevices(f),d=a.enroll(origin);
 const b=createDirectDevices(f);
 assert.equal(b.verify({...d,origin}),true);
 assert.equal(b.verify({...d,origin:'chrome-extension://'+ 'b'.repeat(32)}),false);
 assert.equal(b.verify({...d,origin,secret:'0'.repeat(64)}),false);
 assert.ok(!JSON.stringify(f.store.read()).includes(d.secret));
 assert.ok(!JSON.stringify(b.list()).includes('verifier'));
 assert.equal(b.revoke(d.id),true);
 assert.equal(createDirectDevices(f).verify({...d,origin}),false);
});
test('device remains authorized indefinitely; capacity and corrupt store fail closed',()=>{
 const f=fixture(),a=createDirectDevices({...f,limit:1}),d=a.enroll(origin);
 assert.throws(()=>a.enroll(origin),/limit/);
 f.advance(3650*86400000);assert.equal(createDirectDevices(f).verify({...d,origin}),true);
 assert.equal(a.revoke(d.id),true);assert.equal(createDirectDevices(f).verify({...d,origin}),false);
 assert.ok(a.enroll(origin).id);
 assert.throws(()=>a.enroll('https://example.org'),/origin/);
 f.store.write([{id:'bad'}]);assert.throws(()=>a.list(),/Invalid/);
 assert.throws(()=>createDirectDevices(),/store/);
});
