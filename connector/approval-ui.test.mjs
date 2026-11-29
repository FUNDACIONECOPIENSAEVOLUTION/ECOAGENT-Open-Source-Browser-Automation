import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createApprovals} from './approval-policy.mjs';
import {createDocumentVault} from './document-vault.mjs';
import {startApprovalUI} from './approval-ui.mjs';
test('loopback document ingestion and explicit approval boundaries',async()=>{
 const approvals=createApprovals(),vault=createDocumentVault();
 const ui=await startApprovalUI(approvals,{port:0,vault});
 try{
  const origin=new URL(ui.url).origin;
  const headers={Origin:origin,'Content-Type':'application/octet-stream','X-Document-Name':'proposal.txt'};
  const bytes=Buffer.from('Synthetic institutional proposal');
  assert.equal((await fetch(ui.url+'/documents/add',{method:'POST',headers:{...headers,Origin:'https://example.org'},body:bytes})).status,403);
  assert.equal((await fetch(origin+'/documents')).status,404);
  const r=await fetch(ui.url+'/documents/add',{method:'POST',headers,body:bytes});assert.equal(r.status,200);
  const d=await r.json();assert.equal(d.size,bytes.length);assert.deepEqual(vault.get(d.id).buffer,bytes);assert.equal(d.buffer,undefined);
  const request={session:'test',action:'document-attach',description:'Attach synthetic proposal',digest:d.sha256};
  const a=approvals.request(request);
  assert.throws(()=>approvals.consume(a.id,request));
  const decide={method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({id:a.id,allow:true})};
  assert.equal((await fetch(ui.url+'/decide',{...decide,headers:{...decide.headers,Origin:'https://example.org'}})).status,403);
  assert.equal((await fetch(ui.url+'/decide',decide)).status,200);
  assert.ok(approvals.consume(a.id,request));assert.throws(()=>approvals.consume(a.id,request));
  assert.equal((await fetch(ui.url+'/documents/remove',{...decide,body:JSON.stringify({id:d.id})})).status,200);
  assert.equal(vault.list().length,0);
 }finally{await ui.close()}
});

test('manual endpoint requires same-origin POST and renders control buttons',async()=>{
 const approvals=createApprovals();const calls=[];
 const manual={status:()=>({mode:'human',session:'fixture',requested:false}),execute:async(action,args)=>{calls.push({action,args});return {ok:true}}};
 const ui=await startApprovalUI(approvals,{port:0,manual});
 try{
  const origin=new URL(ui.url).origin;
  const html=await (await fetch(ui.url)).text();assert.match(html,/ECOAGENT STUDIO/);assert.match(html,/id="observe" checked/);assert.match(html,/id="preview"/);assert.match(html,/Devolver control/);
  const status=await fetch(ui.url+'/manual/status');assert.equal(status.status,200);
  assert.equal((await status.json()).mode,'human');
  const post={method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({action:'inspect',args:{}})};
  assert.equal((await fetch(ui.url+'/manual/action',{...post,headers:{...post.headers,Origin:'https://example.org'}})).status,403);
  const accepted=await fetch(ui.url+'/manual/action',post);assert.equal(accepted.status,200);
  assert.deepEqual(calls,[{action:'inspect',args:{}}]);
 }finally{await ui.close()}
});

test('observer is loopback token scoped and separate from mutations',async()=>{const a=createApprovals();let n=0;const ui=await startApprovalUI(a,{port:0,manual:{observe:async()=>{n++;return {available:false}}}});try{assert.equal((await fetch(new URL(ui.url).origin+'/manual/observe')).status,404);assert.equal(n,0);assert.equal((await fetch(ui.url+'/manual/observe')).status,200);assert.equal(n,1);assert.match(await (await fetch(ui.url)).text(),/Vista actualizada automáticamente/)}finally{await ui.close()}});

