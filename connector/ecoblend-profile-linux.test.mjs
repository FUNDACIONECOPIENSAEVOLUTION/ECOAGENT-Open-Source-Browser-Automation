import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,symlink} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {installation} from './ecoblend-profile-linux.mjs';

test('stable under concurrent startup, unique, refuses symlinks',{skip:process.platform!=='linux'},async t=>{
 const root=await mkdtemp(join(tmpdir(),'identity-'));
 t.after(()=>rm(root,{recursive:true,force:true}));
 const keys=await Promise.all(Array.from({length:10},()=>installation(root)));
 assert.equal(new Set(keys).size,1);
 assert.match(keys[0],/^linux-[a-f0-9]{32}$/);
 assert.notEqual(await installation(join(root,'other')),keys[0]);
 await rm(join(root,'linux-id'));
 await symlink(join(root,'other','linux-id'),join(root,'linux-id'));
 await assert.rejects(installation(root));
});
