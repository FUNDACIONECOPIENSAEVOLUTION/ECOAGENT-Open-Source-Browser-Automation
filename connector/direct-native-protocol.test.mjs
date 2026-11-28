import test from 'node:test';
import assert from 'node:assert/strict';
import {Readable,Writable} from 'node:stream';
import {decodeNativeFrame,encodeNativeFrame,readNativeFrame,runNativeHost} from './direct-native-protocol.mjs';
test('native framing roundtrip, fragmentation and bounds',async()=>{
 const frame=encodeNativeFrame({op:'load'});
 assert.deepEqual(decodeNativeFrame(frame),{op:'load'});
 assert.deepEqual(await readNativeFrame(Readable.from([frame.subarray(0,2),frame.subarray(2)])),{op:'load'});
 assert.throws(()=>decodeNativeFrame(Buffer.concat([frame,frame])));
 await assert.rejects(readNativeFrame(Readable.from([Buffer.alloc(9000)])));
 await assert.rejects(readNativeFrame(Readable.from([frame.subarray(0,5)])));
});
test('native host passes origin and returns generic error without input leakage',async()=>{
 const chunks=[];const output=new Writable({write(c,e,cb){chunks.push(Buffer.from(c));cb()}});
 await runNativeHost({input:Readable.from([encodeNativeFrame({op:'exec',secret:'private'})]),output,origin:'invalid',handlerFactory:({origin})=>{assert.equal(origin,'invalid');throw Error('private')}});
 assert.deepEqual(decodeNativeFrame(Buffer.concat(chunks)),{ok:false,error:'Native credential operation denied'});
});
