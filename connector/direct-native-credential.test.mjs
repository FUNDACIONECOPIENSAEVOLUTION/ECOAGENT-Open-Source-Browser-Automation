import test from 'node:test';
import assert from 'node:assert/strict';
import {handleNativeCredential,createNativeCredentialHandler} from './direct-native-credential.mjs';
test('native credential adapter only permits save load forget',()=>{
 let rows=[];const store={read:()=>structuredClone(rows),write:x=>{rows=structuredClone(x)}};
 const d={id:'12345678-1234-1234-1234-123456789abc',secret:'a'.repeat(64)};
 const run=m=>handleNativeCredential(m,{store});
 assert.equal(run({op:'load'}).device,null);
 assert.equal(run({op:'save',device:d}).ok,true);
 assert.deepEqual(run({op:'load'}).device,d);
 assert.throws(()=>run({op:'save',device:d}));
 assert.throws(()=>run({op:'exec',command:'anything'}));
 assert.equal(run({op:'forget'}).ok,true);
 assert.equal(run({op:'load'}).device,null);
 assert.throws(()=>createNativeCredentialHandler({origin:'https://example.org/'}));
});
