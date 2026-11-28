import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,readFileSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createDirectProtectedStore} from './direct-protected-store.mjs';
import {createDirectDevices} from './direct-devices.mjs';
// Fake transform tests adapter behavior, not Windows cryptography.
const transform=(mode,s)=>mode==='protect'?Buffer.from(s).toString('base64'):Buffer.from(s,'base64').toString();
test('protected adapter persists verifier, revocation and rejects corrupt data',()=>{
 const directory=mkdtempSync(join(tmpdir(),'eco-direct-'));
 try{
  const open=()=>createDirectDevices({store:createDirectProtectedStore({directory,transform})});
  const origin='chrome-extension://'+'a'.repeat(32),d=open().enroll(origin);
  assert.equal(open().verify({...d,origin}),true);
  assert.ok(!readFileSync(join(directory,'direct-devices.dpapi'),'utf8').includes(d.secret));
  assert.equal(open().revoke(d.id),true);
  assert.equal(open().verify({...d,origin}),false);
  writeFileSync(join(directory,'direct-devices.dpapi'),'!corrupt!');
  assert.throws(()=>open().list(),/Invalid protected/);
 }finally{rmSync(directory,{recursive:true,force:true})}
});
test('Windows DPAPI roundtrip', {skip:process.platform!=='win32'},()=>{
 const directory=mkdtempSync(join(tmpdir(),'eco-direct-dpapi-'));
 try{
  const open=()=>createDirectDevices({store:createDirectProtectedStore({directory})});
  const origin='chrome-extension://'+'b'.repeat(32),d=open().enroll(origin);
  assert.equal(open().verify({...d,origin}),true);
  assert.equal(open().revoke(d.id),true);
  assert.equal(open().verify({...d,origin}),false);
 }finally{rmSync(directory,{recursive:true,force:true})}
});
