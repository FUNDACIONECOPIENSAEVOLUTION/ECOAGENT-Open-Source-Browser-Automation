import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {grant,revoke,operation,classifyCapture} from './ecoblend-live-review-linux.mjs';
test('bounded local project capture, image validation, expiry and revocation',{skip:process.platform!=='linux'},async t=>{
 const root=await mkdtemp(join(tmpdir(),'eco-live-'));t.after(()=>rm(root,{recursive:true,force:true}));
 const job='job-studio-test',id='review-test',p=join(root,id),views=['front','side','top','iso'];
 const image=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jP1sAAAAASUVORK5CYII=','base64');
 let count=0;const run=async(actual)=>{assert.equal(actual,job);count++;await mkdir(p,{recursive:true});await writeFile(join(p,'report.json'),JSON.stringify({job,revision:String(count),meshes:146,views,projection:'orthographic'}));for(const v of views)await writeFile(join(p,v+'.png'),image);return id};
 const opts={root,run};
 await assert.rejects(operation({action:'capture'},opts));assert.equal(count,0);
 await assert.rejects(grant('../invalid',{root}));
 const g=await grant(job,{root});
 assert.equal((await operation({action:'status'},opts)).meta.job,job);
 await assert.rejects(operation({action:'view',view:'iso'},opts));
 assert.equal((await operation({action:'capture'},opts)).meta.remaining,2);
 const receipt=(await operation({action:'status'},opts)).meta;
 assert.deepEqual(receipt.available,{id,revision:'1',views});
 const recovered=await operation({action:'view',view:'iso'},opts);
 assert.deepEqual(recovered.image,image);
 assert.match(recovered.meta.sha256,/^[a-f0-9]{64}$/);
 assert.equal(count,1);
 await assert.rejects(operation({action:'view',view:'../iso'},opts));
 await writeFile(join(p,'iso.png'),Buffer.concat([image,Buffer.from([0])]));
 await assert.rejects(operation({action:'view',view:'iso'},opts));
 await assert.rejects(operation({action:'status'},opts));
 await operation({action:'capture'},opts);await operation({action:'capture'},opts);
 await assert.rejects(operation({action:'capture'},opts));assert.equal(count,3);
 await assert.rejects(operation({action:'view',view:'iso'},{...opts,clock:()=>g.expires}));
 await revoke(root);await assert.rejects(operation({action:'view',view:'iso'},opts));
});
test('revoked during capture never becomes readable',{skip:process.platform!=='linux'},async t=>{
 const root=await mkdtemp(join(tmpdir(),'eco-live-'));t.after(()=>rm(root,{recursive:true,force:true}));
 await grant('job-studio-test',{root});
 await assert.rejects(operation({action:'capture'},{root,run:async()=>{await revoke(root);throw Error('revoked')}}));
 await assert.rejects(operation({action:'view',view:'iso'},{root}));
});

test('capture errors return fixed categories, never raw paths or logs',()=>{
 assert.equal(classifyCapture('Local 8788 / ECONNREFUSED private-token'),'viewer_unavailable');
 assert.equal(classifyCapture('8788 ocupado por un servicio sin identificar'),'viewer_conflict');
 assert.equal(classifyCapture('Revisar Three.js o WebGL (TimeoutError)'),'webgl_or_model_error');
 assert.equal(classifyCapture('arbitrary credential data'),'capture_failed');
});
test('failed capture exposes sanitized status and consumes one attempt',{skip:process.platform!=='linux'},async t=>{
 const root=await mkdtemp(join(tmpdir(),'eco-live-'));t.after(()=>rm(root,{recursive:true,force:true}));
 await grant('job-studio-test',{root});
 await assert.rejects(operation({action:'capture'},{root,run:async()=>{throw Error('viewer_unavailable')}}));
 const s=await operation({action:'status'},{root});
 assert.equal(s.meta.lastFailure,'viewer_unavailable');assert.equal(s.meta.remaining,2);
});

test('a local revision pin blocks a different revision',{skip:process.platform!=='linux'},async t=>{
 const root=await mkdtemp(join(tmpdir(),'eco-pin-'));
 t.after(()=>rm(root,{recursive:true,force:true}));
 const job='job-demo';
 await assert.rejects(grant(job,{root,revision:'../file'}));
 await grant(job,{root,revision:'1797000000000000000'});
 const result=await operation({action:'status'},{root});
 assert.equal(result.meta.expectedRevision,'1797000000000000000');
 const dir=join(root,'review-pin');
 const run=async()=>{
  await mkdir(dir);
  await writeFile(join(dir,'report.json'),JSON.stringify({job,revision:'2',meshes:12,views:['front','side','top','iso'],projection:'orthographic'}));
  return 'review-pin';
 };
 await assert.rejects(operation({action:'capture'},{root,run}),/revision/);
 await assert.rejects(operation({action:'view',view:'iso'},{root}));
 assert.equal((await operation({action:'status'},{root})).meta.remaining,2);
});
