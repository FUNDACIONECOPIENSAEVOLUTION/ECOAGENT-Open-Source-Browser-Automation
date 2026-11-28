import test from 'node:test';
import assert from 'node:assert/strict';
import {startApprovalUI} from './approval-ui.mjs';
import {createDirectQueue} from './direct-queue.mjs';
import {createDirectDevices} from './direct-devices.mjs';
import {createDirectSessions} from './direct-sessions.mjs';
import {createDirectEnrollment} from './direct-enrollment.mjs';
test('local Studio enrollment, renewal, queue and revocation over HTTP',async()=>{
 let rows=[];const store={read:()=>structuredClone(rows),write:x=>{rows=structuredClone(x)}};
 const devices=createDirectDevices({store}),sessions=createDirectSessions({devices}),enrollment=createDirectEnrollment({devices});
 const direct=createDirectQueue(),ext='chrome-extension://'+'a'.repeat(32);
 const pairing={issue:o=>enrollment.issue(o),cancel:()=>enrollment.cancel(),enroll:(o,c)=>enrollment.consume(o,c),renew:x=>sessions.renew(x),authenticate:(token,origin)=>sessions.authenticate({token,origin}),list:()=>devices.list(),revoke:id=>{const revoked=devices.revoke(id);sessions.invalidate(id);return {revoked}}};
 const ui=await startApprovalUI({list:()=>[]},{port:0,direct,pairing});
 try{
  const base=new URL(ui.url).origin;
  const post=(url,origin,body,token)=>fetch(url,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(body)});
  const local=(path,body)=>post(ui.url+'/direct/'+path,base,body);
  const remote=(path,body,token,origin=ext)=>post(base+'/direct/v1/'+path,origin,body,token);
  assert.equal((await post(ui.url+'/direct/issue',ext,{origin:ext})).status,403);
  const issue=await local('issue',{origin:ext});assert.equal(issue.status,200);const {code}=await issue.json();
  assert.equal((await remote('enroll',{code},null,'chrome-extension://'+'b'.repeat(32))).status,401);
  const response=await remote('enroll',{code});assert.equal(response.status,200);const device=await response.json();
  assert.equal((await remote('enroll',{code})).status,401);
  const renewal=await remote('renew',device);assert.equal(renewal.status,200);const {token}=await renewal.json();
  direct.enqueue('https://example.org');
  const pending=await remote('pending',{},token);assert.equal(pending.status,200);assert.equal((await pending.json()).jobs.length,1);
  assert.equal((await remote('pending',{},token,'chrome-extension://'+'b'.repeat(32))).status,401);
  const registered=await (await local('devices',{})).json();assert.equal(registered.devices.length,1);assert.ok(!JSON.stringify(registered).includes(device.secret));
  assert.equal((await local('revoke',{id:device.id})).status,200);
  assert.equal((await remote('pending',{},token)).status,401);
  assert.equal((await remote('renew',device)).status,401);
 }finally{await ui.close()}
});