test('Studio view selector is read-only and validates session ID',async()=>{const calls=[];const ui=await startApprovalUI(createApprovals(),{port:0,manual:{observe:async id=>{calls.push(id);return {available:false}}}});try{const id='12345678-1234-4123-8123-123456789abc';assert.match(await (await fetch(ui.url)).text(),/sessionPicker/);assert.equal((await fetch(ui.url+'/manual/observe?session=invalid')).status,400);assert.equal((await fetch(ui.url+'/manual/observe?session='+id)).status,200);assert.deepEqual(calls,[id]);assert.equal((await fetch(ui.url+'/manual/observe?session='+id+'&session='+id)).status,400)}finally{await ui.close()}});

test('activity endpoint stays local and capability scoped',async()=>{const ui=await startApprovalUI(createApprovals(),{port:0,activity:{list:()=>[{operation:'ecoagent_scroll',state:'complete',started:1,duration:2}]}});try{assert.equal((await fetch(new URL(ui.url).origin+'/activity')).status,404);assert.equal((await fetch(ui.url+'/activity',{method:'POST'})).status,404);assert.equal((await (await fetch(ui.url+'/activity')).json())[0].operation,'ecoagent_scroll');assert.match(await (await fetch(ui.url)).text(),/Actividad de ChatGPT/)}finally{await ui.close()}});

test('domain authorization requires local capability and same-origin POST',async()=>{const calls=[];const ui=await startApprovalUI(createApprovals(),{port:0,domains:{list:()=>[],enable:x=>{calls.push(x);return []}}});try{const origin=new URL(ui.url).origin;const post={method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({origin:'https://www.awesomefoundation.org'})};assert.equal((await fetch(origin+'/domains/enable',post)).status,404);assert.equal((await fetch(ui.url+'/domains/enable',{...post,headers:{...post.headers,Origin:'https://example.org'}})).status,403);assert.equal(calls.length,0);assert.equal((await fetch(ui.url+'/domains/enable',post)).status,200);assert.equal(calls.length,1)}finally{await ui.close()}});

test('Chrome Direct local pairing and explicit inspection sharing',async()=>{const {createDirectQueue}=await import('./direct-queue.mjs');const direct=createDirectQueue();const j=direct.enqueue('https://example.org');const ui=await startApprovalUI(createApprovals(),{port:0,direct});try{const origin=new URL(ui.url).origin;const ext='chrome-extension://'+'a'.repeat(32);const endpoint=origin+'/direct/v1';assert.equal((await fetch(origin+'/direct/pair')).status,404);assert.equal((await fetch(ui.url+'/direct/pair',{headers:{Origin:ext}})).status,404);assert.equal((await fetch(endpoint+'/pending')).status,403);assert.equal((await fetch(endpoint+'/pending',{headers:{Origin:ext}})).status,401);const {key}=await (await fetch(ui.url+'/direct/pair')).json();const headers={Origin:ext,Authorization:'Bearer '+key,'Content-Type':'application/json'};assert.equal((await (await fetch(endpoint+'/pending',{headers})).json()).jobs[0].id,j.id);assert.equal((await fetch(endpoint+'/jobs/'+j.id+'/claim',{method:'POST',headers})).status,200);assert.equal((await fetch(endpoint+'/jobs/'+j.id+'/claim',{method:'POST',headers})).status,400);assert.equal((await fetch(endpoint+'/jobs/'+j.id+'/finish',{method:'POST',headers,body:JSON.stringify({status:'completed',results:[{op:'inspect',elements:[{id:0,tag:'input',type:'text',label:'Name',value:'not shared'}]}]})})).status,200);assert.deepEqual(direct.status(j.id).result,[{op:'inspect',elements:[{id:0,tag:'input',type:'text',label:'Name'}]}]);}finally{await ui.close()}});

