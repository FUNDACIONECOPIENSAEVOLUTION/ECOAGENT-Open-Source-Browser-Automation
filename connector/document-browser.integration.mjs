import assert from 'node:assert/strict';
import {createLive} from './desktop-live.mjs';
import {createApprovals} from './approval-policy.mjs';
import {createDocumentVault} from './document-vault.mjs';
import {startApprovalUI} from './approval-ui.mjs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const live=createLive(root),vault=createDocumentVault(),approvals=createApprovals();
const ui=await startApprovalUI(approvals,{port:0,vault});
let session;
try{
 const origin=new URL(ui.url).origin;
 const bytes=Buffer.alloc(20*1024*1024,65);
 const uploaded=await fetch(ui.url+'/documents/add',{method:'POST',headers:{Origin:origin,'Content-Type':'application/octet-stream','X-Document-Name':'long-proposal.txt'},body:bytes});
 assert.equal(uploaded.status,200);const doc=await uploaded.json();
 const page=await live.open('',true);session=page.session;
 const field=page.elements.find(e=>e.attachment&&e.label==='Sample document');assert.ok(field);
 const target=await live.attachmentTarget(session,page.snapshot,field.id);
 const digest=createHash('sha256').update(JSON.stringify([target,doc.id,doc.sha256])).digest('hex');
 const request={session,action:'document-attach',description:'Attach synthetic 20 MiB proposal',digest};
 const a=approvals.request(request);assert.throws(()=>approvals.consume(a.id,request));
 const decision=await fetch(ui.url+'/decide',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({id:a.id,allow:true})});
 assert.equal(decision.status,200);assert.ok(approvals.consume(a.id,request));
 const d=vault.get(doc.id);
 try{const attached=await live.attachDocument(session,page.snapshot,field.id,d);assert.equal(attached.attached,true);assert.equal(attached.submitted,false);assert.equal(attached.size,bytes.length);assert.equal(attached.sha256,doc.sha256);assert.equal(attached.files[0].sha256,doc.sha256);assert.equal(attached.externalUploadConfirmed,false);await assert.rejects(live.attachDocument(session,page.snapshot,field.id,d),/occupied/);assert.equal((await live.attachmentTarget(session,page.snapshot,field.id)).existingFiles,1)}finally{d.buffer.fill(0)}
 assert.throws(()=>approvals.consume(a.id,request));
 assert.ok(vault.remove(doc.id));console.log('LOCAL DOCUMENT APPROVAL AND CHROMIUM 20 MIB ATTACHMENT OK');
}finally{if(session)await live.close(session).catch(()=>{});await ui.close()}

await import('./multi-attachment.integration.mjs');

const submitLive=createLive(root);const initial=await submitLive.open('',true);try{const project=initial.elements.find(e=>e.label==='Project');const filled=await submitLive.fill(initial.session,initial.snapshot,project.id,'Synthetic submission');const button=filled.elements.find(e=>e.label==='Submit');const plan=await submitLive.submissionPlan(filled.session,filled.snapshot,button.id);const outcome=await submitLive.submitForm(filled.session,filled.snapshot,button.id,plan);assert.equal(outcome.attempted,true);assert.equal(outcome.httpStatus,200);assert.equal(outcome.confirmed,false);assert.equal(outcome.demo,true);const evidence=await submitLive.submissionEvidence(initial.session);assert.equal(evidence.evidenceAvailable,true);assert.match(evidence.text,/OFFLINE TEST ONLY/);assert.equal(evidence.confirmed,false);const receiptPage=await submitLive.inspect(initial.session);const link=receiptPage.elements.find(e=>e.label==='Download synthetic receipt');assert.ok(link);const receipt=await submitLive.receiptDownload(initial.session,receiptPage.snapshot,link.id);assert.equal(receipt.downloaded,true);assert.equal(receipt.demo,true);assert.equal(receipt.confirmed,false);console.log('OFFLINE ONE-SHOT POST AND RECEIPT OK')}finally{await submitLive.close(initial.session)}

