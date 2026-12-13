import {test} from 'node:test';
import assert from 'node:assert/strict';
import {reuseTab, normalizedRoute} from './browser-reuse.mjs';
const allow = {authorize: () => true};
test('exact route reused and focused', async () => {
  let focused=0;
  const p={url:()=> 'http://127.0.0.1:8787/',isClosed:()=>false,bringToFront:async()=>{focused++}};
  assert.equal(await reuseTab({pages:()=>[p]},'http://127.0.0.1:8787',allow),p);
  assert.equal(focused,1);
  assert.equal(await reuseTab({pages:()=>[p]},'http://127.0.0.1:8788/',allow),null);
});
test('no authorization, no browser access',async()=>{
  await assert.rejects(reuseTab({pages:()=>{throw Error('unexpected')}},'http://127.0.0.1:8787/'),/autorizado/);
});
test('invalid protocols and credentials rejected',()=>{
  assert.throws(()=>normalizedRoute('file:///test'));
  assert.throws(()=>normalizedRoute('http://u:p@localhost/'));
});
