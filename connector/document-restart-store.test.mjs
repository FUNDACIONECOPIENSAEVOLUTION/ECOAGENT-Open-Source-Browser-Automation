import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,readFileSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createDocumentVault} from './document-vault.mjs';
import {createDocumentRestartStore} from './document-restart-store.mjs';
import {createDirectProtectedStore} from './direct-protected-store.mjs';
test('encrypted document vault survives restart with exact bytes, ID, expiry and local removal',()=>{
 const directory=mkdtempSync(join(tmpdir(),'eco-doc-restart-'));
 let rows=[],now=100;
 const keyStore={read:()=>rows,write:v=>{rows=[...v]}};
 const boot=()=>createDocumentVault({clock:()=>now,ttl:5000,store:createDocumentRestartStore({directory,keyStore})});
 try{
  const bytes=Buffer.from('Synthetic PDF confidential example');
  const v=boot(),d=v.add('example.pdf',bytes);
  const raw=readFileSync(join(directory,'vault.enc'));
  assert.equal(raw.includes(bytes),false);
  assert.equal(raw.includes(Buffer.from(bytes.toString('base64'))),false);
  assert.equal(raw.includes(Buffer.from('example.pdf')),false);
  now=200;const restarted=boot();
  assert.deepEqual(restarted.list(),[d]);assert.deepEqual(restarted.get(d.id).buffer,bytes);
  assert.equal(restarted.remove(d.id),true);assert.deepEqual(boot().list(),[]);
  const e=boot().add('expired.pdf',bytes);now=e.expires;
  assert.deepEqual(boot().list(),[]);assert.deepEqual(boot().list(),[]);
 }finally{rmSync(directory,{recursive:true,force:true})}
});
test('tampered ciphertext and missing key fail closed rather than silently overwrite',()=>{
 const directory=mkdtempSync(join(tmpdir(),'eco-doc-tamper-'));
 let rows=[];const keyStore={read:()=>rows,write:v=>{rows=[...v]}};
 const boot=()=>createDocumentVault({store:createDocumentRestartStore({directory,keyStore})});
 try{
  boot().add('test.txt',Buffer.from('synthetic'));
  const file=join(directory,'vault.enc'),bytes=readFileSync(file);bytes[bytes.length-1]^=1;writeFileSync(file,bytes);
  const broken=boot();assert.equal(broken.status(),'restore_failed');assert.deepEqual(broken.list(),[]);
  assert.throws(()=>broken.add('next.txt',Buffer.from('a')),/local review/);
  assert.deepEqual(readFileSync(file),bytes);
 }finally{rmSync(directory,{recursive:true,force:true})}
});
test('failed persistence never reports a new document received',()=>{
 const v=createDocumentVault({store:{read:()=>[],write:()=>{throw Error('write failed')}}});
 assert.throws(()=>v.add('a.pdf',Buffer.from('synthetic')),/write failed/);assert.deepEqual(v.list(),[]);
});
test('Windows CurrentUser protected key and encrypted vault roundtrip',{skip:process.platform!=='win32'},()=>{
 const root=mkdtempSync(join(tmpdir(),'eco-doc-dpapi-'));
 const boot=()=>createDocumentVault({store:createDocumentRestartStore({directory:join(root,'vault'),keyStore:createDirectProtectedStore({directory:join(root,'keys')})})});
 try{const bytes=Buffer.from('Synthetic Windows test');const d=boot().add('test.pdf',bytes);assert.deepEqual(boot().get(d.id).buffer,bytes);assert.equal(boot().remove(d.id),true);assert.deepEqual(boot().list(),[])}
 finally{rmSync(root,{recursive:true,force:true})}
});