const dynamicLive=createLive(root);const dynamicPage=await dynamicLive.open('',true,false,true);try{const button=dynamicPage.elements.find(e=>e.label==='Add details');assert.equal(button.dynamicControl,true);const plan=await dynamicLive.dynamicControlPlan(dynamicPage.session,dynamicPage.snapshot,button.id);const expanded=await dynamicLive.dynamicControlClick(dynamicPage.session,dynamicPage.snapshot,button.id,plan);assert.ok(expanded.elements.some(e=>e.label==='Summary'));assert.equal(expanded.submitted,false);const submit=expanded.elements.find(e=>e.label==='Submit');assert.equal(submit.dynamicControl,false);await assert.rejects(dynamicLive.dynamicControlPlan(expanded.session,expanded.snapshot,submit.id));console.log('DYNAMIC NON-SUBMIT CONTROL OK')}finally{await dynamicLive.close(dynamicPage.session)}

for(const multipart of [false,true]){
const ajaxLive=createLive(root);let ajaxPage=await ajaxLive.open('',true,false,true);
const ajaxApprovals=createApprovals(),ajaxUI=await startApprovalUI(ajaxApprovals,{port:0});
try{
 const field=label=>ajaxPage.elements.find(e=>e.label===label);
 const fill=async(label,value)=>{ajaxPage=await ajaxLive.fill(ajaxPage.session,ajaxPage.snapshot,field(label).id,value)};
 await fill('Project','Synthetic AJAX project');
 ajaxPage=await ajaxLive.click(ajaxPage.session,ajaxPage.snapshot,field('Add details').id);
 await fill('Summary','Synthetic AJAX summary');
 ajaxPage=await ajaxLive.click(ajaxPage.session,ajaxPage.snapshot,field('Next stage').id);
 await fill('Budget','500');
 ajaxPage=await ajaxLive.click(ajaxPage.session,ajaxPage.snapshot,field('Previous stage').id);
 if(multipart){
  const bytes=Buffer.from('Synthetic attachment bytes');
  const doc={id:'synthetic',name:'cv.txt',mimeType:'text/plain',buffer:bytes,size:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')};
  const attached=await ajaxLive.attachDocument(ajaxPage.session,ajaxPage.snapshot,field('AJAX sample attachment').id,doc);
  assert.equal(attached.attached,true);assert.equal(attached.externalUploadConfirmed,false);
 }
 const probe=await ajaxLive.probeSubmission(ajaxPage.session,ajaxPage.snapshot,field('Submit').id);
 assert.equal(probe.candidates[0]?.mime,multipart?'multipart/form-data':'application/json');
 assert.equal(probe.executionAvailable,true,JSON.stringify(probe));
 const plan=await ajaxLive.ajaxSubmissionPlan(ajaxPage.session,probe.snapshot,probe.element);
 const request={session:ajaxPage.session,action:'form-submit',description:'OFFLINE synthetic AJAX submission',digest:createHash('sha256').update(JSON.stringify(plan)).digest('hex'),notAfter:plan.expires};
 const a=ajaxApprovals.request(request);assert.throws(()=>ajaxApprovals.consume(a.id,request));
 const decision=await fetch(ajaxUI.url+'/decide',{method:'POST',headers:{Origin:new URL(ajaxUI.url).origin,'Content-Type':'application/json'},body:JSON.stringify({id:a.id,allow:true})});
 assert.equal(decision.status,200);assert.ok(ajaxApprovals.consume(a.id,request));assert.throws(()=>ajaxApprovals.consume(a.id,request));
 const outcome=await ajaxLive.submitAjax(ajaxPage.session,probe.snapshot,probe.element,plan);
 assert.equal(outcome.attempted,true,JSON.stringify(outcome));assert.equal(outcome.httpStatus,200);assert.equal(outcome.demo,true);assert.equal(outcome.confirmed,false);
 const evidence=await ajaxLive.submissionEvidence(ajaxPage.session);assert.equal(evidence.evidenceAvailable,true);assert.equal(evidence.transport,'ajax');assert.equal(evidence.confirmed,false);
 await assert.rejects(ajaxLive.submitAjax(ajaxPage.session,probe.snapshot,probe.element,plan),/candidate unavailable/);
 console.log('OFFLINE APPROVED ONE-SHOT AJAX '+(multipart?'MULTIPART':'JSON')+' POST AND RESPONSE METADATA OK');
}finally{await ajaxLive.close(ajaxPage.session).catch(()=>{});await ajaxUI.close()}
}
