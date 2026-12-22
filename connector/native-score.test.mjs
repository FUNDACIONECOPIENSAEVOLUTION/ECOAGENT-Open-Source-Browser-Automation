import test from 'node:test';
import assert from 'node:assert/strict';
import {encodeFrame,jsScores,rankCandidates} from './native-score.mjs';
const words=['café','funding','café'];const items=['café funding','other','funding'];
test('deterministic JS and native framing',async()=>{
 assert.deepEqual(jsScores(words,items),[3,0,1]);
 assert.ok(encodeFrame(words,items).length<100);
 assert.equal(encodeFrame(words,['x'.repeat(131072)]),null);
 assert.equal(encodeFrame(words,['\ud800']),null);
 assert.equal((await rankCandidates(words,items,{path:''})).engine,'js');
});
test('malformed or unavailable native worker falls back locally',async()=>{
 for(const run of [async()=>Buffer.from([255,0,1]),async()=>{throw Error('missing')},async()=>Buffer.from([1])]){
  const result=await rankCandidates(words,items,{path:process.platform==='win32'?'C:\\test.exe':'/test',run});
  assert.equal(result.engine,'js-fallback');assert.deepEqual(result.scores,[3,0,1]);
 }
});
test('real native parity (requires compiled core)',{skip:!process.env.ECOAGENT_NATIVE_CORE},async()=>{
 const result=await rankCandidates(words,items);
 assert.equal(result.engine,'rust');assert.deepEqual(result.scores,jsScores(words,items)); 
 const many=Array.from({length:1500},(_,i)=>i%3===0?'funding café '+i:'other '+i);
 const native=await rankCandidates(words,many);
 assert.equal(native.engine,'rust');assert.deepEqual(native.scores,jsScores(words,many));
 console.log('Synthetic ranking only, ms:', {native:native.ms,js:(await rankCandidates(words,many,{path:''})).ms});
});