test('Chrome Direct POST polling retains origin and bearer checks',async()=>{const {createDirectQueue}=await import('./direct-queue.mjs');const direct=createDirectQueue();const ui=await startApprovalUI(createApprovals(),{port:0,direct});try{const endpoint=new URL(ui.url).origin+'/direct/v1/pending';const key=direct.operatorKey();const headers={Origin:'chrome-extension://'+'a'.repeat(32),Authorization:'Bearer '+key,'Content-Type':'application/json'};const call=h=>fetch(endpoint,{method:'POST',headers:h,body:'{}'});assert.equal((await call(headers)).status,200);assert.equal((await call({...headers,Origin:'https://example.org'})).status,403);assert.equal((await call({Authorization:headers.Authorization})).status,403);assert.equal((await call({...headers,Authorization:'Bearer invalid'})).status,401)}finally{await ui.close()}});

test('mission decisions require local capability and exact origin; revoke prevents next action',async()=>{const {createMissionPolicy}=await import('./mission-policy.mjs');const missions=createMissionPolicy();const m=missions.request({description:'Public research',origins:['https://example.org'],operations:['public-read']});const action={origin:'https://example.org',operation:'public-read',anonymous:true};const ui=await startApprovalUI(createApprovals(),{port:0,missions});try{const origin=new URL(ui.url).origin;const post={method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({id:m.id,allow:true})};assert.match(await (await fetch(ui.url)).text(),/Misiones autorizadas/);assert.equal((await fetch(origin+'/missions/decide',post)).status,404);assert.equal((await fetch(ui.url+'/missions/decide',{...post,headers:{...post.headers,Origin:'https://example.org'}})).status,403);assert.throws(()=>missions.consume(m.id,action));assert.equal((await fetch(ui.url+'/missions/decide',post)).status,200);assert.equal(missions.consume(m.id,action).state,'approved');assert.equal((await fetch(ui.url+'/missions/revoke',post)).status,200);assert.throws(()=>missions.consume(m.id,action));const n=missions.request({description:'Second task',origins:['https://example.org'],operations:['public-read']});missions.decideLocal(n.id,true);assert.equal((await fetch(ui.url+'/missions/stop',{...post,body:'{}'})).status,200);assert.throws(()=>missions.consume(n.id,action))}finally{await ui.close()}});

test('Studio Direct activity is capability scoped and excludes page contents',async()=>{const {createDirectQueue}=await import('./direct-queue.mjs');const direct=createDirectQueue();const j=direct.enqueue('https://example.org');const ui=await startApprovalUI(createApprovals(),{port:0,direct});try{const origin=new URL(ui.url).origin;assert.match(await (await fetch(ui.url)).text(),/directWorkState/);assert.equal((await fetch(origin+'/direct/activity')).status,404);assert.equal((await fetch(ui.url+'/direct/activity',{headers:{Origin:'https://example.org'}})).status,404);let items=await (await fetch(ui.url+'/direct/activity')).json();assert.equal(items[0].status,'pending');direct.claim(j.id);direct.finish(j.id,{status:'completed',results:[{op:'inspect',elements:[{id:1,label:'private fixture label'}]}]});items=await (await fetch(ui.url+'/direct/activity')).json();assert.equal(items[0].status,'completed');assert.equal(items[0].operation,'inspect');assert.equal(items[0].origin,'https://example.org');assert.equal(items[0].result,undefined);assert.equal(items[0].steps,undefined);assert.equal(JSON.stringify(items).includes('private fixture label'),false)}finally{await ui.close()}});

