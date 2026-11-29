import test from 'node:test';import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,symlinkSync,mkdirSync} from 'node:fs';import {join} from 'node:path';import {tmpdir} from 'node:os';
import {createProfileStore} from './profile-store.mjs';
test('owned profiles isolate engine/account and do not expose paths in metadata',()=>{
 const root=mkdtempSync(join(tmpdir(),'ecoagent-profiles-'));
 try{const profiles=createProfileStore({directory:root});assert.equal(profiles.list().length,6);assert.ok(profiles.list().every(p=>!p.exists&&!p.active&&!('directory' in p)));
 const a=profiles.acquire('professional','chromium'),b=profiles.acquire('personal','chromium'),c=profiles.acquire('professional','chrome');assert.notEqual(a.directory,b.directory);assert.notEqual(a.directory,c.directory);
 assert.throws(()=>profiles.acquire('professional','chromium'),/already open/);assert.throws(()=>profiles.acquire('../other','chromium'));assert.throws(()=>profiles.acquire('personal','arbitrary-executable'));
 a.release();a.release();const again=profiles.acquire('professional','chromium');assert.equal(again.directory,a.directory);again.release();b.release();c.release();assert.ok(profiles.list().some(p=>p.exists));
 }finally{rmSync(root,{recursive:true,force:true})}
});
test('profile storage refuses a symlink to another directory',()=>{
 const root=mkdtempSync(join(tmpdir(),'ecoagent-profile-links-'));
 try{mkdirSync(join(root,'outside'));symlinkSync(join(root,'outside'),join(root,'chromium'),process.platform==='win32'?'junction':'dir');assert.throws(()=>createProfileStore({directory:root}).acquire('personal','chromium'),/symlink/)}finally{rmSync(root,{recursive:true,force:true})}
});
