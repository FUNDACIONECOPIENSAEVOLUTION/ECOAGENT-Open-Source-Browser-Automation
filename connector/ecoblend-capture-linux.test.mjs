import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {grantProject,captureProject,captureStatus,captureId,revokeProject} from './ecoblend-capture-linux.mjs';
import {readShared} from './ecoblend-shared-review-linux.mjs';
const job='job-studio-test',id='review-test';
async function fixture(t){
 const root=await mkdtemp(join(tmpdir(),'eco-capture-'));
 t.after(()=>rm(root,{recursive:true,force:true}));
 const p=join(root,id);await mkdir(p);
 const views=['front','side','top','iso'];
 const report={job,revision:'1797087119123972634',meshes:146,views,projection:'orthographic'};
 await writeFile(join(p,'report.json'),JSON.stringify(report));
 const img=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jP1sAAAAASUVORK5CYII=','base64');
 for(const v of views)await writeFile(join(p,v+'.png'),img);
 const now=Date.now(),run=async j=>'Capturas locales: '+j+' 146 mallas '+p+'\n';
 return {root,p,report,now,run,clock:()=>now};
}
test('capture requires exact locally authorized project, bounded budget, matching review', {skip:process.platform!=='linux'},async t=>{
 const x=await fixture(t);
 assert.equal((await captureStatus(x)).authorized,false);
 await assert.rejects(captureProject(job,x));
 await grantProject(job,x);
 await assert.rejects(captureProject('job-other',x));
 const a=await captureProject(job,x);assert.equal(a.id,id);assert.equal(a.remaining,2);assert.equal(a.remoteVerified,false);
 const r=await readShared({view:'iso'},x);assert.equal(r.meta.job,job);
 await captureProject(job,x);await captureProject(job,x);
 await assert.rejects(captureProject(job,x));
 await revokeProject(x.root);assert.equal((await captureStatus(x)).authorized,false);await assert.rejects(readShared({},x));
});
test('failed, mismatched and expired captures do not disclose a new review', {skip:process.platform!=='linux'},async t=>{
 const x=await fixture(t);await grantProject(job,x);
 await assert.rejects(captureProject(job,{...x,run:async()=>{throw Error('browser failed')}}));
 assert.equal((await captureStatus(x)).remaining,2);
 await writeFile(join(x.p,'report.json'),JSON.stringify({...x.report,job:'job-other'}));
 await assert.rejects(captureProject(job,x));await assert.rejects(readShared({},x));
 await assert.rejects(captureProject(job,{...x,clock:()=>x.now+20*60*1000}));
});
test('capture parser rejects ambiguity and nonmatching output',()=>{
 const line='Capturas locales: job-studio-test 146 mallas /tmp/review-test';
 assert.deepEqual(captureId(line),{id,job});
 assert.throws(()=>captureId(line+'\n'+line));assert.throws(()=>captureId('not finished'));
});
test('capture lock prevents concurrent reauthorization and silent revocation', {skip:process.platform!=='linux'},async t=>{
 const x=await fixture(t);await grantProject(job,x);
 await writeFile(join(x.root,'.ecoagent-capture-lock'),'busy');
 await assert.rejects(revokeProject(x.root));await assert.rejects(grantProject('job-other',x));await assert.rejects(captureProject(job,x));
 assert.equal((await captureStatus(x)).job,job);
});