test('Studio pending cancellation is local, capability scoped and cannot cancel a claimed job',async()=>{
 const {createDirectQueue}=await import('./direct-queue.mjs');let now=1000;
 const direct=createDirectQueue({clock:()=>now,ttl:1000});
 const pending=direct.enqueue('https://www.instagram.com'),running=direct.enqueue('https://example.org'),expired=direct.enqueue('https://www.facebook.com');
 direct.claim(running.id);const ui=await startApprovalUI(createApprovals(),{port:0,direct});
 try{
  const origin=new URL(ui.url).origin,route='/direct/cancel-job';
  const post=id=>({method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({id})});
  assert.equal((await fetch(origin+route,post(pending.id))).status,404);
  assert.equal((await fetch(ui.url+route,{...post(pending.id),headers:{Origin:'https://example.org','Content-Type':'application/json'}})).status,403);
  assert.equal(direct.status(pending.id).status,'pending');
  assert.equal((await fetch(ui.url+route,post(running.id))).status,409);
  assert.equal(direct.status(running.id).status,'running');
  assert.equal((await fetch(ui.url+route,post(pending.id))).status,200);
  assert.equal(direct.status(pending.id).status,'cancelled');
  assert.equal((await fetch(ui.url+route,post(pending.id))).status,409);
  assert.throws(()=>direct.claim(pending.id));
  now=2000;const items=await (await fetch(ui.url+'/direct/activity')).json();
  assert.equal(items.find(x=>x.id===expired.id).diagnostic.priorReason,'outside_automatic_scope');
  assert.equal(items.find(x=>x.id===running.id).diagnostic.reason,'execution_unconfirmed');
  assert.ok(items.every(x=>!('result' in x)&&!('steps' in x)));
 }finally{await ui.close()}
});

test('Studio domain feedback verifies server state and provides accessible visual status',async()=>{let enabled=false;const site='https://www.comeet.com';const list=()=>[{origin:site,enabled}];const ui=await startApprovalUI(createApprovals(),{port:0,domains:{list,enable:origin=>{assert.equal(origin,site);enabled=true;return list()}}});try{const html=await (await fetch(ui.url)).text();assert.match(html,/data-state=authorized/);assert.match(html,/aria-live="polite"/);assert.match(html,/id="domainEnableAll"/);assert.match(html,/Autorizar todos/);assert.match(html,/El servidor no confirmó/);assert.equal((await (await fetch(ui.url+'/domains')).json())[0].enabled,false);const r=await fetch(ui.url+'/domains/enable',{method:'POST',headers:{Origin:new URL(ui.url).origin,'Content-Type':'application/json'},body:JSON.stringify({origin:site})});assert.equal(r.status,200);assert.deepEqual(await r.json(),[{origin:site,enabled:true}]);assert.deepEqual(await (await fetch(ui.url+'/domains')).json(),[{origin:site,enabled:true}])}finally{await ui.close()}});

test('Studio prioritizes local approvals and bulk controls; catalog revoke requires local capability',async()=>{
 const site='https://www.comeet.com';let enabled=true;const list=()=>[{origin:site,enabled}];
 const ui=await startApprovalUI(createApprovals(),{port:0,domains:{list,disableBatch:origins=>{assert.deepEqual(origins,[site]);enabled=false;return list()}}});
 try{
  const html=await (await fetch(ui.url)).text();
  assert.ok(html.indexOf('id="pendingTitle"')<html.indexOf('id="domainEnableAll"'));
  assert.ok(html.indexOf('id="domainEnableAll"')<html.indexOf('id="directPair"'));
  assert.ok(html.indexOf('id="addAll"')<html.indexOf('id="directPair"'));
  assert.match(html,/id="file" type="file" multiple/);assert.match(html,/id="removeAll"/);assert.match(html,/id="domainDisableAll"/);
  const origin=new URL(ui.url).origin,route='/domains/disable-batch',post={method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({origins:[site]})};
  assert.equal((await fetch(origin+route,post)).status,404);
  assert.equal((await fetch(ui.url+route,{...post,headers:{...post.headers,Origin:'https://example.org'}})).status,403);assert.equal(enabled,true);
  assert.equal((await fetch(ui.url+route,post)).status,200);
  assert.equal((await (await fetch(ui.url+'/domains')).json())[0].enabled,false);
 }finally{await ui.close()}
});
