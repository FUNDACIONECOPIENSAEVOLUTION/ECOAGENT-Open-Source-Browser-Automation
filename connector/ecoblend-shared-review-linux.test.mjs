import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,rm,symlink,stat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {authorize,readShared,revoke} from './ecoblend-shared-review-linux.mjs';
async function fixture(t){
 const root=await mkdtemp(join(tmpdir(),'eco-review-'));
 t.after(()=>rm(root,{recursive:true,force:true}));
 const id='review-test',p=join(root,id);
 await mkdir(p);
 const views=['front','side','top','iso'];
 const report={job:'job-studio-test',revision:'1797087119123972634',meshes:146,views,projection:'orthographic'};
 await writeFile(join(p,'report.json'),JSON.stringify(report));
 const img=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jP1sAAAAASUVORK5CYII=','base64');
 for(const view of views)await writeFile(join(p,view+'.png'),img);
 return {root,id,p,img};
}
test('one authorized review, exact metadata and image, expiry and revoke',async t=>{
 const {root,id,img}=await fixture(t),now=Date.now();
 await assert.rejects(readShared({}, {root,now}));
 await authorize(id,{root,now});
 if(process.platform!=='win32')assert.equal((await stat(join(root,'.ecoagent-share.json'))).mode&0o777,0o600);
 const {meta,image}=await readShared({view:'iso'},{root,now});
 assert.equal(meta.meshes,146);assert.deepEqual(image,img);
 await assert.rejects(readShared({view:'../iso'},{root,now}));
 await assert.rejects(readShared({view:'top_open'},{root,now}));
 await assert.rejects(readShared({}, {root,now:now+20*60*1000}));
 await revoke(root);await assert.rejects(readShared({}, {root,now}));
});
test('changed bytes and report fail closed',async t=>{
 const {root,id,p,img}=await fixture(t);
 const now=Date.now();await authorize(id,{root,now});
 await writeFile(join(p,'iso.png'),Buffer.concat([img,Buffer.from([0])]));
 await assert.rejects(readShared({view:'iso'},{root,now}));
 await writeFile(join(p,'report.json'),'{}');
 await assert.rejects(readShared({}, {root,now}));
});
test('invalid directory identifier and symlink blocked', {skip:process.platform==='win32'},async t=>{
 const {root,id,p}=await fixture(t);
 await assert.rejects(authorize('../'+id,{root}));
 await symlink(p,join(root,'review-link'));
 await assert.rejects(authorize('review-link',{root}));
 await rm(join(p,'iso.png'));await symlink(join(p,'front.png'),join(p,'iso.png'));
 await assert.rejects(authorize(id,{root}));
});
