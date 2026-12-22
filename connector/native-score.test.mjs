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

test('native ranking parity across bounded workloads',{skip:!process.env.ECOAGENT_NATIVE_CORE},async()=>{
 const terms=['funding','café','rescue','water','education','health','plastic','solar','project','grant','community','training'];
 const percentile=(a,p)=>[...a].sort((x,y)=>x-y)[Math.ceil(a.length*p)-1];
 for(const size of [10,1500,5000]){
  const items=Array.from({length:size},(_,i)=>terms[i%terms.length]+' '+terms[(i*7+3)%terms.length]+' '+i);
  assert.ok(encodeFrame(terms,items),'fixture must fit protocol');
  const expected=jsScores(terms,items);
  const samples={rust:[],js:[]};
  for(let i=0;i<12;i++){
   for(const engine of (i%2?['rust','js']:['js','rust'])){
    const result=await rankCandidates(terms,items,engine==='js'?{path:''}:{});
    assert.equal(result.engine,engine);
    assert.deepEqual(result.scores,expected);
    if(i>=2)samples[engine].push(result.ms);
   }
  }
  console.log(JSON.stringify({fixture:'synthetic-ranking',size,samples:10,unit:'ms',rust:{p50:percentile(samples.rust,.5),p95:percentile(samples.rust,.95)},js:{p50:percentile(samples.js,.5),p95:percentile(samples.js,.95)}}));
 }
});
