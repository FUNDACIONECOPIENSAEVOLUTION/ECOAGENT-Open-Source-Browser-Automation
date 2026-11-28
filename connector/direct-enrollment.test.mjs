import test from 'node:test';
import assert from 'node:assert/strict';
import {createDirectEnrollment} from './direct-enrollment.mjs';
const origin='chrome-extension://'+'a'.repeat(32);
test('enrollment requires local permit, exact origin, single use and expiry',()=>{
 let now=0,count=0;
 const e=createDirectEnrollment({devices:{enroll:origin=>({origin,id:++count})},clock:()=>now,ttl:100});
 assert.throws(()=>e.consume(origin,'0'.repeat(64)),/denied/);
 const a=e.issue(origin);
 assert.throws(()=>e.consume('chrome-extension://'+'b'.repeat(32),a.code),/denied/);
 assert.equal(e.consume(origin,a.code).id,1);
 assert.throws(()=>e.consume(origin,a.code),/denied/);
 const b=e.issue(origin);now=101;assert.throws(()=>e.consume(origin,b.code),/denied/);
 const c=e.issue(origin);e.cancel();assert.throws(()=>e.consume(origin,c.code),/denied/);
 assert.equal(count,1);
});
