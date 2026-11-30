import {reviewedEntryRequest} from './public-entry-routes.mjs';
import {filePickerPresentation} from './file-picker-presentation.mjs';
import {formSnapshotNodes} from './form-snapshot-order.mjs';
import {reviewNativeFields} from './form-review.mjs';
import {buttonRole,dynamicControlKind} from './form-control-diagnostics.mjs';
import {localWorkSites,localWorkRequestAllowed} from './local-work-sites.mjs';
import {humanVerificationVisible,verificationDependencyBlocked,draftReadiness} from './human-verification.mjs';
import {validateFileSelection} from './form-attachment-policy.mjs';
import {observeRenderSafely} from './render-readiness.mjs';
import {allowRenderAsset,reviewedBundleResponseOK,bootstrapPageURL,anonymousBootstrapRead,anonymousBootstrapResponseOK} from './dynamic-asset-policy.mjs';
import {publicFetch,fulfillPublicResponse} from './public-network.mjs';
import {randomUUID} from 'node:crypto';
import {classifyReadError} from './navigation-diagnostics.mjs';
import {launchBrowser} from './browser-engine.mjs';
import {approvedAssetOrigins,origins,readURL,readReviewedNavigationURL,readViewURL,requestAllowed,pageOutcome,safeReadRedirect} from './desktop-policy.mjs';
import {createResourceDiagnostics} from './resource-diagnostics.mjs';
import {canDraft,validateDraft,findRef,StaleReferenceError,resolveDraftOption,normalizedOptionLabel,canRenderFirstDraft} from './desktop-live-policy.mjs';
import {sensitiveField} from '../privacy.mjs';
import {createHash} from 'node:crypto';
import {createPostPermit,submissionRedirect,createReceiptReadPermit} from './submission-permit.mjs';
import {nativePostMatches} from './native-post.mjs';
import {createAjaxProbe,createAjaxExecutionPermit,executableAjaxCandidate} from './ajax-probe.mjs';
import {authEndpoint,safeAuthRedirect,canRenewAuthPermit} from './human-auth-policy.mjs';
import {createSubmissionLedger} from './submission-ledger.mjs';
import {storeReceipt,storeResponseEvidence} from './receipt-store.mjs';
import {join} from 'node:path';
// Only a uniquely associated visible native label may represent a hidden choice.
// Executed in the page; returns the label element, never a value or a selector.
function visibleChoiceLabel(e){
 if(!e.isConnected||e.tagName!=='INPUT'||!['checkbox','radio'].includes(e.type)||e.disabled||e.readOnly||e.closest('[inert],[disabled]'))return null;
 const labels=Array.from(e.labels||[]).filter(l=>{
  if(l.control!==e||l.closest('[hidden],[inert],[aria-hidden=true]')||l.querySelector('a,button,input:not([type=radio]):not([type=checkbox]),textarea,select,[contenteditable]'))return false;
  const r=l.getBoundingClientRect(),s=getComputedStyle(l);
  return r.width>0&&r.height>0&&s.display!=='none'&&s.visibility==='visible'&&!!l.innerText.trim();
 });
 return labels.length===1?labels[0]:null;
}
const fixture='https://example.org/ecoagent-local-fixture';
const fixtureNext=fixture+'/next';
const fixtureDownload=fixture+'/document.txt';
const fixtureSubmit=fixture+'/submit';
const sampleDocument=Buffer.from('ECOAGENT synthetic document for offline testing.\n','utf8');
const sampleHash=createHash('sha256').update(sampleDocument).digest('hex');
const html='<html><head><title>ECOAGENT local form fixture</title></head><body><h1>Draft only</h1><form method="post" enctype="multipart/form-data" action="'+fixtureSubmit+'"><label>Project <input name="project" aria-required="true" maxlength="40"></label><label>Summary <textarea name="summary"></textarea></label><label>Category <select name="category"><option>Research</option><option>Environment</option></select></label><label>Accept demo <input type="checkbox" name="demoConsent"></label><label>Sample document <input type="file" name="demoDocument" multiple></label><label>Password <input type="password" name="password"></label><button type="submit">Submit</button><a href="'+fixtureNext+'">Next page</a></form></body></html>';
const dynamicHTML='<html><head><title>ECOAGENT dynamic fixture</title></head><body><form id="draft"><label>Project <input name="project" required></label><button type="button" id="expand">Add details</button><section id="details" hidden><span id="summaryPrompt">Summary</span><textarea name="summary" aria-labelledby="summaryPrompt" required></textarea><div role="textbox" contenteditable="true" aria-label="Additional notes" style="min-height:24px;border:1px solid #777"></div><div role="textbox" contenteditable="true" aria-label="Password" style="min-height:24px;border:1px solid #777"></div></section><button type="button" id="nextStage">Next stage</button><section id="budgetStage" hidden><label>Budget <input name="budget" type="number" min="1" required></label><button type="button" id="previousStage">Previous stage</button></section><label>AJAX sample attachment <input type="file" name="ajaxDocument" accept=".txt"></label><button type="submit">Submit</button></form><script>document.getElementById("expand").addEventListener("click",()=>{document.getElementById("details").hidden=false});document.getElementById("nextStage").addEventListener("click",()=>{const f=document.getElementById("draft");const project=f.elements.project;const summary=f.elements.summary;if(!project.value.trim()||!summary.value.trim())return;document.getElementById("budgetStage").hidden=false;document.getElementById("details").hidden=true;project.closest("label").hidden=true;document.getElementById("expand").hidden=true;document.getElementById("nextStage").hidden=true});document.getElementById("previousStage").addEventListener("click",()=>{document.getElementById("budgetStage").hidden=true;document.getElementById("details").hidden=false;document.querySelector("[name=project]").closest("label").hidden=false;document.getElementById("expand").hidden=false;document.getElementById("nextStage").hidden=false});document.getElementById("draft").addEventListener("submit",e=>{e.preventDefault();const f=e.target;if(f.elements.ajaxDocument.files.length){fetch("/ecoagent-local-fixture/ajax",{method:"POST",body:new FormData(f)}).catch(()=>{});return}fetch("/ecoagent-local-fixture/ajax",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({project:f.elements.project.value,summary:f.elements.summary.value,budget:f.elements.budget.value})}).catch(()=>{});});</script></body></html>';
export const maxTabs=80;
export function createLive(root,{ttl=600000,onClose=()=>{},visible=false,ledger=createSubmissionLedger(),approvalDeadline=()=>0}={}){
 let session=null;
 async function close(){const s=session;session=null;if(s){clearTimeout(s.timer);try{await s.browser.close().catch(()=>{})}finally{onClose(s.id)}}return {closed:!!s}}
 function arm(s){clearTimeout(s.timer);s.timer=setTimeout(()=>{if(session!==s)return;if(s.active||approvalDeadline(s.id)>Date.now())arm(s);else void close()},s.handoff?Math.max(ttl,900000):ttl);s.timer.unref()}
 function lookup(id){if(!session||session.id!==id)throw Error('Unknown live session');return session}
 async function authenticationRequired(s){
  if(s.demo)return false;
  for(const frame of s.page.frames())if(await frame.locator('input[type=password],input[autocomplete=one-time-code]').count())return true;
  return false;
 }
 async function manualReason(s){
  if(s.demo)return null;
  if(await authenticationRequired(s))return 'authentication_required';
  if(await humanVerificationVisible(s.page))return 'human_verification_required';
  return null;
 }
 async function pauseForHuman(s,reason){
  for(const r of s.refs.values())await r.handle.dispose().catch(()=>{});
  s.refs.clear();s.snapshot=randomUUID();s.handoff=true;s.manualReason=reason;
  return {session:s.id,snapshot:s.snapshot,blocked:true,reason,manualRequired:true,submitted:false,elements:[]};
 }
 async function assertSafePage(s){
  if(s.demo)return;
  if(s.localView&&!localWorkSites.enabled(s.origin))throw new StaleReferenceError('Public view authorization revoked');
  const u=readViewURL(s.page.url());
  if(u.origin!==s.origin)throw Error('Origin changed');
  const reason=await manualReason(s);if(reason){await pauseForHuman(s,reason);throw new StaleReferenceError(reason==='authentication_required'?'Authentication screen; manual access required':'Human verification required')}
 }
 async function inspect(s){
  if(!s.demo){const u=readViewURL(s.page.url());if(u.origin!==s.origin)throw Error('Origin changed');}
  const reason=await manualReason(s);if(reason)return pauseForHuman(s,reason);
  if(!s.humanAuth){s.handoff=false;s.manualReason=null;}await assertSafePage(s);
  const rendering=(s.draftMode||s.dynamicDemo||!s.demo||s.localView)?await observeRenderSafely(s.page,s.status,()=>Object.entries(s.resources.snapshot().counts).filter(([k])=>/^(policy_block|draft_url_block|redirect_block):/.test(k)).reduce((sum,[,n])=>sum+n,0),{waitForFields:!!s.dynamicDraft,blockedStyles:()=>Object.entries(s.resources.snapshot().counts).filter(([k])=>/^(policy_block|draft_url_block|redirect_block|upstream_error):stylesheet$/.test(k)).reduce((sum,[,n])=>sum+n,0)}):null;
  // A delayed page can reveal authentication fields; re-check before exposing metadata.
  if(rendering){const delayedReason=await manualReason(s);if(delayedReason)return pauseForHuman(s,delayedReason);await assertSafePage(s)}

  for(const r of s.refs.values())await r.handle.dispose().catch(()=>{});s.refs.clear();s.snapshot=randomUUID();
  const fields=[];const nodes=await formSnapshotNodes(s.page,{includeFilePickers:!!s.draftMode});
  try{
   for(const handle of nodes.slice(0,s.draftMode?240:150)){
    if(fields.length>=(s.draftMode?120:60))continue;
    const visibleControl=await handle.isVisible().catch(()=>false);
    const picker=!visibleControl&&s.draftMode?await handle.evaluate(filePickerPresentation).catch(()=>null):null;
    const choiceHandle=!visibleControl&&!picker&&s.draftMode?await handle.evaluateHandle(visibleChoiceLabel).catch(()=>null):null;
    const choice=choiceHandle?.asElement()??null;
    if(choiceHandle&&!choice)await choiceHandle.dispose().catch(()=>{});
    if(!visibleControl&&!picker&&!choice)continue;
    const info=await handle.evaluate(e=>({tag:e.tagName.toLowerCase(),type:e.isContentEditable?'contenteditable':e.type||'',plainEditor:!!(e.isContentEditable&&e.matches('[contenteditable][role=textbox],[contenteditable=plaintext-only]')&&['DIV','SPAN','P'].includes(e.tagName)&&!e.parentElement?.isContentEditable&&!e.closest('[aria-readonly=true],[aria-disabled=true],[inert]')&&!e.querySelector('input,textarea,select,button,[contenteditable],iframe,a[href]')),name:e.name||'',label:(()=>{const clean=x=>{if(!x||x.matches('input,textarea,select,button,[contenteditable],script,style'))return '';const copy=x.cloneNode(true);copy.querySelectorAll('input,textarea,select,button,[contenteditable],script,style').forEach(n=>n.remove());return String(copy.textContent||'').trim()};const aria=(e.getAttribute('aria-labelledby')||'').trim().split(/\s+/).filter(Boolean).slice(0,8).map(id=>clean(e.ownerDocument.getElementById(id))).filter(Boolean).join(' ');const question=e.matches('input,textarea,select')?e.closest('.application-question'):null;const prompts=question?Array.from(question.querySelectorAll('.application-label')).filter(x=>x.closest('li.application-question')===question):[];const group=e.closest('fieldset,[role=radiogroup],[role=group]');const legend=group?.tagName==='FIELDSET'?Array.from(group.children).find(n=>n.tagName==='LEGEND'):null;const groupAria=group?(group.getAttribute('aria-labelledby')||'').trim().split(/\s+/).filter(Boolean).slice(0,8).map(id=>clean(e.ownerDocument.getElementById(id))).filter(Boolean).join(' '):'';const prompt=(prompts.length===1?clean(prompts[0]):'')||groupAria||group?.getAttribute('aria-label')||clean(legend);const direct=aria||e.getAttribute('aria-label')||Array.from(e.labels||[]).map(clean).filter(Boolean).join(' ');return (['radio','checkbox'].includes(e.type)&&prompt&&direct&&prompt!==direct?prompt+' — '+direct:direct||prompt)||e.getAttribute('placeholder')||e.getAttribute('alt')||((!e.isContentEditable&&(e.tagName==='BUTTON'||e.tagName==='A'||e.hasAttribute('role')))?e.innerText:'')||''})(),autocomplete:e.autocomplete||'',required:!!e.required,ariaRequired:e.getAttribute('aria-required')==='true',maxLength:Number.isInteger(e.maxLength)&&e.maxLength>=0?e.maxLength:null,disabled:!!e.disabled,readOnly:!!e.readOnly||e.getAttribute('aria-readonly')==='true',href:e.tagName==='A'?e.href:'',associatedForm:!!e.form,override:e.hasAttribute('formaction')||e.hasAttribute('formmethod')||e.hasAttribute('formenctype')||e.hasAttribute('formtarget')})).catch(()=>null);
    if(!info){if(choice)await choice.dispose().catch(()=>{});continue;}
    if(picker)info.label=picker.label;
    const attachment=(s.demo||s.draftMode)&&s.status===200&&info.tag==='input'&&info.type==='file'&&!info.disabled;
    if(!attachment&&sensitiveField(info)){if(choice)await choice.dispose().catch(()=>{});continue;}
    const id=randomUUID();let href=null,external=null;if(info.href)try{const u=readViewURL(info.href);if(u.origin===s.origin&&(!s.demo||u.href===fixtureNext||u.href===fixture))href=u.href;else if(!s.demo&&!s.draftMode&&s.status===200)external=u.href}catch{}
    const draft=(s.demo||s.draftMode)&&canDraft(info)&&s.status===200;
    const dynamicControl=(s.dynamicDraft||s.dynamicDemo)&&s.status===200&&!!dynamicControlKind(await dynamicButtonInfo(handle),s.page.url());
    const toggle=(s.demo||s.draftMode)&&s.status===200&&info.tag==='input'&&['checkbox','radio'].includes(info.type)&&!info.disabled&&!info.readOnly;
    const visual=await (choice||handle).evaluate(e=>{
     const r=e.getBoundingClientRect(),left=Math.max(0,r.left),top=Math.max(0,r.top),right=Math.min(innerWidth,r.right),bottom=Math.min(innerHeight,r.bottom);
     if(![left,top,right,bottom].every(Number.isFinite)||right<=left||bottom<=top)return null;
     return {x:Math.floor(left),y:Math.floor(top),width:Math.ceil(right)-Math.floor(left),height:Math.ceil(bottom)-Math.floor(top)};
    }).catch(()=>null);
    if(choice)await choice.dispose().catch(()=>{});
    // Native Playwright locator handles are already the source of truth. Return
    // only visible option labels, not the raw option values or current selection.
    const selectView=info.tag==='select'&&!info.disabled?await handle.evaluate(e=>{
     const options=Array.from(e.options).filter(o=>!o.hidden&&!o.closest('[hidden]'));
     return {options:options.slice(0,50).map(o=>({label:o.label.trim().slice(0,160),disabled:o.disabled||o.parentElement?.matches('optgroup:disabled')===true})).filter(o=>o.label),optionsTruncated:options.length>50};
    }).catch(()=>({})): {};
    s.refs.set(id,{handle,info,href,external,picker,choicePresentation:!!choice});fields.push({id,visualIndex:fields.length+1,viewportBounds:visual,tag:info.tag,type:info.type,label:String(info.label).replace(/\s+/g,' ').trim().slice(0,160),required:info.required,requiredHint:!!(info.required||info.ariaRequired||/^\s*\*/.test(info.label)),...(info.maxLength!==null?{maxLength:info.maxLength}:{}),...(buttonRole(info)?{buttonRole:buttonRole(info)}:{}),...selectView,draft,toggle,attachment,...(picker?{filePickerPresentation:picker.kind,offlineSelectionOnly:true}:{}),...(choice?{choicePresentation:'associated_label'}:{}),dynamicControl:!!dynamicControl,follow:!!href||!!external,...(external?{externalOrigin:new URL(external).origin}:{}),inViewport:visual!==null,click:!!(s.dynamicDemo&&s.page.url()===fixture&&info.tag==='button'&&info.type==='button'&&!info.disabled&&await handle.evaluate(e=>['expand','nextStage','previousStage'].includes(e.id)))});
   }
  }finally{for(const h of nodes)if(![...s.refs.values()].some(r=>r.handle===h))await h.dispose().catch(()=>{})}
  return {session:s.id,snapshot:s.snapshot,demo:s.demo,draftMode:s.draftMode,dynamicDraft:!!s.dynamicDraft,stagedOffline:!!s.stagedOffline,...(s.renderFirst?{renderFirst:true}:{}),tab:s.tabs.indexOf(s.page)+1,url:s.page.url(),title:await s.page.title(),status:s.status,outcome:pageOutcome(s.status),resourceDiagnostics:s.resources.snapshot(),...(rendering?{rendering}:{}),text:(await s.page.locator('body').evaluate(body=>{let text=body.innerText;for(const e of body.querySelectorAll('[contenteditable],[role=textbox]')){const value=e.innerText;if(value)text=text.split(value).join('[editable text]');}return text.slice(0,5000)})),elements:fields};
 }
 async function recordNavigation(s,r){s.status=r?.status()??null;s.statuses ||= new Map();s.statuses.set(s.page,s.status);return inspect(s)}
 async function dynamicButtonInfo(handle){return handle.evaluate(e=>({connected:e.isConnected,tag:e.tagName.toLowerCase(),type:e.type,role:e.getAttribute('role')||'',inListbox:!!e.closest('[role=listbox]'),safeOption:!e.closest('a[href],button,input,textarea,select,[contenteditable],[aria-disabled=true]')&&!e.querySelector('a[href],button,input,textarea,select,[contenteditable]'),disabled:e.disabled||e.getAttribute('aria-disabled')==='true',associatedForm:!!e.form,override:['formaction','formmethod','formtarget','formenctype','formnovalidate'].some(a=>e.hasAttribute(a)),label:(e.getAttribute('aria-label')||e.innerText||'').trim().slice(0,160)}));}
 async function navigate(s,url){const page=s.page;const navigation={page,url};s.bootstrapNavigation=navigation;try{const r=await page.goto(url,{waitUntil:'domcontentloaded',timeout:30000});return await recordNavigation(s,r)}finally{if(s.bootstrapNavigation===navigation)s.bootstrapNavigation=null}}
 function requestBootstrapPage(s,req){try{const frame=req.frame(),page=frame.page();return bootstrapPageURL({frameURL:frame.url(),pendingURL:s.bootstrapNavigation?.page===page?s.bootstrapNavigation.url:'',mainFrame:frame===page.mainFrame(),samePage:page===s.page});}catch{return ''}}
 async function navigationGuard(s,discard){
  if(!(s.demo||s.draftMode))return null;
  const changed=await s.page.locator('input,textarea,select').evaluateAll(nodes=>nodes.filter(e=>{
   if(e.type==='file')return e.files.length>0;
   if(['checkbox','radio'].includes(e.type))return e.checked!==e.defaultChecked;
   if(e.tagName==='SELECT')return Array.from(e.options).some(o=>o.selected!==o.defaultSelected)&&!(e.selectedIndex===0&&!Array.from(e.options).some(o=>o.defaultSelected));
   return e.value!==e.defaultValue&&typeof e.defaultValue==='string';
  }).length);
  if((changed||s.editorEditedPages?.has(s.page))&&!discard)return {blocked:true,reason:'unsaved_draft',changedFields:changed+(s.editorEditedPages?.has(s.page)?1:0),session:s.id,snapshot:s.snapshot,submitted:false};
  return null;
 }
 async function ajaxSubmissionPlan(s,ref,element){
  await assertSafePage(s);
  const p=s.ajaxCandidate;
  if(!p||p.expires<=Date.now()||p.snapshot!==ref||p.element!==element||p.url!==s.page.url()||p.tab!==s.tabs.indexOf(s.page)+1||s.snapshot!==ref||s.handoff||s.humanAuth||s.authenticatedPreviewBlocked||s.localView||s.lastSubmission?.attempted||!s.stagedOffline||s.status!==200||!(s.dynamicDraft||s.dynamicDemo))throw new StaleReferenceError('AJAX candidate unavailable');
  if(!s.demo&&verificationDependencyBlocked(s.resources.snapshot()))throw new StaleReferenceError('Verification dependency blocked');
  if(!s.demo&&s.editorEditedPages?.has(s.page))throw new StaleReferenceError('Custom editor requires submission review');
  const r=findRef(ref,s.snapshot,s.refs,element);
  const valid=await r.handle.evaluate(e=>e.isConnected&&!e.disabled&&e.type==='submit'&&!!e.form&&e.form.checkValidity()&&!['formaction','formmethod','formenctype','formtarget','formnovalidate'].some(a=>e.hasAttribute(a))&&(!e.form.target||e.form.target==='_self')).catch(()=>false);
  if(!valid||!await r.handle.isVisible())throw new StaleReferenceError('Submission form invalid');
  return p;
 }
 async function submissionPlan(s,ref,element){
  await assertSafePage(s);
  if(s.editorEditedPages?.has(s.page))throw new StaleReferenceError('Custom editor requires submission review');
  if(!s.demo&&verificationDependencyBlocked(s.resources.snapshot()))throw new StaleReferenceError('Verification dependency blocked');
  if(s.localView||!s.draftMode&&!s.demo||s.dynamicDemo||s.handoff||s.humanAuth||s.status!==200)throw new StaleReferenceError('Draft required');
  if(s.dynamicDraft){s.stagedOffline=true;s.visualAssetsFrozen=true;}
  const r=findRef(ref,s.snapshot,s.refs,element);
  let f;
  try{f=await r.handle.evaluate(async e=>{
   const form=e.form;
   if(!e.isConnected||e.disabled||e.type!=='submit'||!form)return {blocked:'Submission control unavailable'};
   if(!form.checkValidity())return {blocked:'Submission form invalid'};
   // The reviewed Awesome Foundation form declares novalidate itself.
   // Keep explicit checkValidity, required hints, exact destination and chapter binding;
   // never set novalidate, modify anti-abuse fields, or override site submission handlers.
   const awesomeForm=form.noValidate&&location.href==='https://www.awesomefoundation.org/en/submissions/new?chapter=conservationandclimate'&&form.id==='new_project'&&form.action==='https://www.awesomefoundation.org/en/submissions'&&form.method==='post'&&form.enctype==='multipart/form-data'&&Array.from(form.elements).some(x=>x.type==='hidden'&&x.name==='chapter'&&x.value==='conservationandclimate');
   if(e.hasAttribute('formaction')||e.hasAttribute('formmethod')||e.hasAttribute('formenctype')||e.hasAttribute('formtarget')||(form.noValidate&&!awesomeForm)||e.formNoValidate||form.target&&form.target!=='_self')return {blocked:'Unsupported submission target'};
   if(awesomeForm){
    for(const name of ['project[name]','project[email]','project[title]','project[about_project]','project[use_for_money]','project[about_me]']){
     const fields=Array.from(form.elements).filter(x=>x.name===name&&!x.disabled&&['INPUT','TEXTAREA'].includes(x.tagName));
     if(fields.length!==1||!fields[0].value.trim()||!fields[0].checkValidity()||(fields[0].maxLength>=0&&fields[0].value.length>fields[0].maxLength))return {blocked:'Submission required fields incomplete'};
    }
   }
   // Some public sites indicate required fields only in their labels or ARIA.
   for(const field of Array.from(form.elements)){
    if(field.disabled||!['INPUT','TEXTAREA','SELECT'].includes(field.tagName)||['hidden','submit','reset','button','image'].includes(field.type)||!field.getClientRects().length)continue;
    const label=Array.from(field.labels||[]).map(l=>{const c=l.cloneNode(true);c.querySelectorAll('input,textarea,select,button').forEach(n=>n.remove());return c.textContent||''}).join(' ');
    const hinted=field.getAttribute('aria-required')==='true'||/^\s*\*/.test(field.getAttribute('aria-label')||label);
    if(hinted&&!field.required&&(field.type==='file'?!field.files.length:field.type==='radio'?!(field.checked||!!field.name&&Array.from(form.elements).some(other=>other.type==='radio'&&!other.matches(':disabled')&&other.name===field.name&&other.form===field.form&&other.getRootNode()===field.getRootNode()&&other.checked)):field.type==='checkbox'?!field.checked:!field.value.trim()))return {blocked:'Submission required fields incomplete'};
   }
   const normalize=x=>String(x).replace(/\r\n|\r|\n/g,'\r\n');
   const entries=[];for(const [key,value] of new FormData(form,e)){if(typeof value==='string')entries.push([normalize(key),normalize(value)]);else{const hash=await crypto.subtle.digest('SHA-256',await value.arrayBuffer());entries.push([normalize(key),value.name,value.size,Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('')]);}}
   const hashEntries=async items=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(items)))),b=>b.toString(16).padStart(2,'0')).join('');
   // Approval remains bound to all successful controls and file bytes. Only the
   // duplicate fingerprint ignores known framework CSRF values in hidden inputs.
   const csrfNames=new Set(['authenticity_token','csrfmiddlewaretoken','_csrf','_csrf_token','csrf_token','__requestverificationtoken']);
   const controls=Array.from(form.elements);
   const volatile=new Set(controls.filter(x=>x.tagName==='INPUT'&&x.type==='hidden'&&csrfNames.has(x.name.toLowerCase())&&controls.filter(y=>y.name===x.name).length===1).map(x=>x.name));
   const stable=entries.map(x=>volatile.has(x[0])&&x.length===2?[x[0],'[csrf]']:x);
   return {action:form.action,method:form.method,enctype:form.enctype,fieldCount:entries.length,digest:await hashEntries(entries),dedupeDigest:await hashEntries(stable)};
  })}catch{throw new StaleReferenceError('Submission form inspection failed')}
  if(f?.blocked)throw new StaleReferenceError(f.blocked);
  if(!f||f.method!=='post'||!['multipart/form-data','application/x-www-form-urlencoded'].includes(f.enctype)||(s.demo&&f.action!==fixtureSubmit))throw new StaleReferenceError('Unsupported submission target');
  let destination;try{destination=readURL(f.action)}catch{throw new StaleReferenceError('Unsupported submission target')}
  if(destination.origin!==s.origin)throw new StaleReferenceError('Unsupported submission target');
  return {session:s.id,snapshot:s.snapshot,element,tab:s.tabs.indexOf(s.page)+1,url:s.page.url(),...f,demo:s.demo,dynamicDraft:!!s.dynamicDraft};
 }
 async function run(id,fn){const s=lookup(id);s.active=true;try{return await fn(s)}catch(e){if(!(e instanceof StaleReferenceError))await close();throw e}finally{s.active=false;if(session===s)arm(s)}}
 async function attachFiles(s,ref,element,documents){
  await assertSafePage(s);
  if(!(s.demo||s.draftMode)||s.status!==200)throw new StaleReferenceError('Draft required');
  const r=findRef(ref,s.snapshot,s.refs,element);
  if(r.info.tag!=='input'||r.info.type!=='file')throw new StaleReferenceError('Invalid file input');
  if(r.picker&&JSON.stringify(await r.handle.evaluate(filePickerPresentation))!==JSON.stringify(r.picker))throw new StaleReferenceError('Invalid file input');
  const state=await r.handle.evaluate(e=>({valid:e.isConnected&&e.type==='file'&&!e.disabled,multiple:e.multiple,existingFiles:e.files.length,accept:e.accept}));
  if(!state.valid)throw new StaleReferenceError('Invalid file input');
  try{validateFileSelection(state,documents)}catch(e){throw new StaleReferenceError(e.message)}
  // In a dynamic draft, file selection may trigger asynchronous upload handlers.
  // Retain the existing non-submission boundary for the entire staged session.
  if(s.dynamicDraft||s.localView)s.stagedOffline=true;
  s.visualAssetsFrozen=true;
  try{await r.handle.setInputFiles(documents.map(d=>({name:d.name,mimeType:d.mimeType,buffer:d.buffer})),{timeout:10000})}catch{throw new StaleReferenceError('Attachment selection failed')}
  let files;try{files=await r.handle.evaluate(async e=>Promise.all(Array.from(e.files,async f=>{
   const digest=await crypto.subtle.digest('SHA-256',await f.arrayBuffer());
   return {name:f.name,size:f.size,sha256:Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('')};
  })))}catch{throw new StaleReferenceError('Attachment browser digest failed')}
  if(files.length!==documents.length||files.some((f,i)=>f.name!==documents[i].name||f.size!==documents[i].size||f.sha256!==documents[i].sha256))throw new StaleReferenceError('Attachment verification failed');
  return {attached:true,files,submitted:false,externalUploadConfirmed:false,stagedOffline:!!s.stagedOffline};
 }
 return {
 // Cross-origin research is opened in a fresh anonymous session; never changes the source or its routing policy.
 externalLink:(id,ref,element)=>run(id,async s=>{
  const r=findRef(ref,s.snapshot,s.refs,element);
  if(!r.external)return null;
  if(s.demo||s.draftMode||s.status!==200)throw new StaleReferenceError('External research only');
  await assertSafePage(s);
  if(!await r.handle.evaluate((e,url)=>e.isConnected&&e.tagName==='A'&&e.href===url&&!e.hasAttribute('download'),r.external))throw new StaleReferenceError('Link changed');
  const u=readViewURL(r.external);if(u.origin===s.origin)throw new StaleReferenceError('Not external');
  return u.href;
 }),
 async open(url,demo=false,draftMode=false,dynamicDemo=false,dynamicDraft=false){
  if(session)throw Error('Close current live session first');const u=demo?readURL(fixture):readViewURL(url);const localView=!demo&&localWorkSites.enabled(u.origin);
  // Import lazily: health and invalid-input tests work without browser installation.
  const {chromium}=await import('playwright');
  const browser=await launchBrowser(chromium,{headless:!visible,chromiumSandbox:true,timeout:15000,env:Object.fromEntries(Object.entries(process.env).filter(([k])=>!/(KEY|TOKEN|SECRET|PASSWORD|CREDENTIAL|AUTH)/i.test(k)))},{fixture:demo});
  const s={id:randomUUID(),browser,origin:u.origin,localView,demo,draftMode,dynamicDemo:demo&&dynamicDemo,dynamicDraft:!demo&&draftMode&&dynamicDraft,tabs:[],refs:new Map(),active:true,resources:createResourceDiagnostics({dependencyOrigins:!demo&&(localView||draftMode&&dynamicDraft)})};session=s;
  try{
   const c=await browser.newContext({acceptDownloads:demo,serviceWorkers:'block',javaScriptEnabled:s.dynamicDemo||s.dynamicDraft||(!demo&&!draftMode)});
   await c.route('**/*',async r=>{
    const req=r.request();
    if(s.ajaxProbe||s.ajaxExecution){
     let mainFrame=false;try{mainFrame=req.frame()===s.page.mainFrame()}catch{}
     const metadata={url:req.url(),method:req.method(),type:req.resourceType(),mainFrame,body:['POST','PUT','PATCH','DELETE'].includes(req.method())?req.postDataBuffer():null,contentType:req.headers()['content-type']};
     if(s.ajaxProbe){const probe=s.ajaxProbe;await probe.observe(metadata);return r.abort()}
     const ex=s.ajaxExecution;
     if(!await ex.permit.consume(metadata)||s.ajaxExecution!==ex)return r.abort();
     ex.attempted=true;
     try{
      if(demo){ex.httpStatus=200;ex.mime='application/json';await r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({ok:true,reference:'ECOAGENT-OFFLINE-ONLY'})});return}
      const res=await r.fetch({maxRedirects:0,maxRetries:0,timeout:15000});
      try{
       ex.httpStatus=res.status();const mime=String(res.headers()['content-type']||'').split(';')[0].trim().toLowerCase();ex.mime=/^[a-z0-9.+-]+\/[a-z0-9.+-]+$/.test(mime)?mime:null;
       if(res.status()>=300&&res.status()<400)return await r.fulfill({status:409,contentType:'text/plain',body:'AJAX redirect requires manual review'});
       return await r.fulfill({response:res});
      }finally{await res.dispose()}
     }catch{await r.abort().catch(()=>{})}finally{ex.finish()}
     return
    }
    if(s.localView){
     if(s.localInteraction)s.localInteraction.blocked++;
     if(!localWorkRequestAllowed({raw:req.url(),origin:s.origin,method:req.method(),type:req.resourceType(),body:req.postDataBuffer(),enabled:localWorkSites.enabled(s.origin),stagedOffline:s.stagedOffline,localInteraction:!!s.localInteraction})){s.resources.record('policy_block',req.resourceType(),req.url());return r.abort()}
     try{const res=await publicFetch(req.url(),{method:req.method(),timeout:15000,maxBytes:8*1024*1024});try{if(res.status()>=300&&res.status()<400)return await r.abort();return await fulfillPublicResponse(r,res)}finally{await res.dispose()}}catch{return r.abort().catch(()=>{})}
    }
    // Only the one actual browser GET caused by the approved native POST may read a receipt.
    if(s.receiptPermit?.consume({url:req.url(),method:req.method(),main:req.isNavigationRequest()&&req.frame()===s.page.mainFrame(),previousURL:req.redirectedFrom()?.url(),previousMethod:req.redirectedFrom()?.method()})){
     try{const res=await r.fetch({maxRedirects:0,maxRetries:0,timeout:15000});try{
      if(res.status()<200||res.status()>=300)return await r.fulfill({status:409,contentType:'text/plain',body:'Receipt read requires manual review'});
      await r.fulfill({response:res});s.responseURL=req.url();s.responseStatus=res.status();return;
     }finally{await res.dispose()}}catch{await r.abort().catch(()=>{});return}
    }
    if(s.stagedOffline&&!demo&&!s.postPermit){s.resources.record('policy_block',req.resourceType());return r.abort()}
    if(!s.stagedOffline&&s.humanAuth&&Date.now()<s.humanAuth.expires&&s.humanAuth.permit.consume({url:req.url(),method:req.method(),main:req.isNavigationRequest()&&req.frame()===s.page.mainFrame()})){
     try{
      const res=await r.fetch({maxRedirects:0,maxRetries:0,timeout:15000});
      try{
       const status=res.status();
       if(status>=300&&status<400){
        const next=safeAuthRedirect(res.headers().location,req.url(),status);
        if(!next)return await r.fulfill({status:409,contentType:'text/plain',body:'Authentication redirect requires manual review'});
        return await r.fulfill({response:res});
       }
       return await r.fulfill({response:res});
      }finally{await res.dispose()}
     }catch{await r.abort().catch(()=>{});return}
    }
    if(s.localInteraction&&!demo){s.localInteraction.blocked++;return r.abort()}
    if(!s.handoff&&!s.humanAuth&&s.postPermit?.consume({url:req.url(),method:req.method(),main:req.isNavigationRequest()&&req.frame()===s.page.mainFrame()})){
     const plan=s.postPlan,permit=s.postPermit;
     if(s.dynamicDraft&&(!plan||!await nativePostMatches({body:req.postDataBuffer(),contentType:req.headers()['content-type'],enctype:plan.enctype,digest:plan.digest})||s.postPlan!==plan||s.postPermit!==permit)){
      s.postBlocked='submission_payload_mismatch';return await r.fulfill({status:409,contentType:'text/plain',body:'Native form body differs from the approved draft'});
     }
     s.postSent=true;
     if(demo){s.postStatus=200;return r.fulfill({status:200,contentType:'text/html',body:'<html><title>Synthetic receipt</title><body>OFFLINE TEST ONLY <a href="'+fixtureDownload+'">Download synthetic receipt</a></body></html>'})}
     try{const res=await r.fetch({maxRedirects:0,maxRetries:0,timeout:15000});try{s.postStatus=res.status();if(res.status()>=300&&res.status()<400){
      const next=submissionRedirect(res.headers().location,req.url(),res.status());
      if(!next)return await r.fulfill({status:409,contentType:'text/plain',body:'Submission response redirect requires manual review'});
      s.receiptPermit=createReceiptReadPermit(req.url(),next,res.status());
      return await r.fulfill({response:res,headers:{...res.headers(),location:next}});
     }return await r.fulfill({response:res})}finally{await res.dispose()}}catch{await r.abort().catch(()=>{});return}
    }
    if(s.stagedOffline&&!demo){s.resources.record('policy_block',req.resourceType());return r.abort()}
    if(demo){if(r.request().url()===fixtureDownload&&r.request().method()==='GET')return r.fulfill({status:200,headers:{'content-type':'text/plain','content-disposition':'attachment; filename="ecoagent-demo.txt"'},body:sampleDocument});if([fixture,fixtureNext].includes(r.request().url())&&r.request().method()==='GET')return r.fulfill({status:200,contentType:'text/html',body:r.request().url()===fixture?(s.dynamicDemo?dynamicHTML:html):'<html><title>Second page</title><body>Offline navigation successful</body></html>'});return r.abort()}
    if(allowRenderAsset({raw:req.url(),origin:s.origin,method:req.method(),type:req.resourceType(),approved:approvedAssetOrigins(),demo:s.demo,draftMode:s.draftMode,dynamicDraft:s.dynamicDraft,localView:s.localView,stagedOffline:s.stagedOffline,localInteraction:!!s.localInteraction,handoff:s.handoff,humanAuth:!!s.humanAuth,authenticatedPreviewBlocked:s.authenticatedPreviewBlocked,visualAssetsFrozen:!!s.visualAssetsFrozen,pageURL:requestBootstrapPage(s,req)})){
     try{
      const res=await publicFetch(req.url(),{method:'GET',timeout:15000,maxBytes:8*1024*1024});
      try{if(res.status()>=300&&res.status()<400){s.resources.record('redirect_block',req.resourceType(),req.url());return await r.abort()}if(!reviewedBundleResponseOK(req.url(),req.resourceType(),res.headers()['content-type'])){s.resources.record('policy_block',req.resourceType(),req.url());return await r.abort()}return await fulfillPublicResponse(r,res)}finally{await res.dispose()}
     }catch{s.resources.record('upstream_error',req.resourceType(),req.url());return await r.abort().catch(()=>{})}
    }
    // Read-only public form initialization. Never forwards browser cookies or applicant data.
    if(anonymousBootstrapRead({raw:req.url(),origin:s.origin,method:req.method(),type:req.resourceType(),pageURL:requestBootstrapPage(s,req),body:req.postDataBuffer(),dynamicDraft:s.dynamicDraft,stagedOffline:s.stagedOffline,visualAssetsFrozen:s.visualAssetsFrozen,handoff:s.handoff,humanAuth:!!s.humanAuth,localInteraction:!!s.localInteraction,authenticatedPreviewBlocked:s.authenticatedPreviewBlocked})){
     try{
      const res=await publicFetch(req.url(),{method:'GET',timeout:15000,maxBytes:2*1024*1024});
      try{if(s.stagedOffline||s.visualAssetsFrozen||s.handoff||s.humanAuth||res.status()!==200||!anonymousBootstrapResponseOK(req.resourceType(),res.headers()['content-type'])){s.resources.record('policy_block',req.resourceType(),req.url());return await r.abort()}return await fulfillPublicResponse(r,res)}finally{await res.dispose()}
     }catch{s.resources.record('upstream_error',req.resourceType(),req.url());return await r.abort().catch(()=>{})}
    }
    if(!requestAllowed(req.url(),s.origin,req.method())){s.resources.record('policy_block',req.resourceType(),req.url());return r.abort()}
    if(s.draftMode){try{if(!reviewedEntryRequest({raw:req.url(),approved:origins,origin:s.origin,method:req.method(),type:req.resourceType(),main:req.isNavigationRequest()&&req.frame()===s.page.mainFrame(),body:req.postDataBuffer()}))readURL(req.url())}catch{s.resources.record('draft_url_block',req.resourceType(),req.url());return r.abort()}}
    try{const res=await r.fetch({maxRedirects:0,maxRetries:0,timeout:15000});try{if(res.status()>=300&&res.status()<400&&res.status()!==304){const next=safeReadRedirect(res.headers().location,req.url(),s.origin,res.status(),req.method());if(!next){s.resources.record('redirect_block',req.resourceType(),req.url());return await r.fulfill({status:403,contentType:'text/plain',body:'Read redirect blocked by origin or URL policy'})}let hops=0;for(let prev=req.redirectedFrom();prev;prev=prev.redirectedFrom())hops++;if(hops>=4)return await r.fulfill({status:508,contentType:'text/plain',body:'Read redirect limit reached'});return await r.fulfill({response:res,headers:{...res.headers(),location:next}})}return await r.fulfill({response:res})}finally{await res.dispose()}}catch(error){s.resources.record('upstream_error',req.resourceType(),req.url());if(req.isNavigationRequest()){const diagnostic=classifyReadError(error);await r.fulfill({status:diagnostic==='upstream_timeout'?504:502,contentType:'text/plain',body:'ECOAGENT read diagnostic: '+diagnostic}).catch(()=>r.abort().catch(()=>{}))}else await r.abort().catch(()=>{})}
   });
   await c.routeWebSocket('**/*',ws=>ws.close());
   s.context=c;s.page=await c.newPage();s.tabs.push(s.page);c.on('page',p=>{if(!s.creating&&!s.tabs.includes(p))void p.close().catch(()=>{})});const initial=await navigate(s,u.href);
   if(!canRenderFirstDraft({dynamicDraft:s.dynamicDraft,localView:s.localView,stagedOffline:s.stagedOffline,manual:!!(s.handoff||s.humanAuth||s.authenticatedPreviewBlocked),verificationBlocked:verificationDependencyBlocked(s.resources.snapshot()),initial}))return initial;
   // Render again using the existing anonymous read-only policy, before accepting
   // any applicant data. No new origins or methods are permitted.
   s.draftMode=false;s.dynamicDraft=false;
   let loaded;
   try{loaded=await navigate(s,u.href);if(!loaded.blocked){await s.page.waitForLoadState('networkidle',{timeout:3000}).catch(()=>{});loaded=await inspect(s)}}
   finally{
    // Freeze the network BEFORE exposing any editable references.
    s.stagedOffline=true;s.visualAssetsFrozen=true;s.draftMode=true;s.dynamicDraft=true;s.renderFirst=true;
   }
   if(loaded?.blocked||s.handoff||s.humanAuth||s.authenticatedPreviewBlocked)return loaded;
   const recovered=await inspect(s);
   return {...recovered,renderFirst:true,recovery:'anonymous_render_then_offline_draft'};
  }catch(e){await close();throw e}finally{s.active=false;if(session===s)arm(s)}
 },
 humanTake:(id,renew=false)=>run(id,async s=>{
  if(s.localView)throw new StaleReferenceError('Public view only');
  if(!visible)throw new StaleReferenceError('Visible browser required');
  const needsAuth=!s.demo&&await authenticationRequired(s);
  if(renew&&(!needsAuth||!s.handoff||!canRenewAuthPermit(s.humanAuth)))throw new StaleReferenceError('Authentication renewal unavailable');
  if(needsAuth){
   const forms=await s.page.locator('form').evaluateAll(nodes=>nodes.filter(f=>f.querySelector('input[type=password],input[autocomplete=one-time-code]')).map(f=>({action:f.action,method:f.method,target:f.target,override:!!f.querySelector('[formaction],[formmethod],[formtarget]')})));
   if(forms.length!==1)throw new StaleReferenceError('One native authentication form required');
   const endpoint=authEndpoint(forms[0],s.origin);
   s.authenticatedPreviewBlocked=true;
   s.humanAuth={permit:createPostPermit(endpoint),expires:Date.now()+120000};
  }
  s.handoff=true;await s.page.bringToFront();return {humanReady:true,reason:s.manualReason||null,authenticationPermit:!!s.humanAuth};
 }),
 humanRelease:(id)=>run(id,async s=>{
  const reason=await manualReason(s);if(reason)return {blocked:true,reason,manualRequired:true};
  s.humanAuth=null;
  const state=await inspect(s);s.handoff=false;return state;
 }),
 current:()=>session?{session:session.id,tab:session.tabs.indexOf(session.page)+1,demo:session.demo,draftMode:session.draftMode,handoff:!!session.handoff,manualReason:session.manualReason||null,visible,publicOrigin:session.demo?'':session.handoff||session.authenticatedPreviewBlocked?'':(()=>{try{return new URL(session.page.url()).origin}catch{return ''}})()}:null,
 inspect:id=>run(id,inspect),
 locate:(id,query)=>run(id,async s=>{
  await assertSafePage(s);
  if(s.status!==200)return {blocked:true,reason:'page_unavailable',session:s.id};
  const needle=String(query).trim().toLowerCase();
  if(!needle||needle.length>160)throw new StaleReferenceError('Invalid search');
  const matches=await s.page.locator('a[href],button,input,textarea,select,[role=button],[role=menuitem],img[alt],h1,h2,h3,label').evaluateAll((nodes,q)=>nodes.flatMap(e=>{
   if(!e.getClientRects().length||e.closest('[hidden]')||e.matches('input[type=password],input[type=hidden],input[autocomplete=one-time-code]'))return [];
   const label=(e.getAttribute('aria-label')||e.getAttribute('alt')||e.getAttribute('placeholder')||Array.from(e.labels||[]).map(l=>l.textContent||'').join(' ')||((e.matches('input,textarea,select'))?'':e.innerText)||'').trim().replace(/\s+/g,' ').slice(0,160);
   if(!label.toLowerCase().includes(q))return [];
   const r=e.getBoundingClientRect();return [{label,tag:e.tagName.toLowerCase(),inViewport:r.bottom>0&&r.right>0&&r.top<innerHeight&&r.left<innerWidth}];
  }).slice(0,40),needle);
  // Refresh approved references; reuse actionable draft controls, and search additional approved navigation links.
  // Refresh references on each search so no stale handles survive.
  const fresh=await inspect(s);
  if(fresh.blocked)return fresh;
  const links=await s.page.locator('a[href]').elementHandles();
  const retained=new Set();const actionable=[];
  // Reuse only references already classified by the current safe inspector.
  // Searching must never grant a new capability or execute an action.
  for(const field of fresh.elements){if(actionable.length>=40)break;if(!field.label.toLowerCase().includes(needle)||!(field.draft||field.toggle||field.attachment||field.dynamicControl))continue;actionable.push(field);}
  try{
   for(const handle of links.slice(0,1000)){
    if(actionable.length>=40)break;
    if(!await handle.isVisible().catch(()=>false))continue;
    const info=await handle.evaluate(e=>({tag:'a',type:'',name:'',label:(e.getAttribute('aria-label')||e.innerText||e.querySelector('img[alt]')?.alt||'').trim().replace(/\s+/g,' ').slice(0,160),href:e.href,download:e.hasAttribute('download')})).catch(()=>null);
    if(!info||info.download||!info.label.toLowerCase().includes(needle)||sensitiveField(info))continue;
    let href=null,external=null;try{const u=readReviewedNavigationURL(info.href);if(u.origin===s.origin&&(!s.demo||[fixture,fixtureNext].includes(u.href)))href=u.href;else if(!s.demo&&!s.draftMode&&s.status===200&&u.origin!==s.origin)external=u.href;else continue}catch{continue}
    const ref=randomUUID();s.refs.set(ref,{handle,info,href,external});retained.add(handle);
    actionable.push({id:ref,label:info.label,tag:'a',follow:true,...(external?{externalOrigin:new URL(external).origin}:{}),inViewport:await handle.evaluate(e=>{const r=e.getBoundingClientRect();return r.bottom>0&&r.right>0&&r.top<innerHeight&&r.left<innerWidth})});
   }
  }finally{for(const h of links)if(!retained.has(h))await h.dispose().catch(()=>{})}
  return {session:s.id,snapshot:s.snapshot,matches,actionable,truncated:matches.length===40||actionable.length===40||links.length>1000};
 }),
 reveal:(id,ref,element)=>run(id,async s=>{
  await assertSafePage(s);
  if(s.status!==200)return {blocked:true,reason:'page_unavailable',session:s.id};
  const r=findRef(ref,s.snapshot,s.refs,element);
  if(!await r.handle.isVisible())throw new StaleReferenceError('Element not visible');
  await r.handle.scrollIntoViewIfNeeded({timeout:5000});
  return {...await inspect(s),revealed:true,submitted:false};
 }),
 scroll:(id,direction,amount)=>run(id,async s=>{
  await assertSafePage(s);
  if(s.status!==200)return {blocked:true,reason:'page_unavailable',session:s.id};
  if(!['up','down','top','bottom'].includes(direction)||!Number.isInteger(amount)||amount<100||amount>2000)throw new StaleReferenceError('Invalid scroll');
  const position=await s.page.evaluate(({direction,amount})=>{
   const root=document.scrollingElement||document.documentElement;
   const before=root.scrollTop;
   const target=direction==='top'?0:direction==='bottom'?root.scrollHeight:before+(direction==='up'?-amount:amount);
   root.scrollTop=target;
   return {before,y:root.scrollTop,height:root.scrollHeight,viewport:root.clientHeight};
  },{direction,amount});
  return {...await inspect(s),position,submitted:false};
 }),
 clickLink:(id,ref,element)=>run(id,async s=>{
  await assertSafePage(s);
  const r=findRef(ref,s.snapshot,s.refs,element);
  if(s.status!==200||r.info.tag!=='a'||!r.href)throw new StaleReferenceError('Only inspected approved navigation links');
  const blocked=await navigationGuard(s,false);if(blocked)return blocked;
  if(!await r.handle.evaluate((e,url)=>e.isConnected&&e.tagName==='A'&&e.href===url&&!e.hasAttribute('download'),r.href))throw new StaleReferenceError('Link changed');
  return {...await navigate(s,r.href),submitted:false};
 }),
 reload:(id,discard=false)=>run(id,async s=>{
  const blocked=await navigationGuard(s,discard);if(blocked)return blocked;
  const u=readViewURL(s.page.url());if(u.origin!==s.origin)throw Error('Origin changed');
  const r=await s.page.reload({waitUntil:'domcontentloaded',timeout:20000});return {...await recordNavigation(s,r),reloaded:true,submitted:false};
 }),
 history:(id,direction,discard=false)=>run(id,async s=>{
  const blocked=await navigationGuard(s,discard);if(blocked)return blocked;
  if(!['back','forward'].includes(direction))throw Error('Invalid history direction');
  const r=await (direction==='back'?s.page.goBack({waitUntil:'domcontentloaded',timeout:20000}):s.page.goForward({waitUntil:'domcontentloaded',timeout:20000}));
  const u=readViewURL(s.page.url());if(u.origin!==s.origin)throw Error('Origin changed');
  if(!r)return {...await inspect(s),history:direction,navigationConfirmed:false,submitted:false};
  return {...await recordNavigation(s,r),history:direction,navigationConfirmed:true,submitted:false};
 }),
 follow:(id,ref,element)=>run(id,async s=>{
  await assertSafePage(s);
  const r=findRef(ref,s.snapshot,s.refs,element);
  if(!r.href||s.status!==200)throw new StaleReferenceError('Only approved links');
  if(!await r.handle.evaluate((e,url)=>e.isConnected&&e.tagName==='A'&&e.href===url&&!e.hasAttribute('download'),r.href))throw new StaleReferenceError('Link changed');
  const blocked=await navigationGuard(s,false);
  if(blocked)return blocked;
  return navigate(s,r.href);
 }),
 fill:(id,ref,element,value)=>run(id,async s=>{if(!(s.demo||s.draftMode)||s.status!==200)throw new StaleReferenceError('Draft mode required');await assertSafePage(s);const r=findRef(ref,s.snapshot,s.refs,element);validateDraft(r.info,value);if(!await r.handle.evaluate(e=>e.isConnected&&!e.disabled&&!e.readOnly).catch(()=>false))throw new StaleReferenceError('Field changed');if(s.localView||s.dynamicDraft)s.stagedOffline=true;s.visualAssetsFrozen=true;let matches=false;if(r.info.type==='contenteditable'){if(!await r.handle.evaluate(e=>e.isConnected&&(e.isContentEditable&&e.matches('[contenteditable][role=textbox],[contenteditable=plaintext-only]')&&['DIV','SPAN','P'].includes(e.tagName)&&!e.parentElement?.isContentEditable&&!e.closest('[aria-readonly=true],[aria-disabled=true],[inert]')&&!e.querySelector('input,textarea,select,button,[contenteditable],iframe,a[href]'))).catch(()=>false))throw new StaleReferenceError('Field changed');s.editorEditedPages ||= new WeakSet();s.editorEditedPages.add(s.page);try{await r.handle.fill(value,{timeout:5000})}catch{throw new StaleReferenceError('Field editing failed')}matches=await r.handle.evaluate((e,v)=>e.isConnected&&e.isContentEditable&&e.innerText.replace(/\r\n/g,'\n')===v.replace(/\r\n/g,'\n'),value).catch(()=>false)}else if(r.info.tag==='select'){const meta=await r.handle.evaluate(e=>({multiple:e.multiple,options:Array.from(e.options).slice(0,1001).map(o=>({index:o.index,label:o.label,value:o.value,disabled:o.disabled||!!o.closest('optgroup[disabled]')}))})).catch(()=>null);if(!meta)throw new StaleReferenceError('Select requires manual review');const chosen=resolveDraftOption(meta.options,value,{multiple:meta.multiple});try{await r.handle.selectOption(chosen,{timeout:5000})}catch{throw new StaleReferenceError('Select option unavailable')}matches=await r.handle.evaluate((e,o)=>e.isConnected&&!e.multiple&&e.selectedOptions.length===1&&e.selectedIndex===o.index&&e.selectedOptions[0].value===o.value&&e.selectedOptions[0].label===o.label,chosen).catch(()=>false)}else{try{await r.handle.fill(value,{timeout:5000})}catch{throw new StaleReferenceError('Field editing failed')}matches=await r.handle.evaluate((e,v)=>e.isConnected&&e.value===v,value).catch(()=>false)};const state=await inspect(s);return {...state,fieldVerification:{matches,requiresReview:!matches},submitted:false}}),
 tabs:(id)=>run(id,async s=>({session:s.id,tabs:await Promise.all(s.tabs.map(async(p,i)=>({tab:i+1,active:p===s.page,url:p.url(),title:await p.title()})))})),
 newTab:(id,ref,element)=>run(id,async s=>{
  const r=findRef(ref,s.snapshot,s.refs,element);if(!r.href||s.status!==200)throw new StaleReferenceError('Invalid link');
  if(s.tabs.length>=maxTabs)return {blocked:true,reason:'tab_limit',limit:maxTabs,session:s.id,snapshot:s.snapshot};
  s.creating=true;try{s.page=await s.context.newPage();s.tabs.push(s.page)}finally{s.creating=false}
  return navigate(s,r.href);
 }),
 switchTab:(id,tab)=>run(id,async s=>{if(!s.tabs[tab-1])throw new StaleReferenceError('Unknown tab');s.page=s.tabs[tab-1];if(visible)await s.page.bringToFront();s.status=s.statuses?.get(s.page)??null;return inspect(s)}),
 closeTab:(id,tab)=>run(id,async s=>{
  if(!s.tabs[tab-1])throw new StaleReferenceError('Unknown tab');
  if(s.tabs.length===1)return {blocked:true,reason:'last_tab',session:s.id};
  const previous=s.page,target=s.tabs[tab-1];s.page=target;
  try{const blocked=await navigationGuard(s,false);if(blocked)return {...blocked,tab}}finally{s.page=previous}
  await target.close();s.tabs.splice(tab-1,1);s.statuses?.delete(target);
  if(previous===target)s.page=s.tabs[Math.min(tab-1,s.tabs.length-1)];
  s.status=s.statuses?.get(s.page)??null;
  return {...await inspect(s),closedTab:tab};
 }),
 click:(id,ref,element)=>run(id,async s=>{
  if(!s.demo)throw Error('Button click restricted to offline demo');
  const r=findRef(ref,s.snapshot,s.refs,element);
  if(s.dynamicDemo&&s.page.url()===fixture&&r.info.tag==='button'&&r.info.type==='button'&&await r.handle.evaluate(e=>e.isConnected&&['expand','nextStage','previousStage'].includes(e.id)&&e.type==='button'&&!e.disabled)){
   await r.handle.click({timeout:5000});return {...await inspect(s),submitted:false};
  }
  if(r.info.tag!=='a'||!r.href)throw Error('Only offline navigation link clicks or fixed dynamic demo button; submit disabled');
  const blocked=await navigationGuard(s,false);
  if(blocked)return blocked;
  await Promise.all([s.page.waitForURL(r.href,{timeout:5000}),r.handle.click({timeout:5000})]);s.status=200;s.statuses.set(s.page,200);return inspect(s);
 }),
 dynamicControlPlan:(id,ref,element)=>run(id,async s=>{
  await assertSafePage(s);
  if(!(s.dynamicDraft||s.dynamicDemo)||s.status!==200)throw new StaleReferenceError('Dynamic draft required');
  const r=findRef(ref,s.snapshot,s.refs,element);
  if(!await r.handle.isVisible())throw new StaleReferenceError('Explicit non-submit button required');
  const info=await dynamicButtonInfo(r.handle);const kind=dynamicControlKind(info,s.page.url());
  if(!kind)throw new StaleReferenceError('Button unavailable');
  return {session:s.id,snapshot:s.snapshot,element,tab:s.tabs.indexOf(s.page)+1,url:s.page.url(),label:info.label,kind,demo:s.demo};
 }),
 dynamicControlClick:(id,ref,element,expected)=>run(id,async s=>{
  await assertSafePage(s);
  if(!(s.dynamicDraft||s.dynamicDemo)||s.status!==200)throw new StaleReferenceError('Dynamic draft required');
  const r=findRef(ref,s.snapshot,s.refs,element);
  const info=await dynamicButtonInfo(r.handle);const kind=dynamicControlKind(info,s.page.url());
  const valid=!!kind&&kind===expected.kind&&info.label===expected.label&&await r.handle.isVisible();
  if(!valid||expected.session!==s.id||expected.snapshot!==s.snapshot||expected.element!==element||expected.url!==s.page.url()||expected.tab!==s.tabs.indexOf(s.page)+1)throw new StaleReferenceError('Control changed');
  const before=s.page.url();if(s.localView||kind==='reviewed_form_expansion'||kind==='offline_listbox_option'){s.stagedOffline=true;s.visualAssetsFrozen=true;}s.localInteraction={blocked:0};
  let blocked=0;
  try{await r.handle.click({timeout:5000});await s.page.waitForTimeout(300);if(s.page.url()!==before)throw new StaleReferenceError('Unexpected navigation');blocked=s.localInteraction.blocked}
  finally{s.localInteraction=null}
  return {...await inspect(s),networkRequestsBlocked:blocked,externalActionConfirmed:false,submitted:false};
 }),
 toggle:(id,ref,element,checked)=>run(id,async s=>{
  await assertSafePage(s);
  if(!(s.demo||s.draftMode)||s.status!==200)throw Error('Static draft mode required');
  const r=findRef(ref,s.snapshot,s.refs,element);
  if(sensitiveField(r.info)||r.info.tag!=='input'||!['checkbox','radio'].includes(r.info.type)||(!checked&&r.info.type==='radio'))throw Error('Not an eligible toggle');
  const current=await r.handle.evaluate(e=>({connected:e.isConnected,type:e.type,disabled:e.disabled,readOnly:e.readOnly,checked:e.checked}));
  if(!current.connected||current.disabled||current.readOnly||current.type!==r.info.type)throw Error('Control changed');
  if(current.checked!==checked){if(s.localView||s.dynamicDraft)s.stagedOffline=true;s.visualAssetsFrozen=true;if(r.choicePresentation){const labelHandle=await r.handle.evaluateHandle(visibleChoiceLabel);try{const label=labelHandle.asElement();if(!label)throw new StaleReferenceError('Choice label changed');await label.click({timeout:5000})}finally{await labelHandle.dispose().catch(()=>{})}}else await r.handle.click({timeout:5000})}
  if(await r.handle.evaluate(e=>e.checked)!==checked)throw Error('Click did not set requested state');
  return {...await inspect(s),checked};
 }),
 attachmentTarget:(id,ref,element)=>run(id,async s=>{
  await assertSafePage(s);
  if(!(s.demo||s.draftMode)||s.status!==200)throw Error('Static draft required');
  const r=findRef(ref,s.snapshot,s.refs,element);
  if(r.info.tag!=='input'||r.info.type!=='file'||r.info.disabled||!await r.handle.evaluate(e=>e.isConnected&&e.type==='file'&&!e.disabled))throw Error('Invalid file input');
  if(r.picker&&JSON.stringify(await r.handle.evaluate(filePickerPresentation))!==JSON.stringify(r.picker))throw new StaleReferenceError('Invalid file input');
  return {session:s.id,snapshot:s.snapshot,element,url:s.page.url(),tab:s.tabs.indexOf(s.page)+1,...(r.picker?{filePickerPresentation:r.picker.kind,offlineSelectionOnly:true}:{}),label:String(r.info.label).trim().slice(0,160),existingFiles:await r.handle.evaluate(e=>e.files.length),multiple:await r.handle.evaluate(e=>e.multiple),accept:await r.handle.evaluate(e=>e.accept)};
 }),
 attachDocument:(id,ref,element,document)=>run(id,async s=>{
  const result=await attachFiles(s,ref,element,[document]),f=result.files[0];
  return {...result,document:document.id,name:f.name,size:f.size,sha256:f.sha256};
 }),
 attachDocuments:(id,ref,element,documents)=>run(id,s=>attachFiles(s,ref,element,documents)),
 probeSubmission:(id,ref,element)=>run(id,async s=>{
  await assertSafePage(s);
  if(!(s.dynamicDraft||s.dynamicDemo)||s.localView||s.handoff||s.humanAuth||s.authenticatedPreviewBlocked||s.status!==200||s.postPermit||s.lastSubmission?.attempted)throw new StaleReferenceError('Dynamic draft required');
  if(!s.demo&&verificationDependencyBlocked(s.resources.snapshot()))throw new StaleReferenceError('Verification dependency blocked');
  const r=findRef(ref,s.snapshot,s.refs,element);
  const valid=await r.handle.evaluate(e=>e.isConnected&&!e.disabled&&e.type==='submit'&&!!e.form&&e.form.checkValidity()&&!e.hasAttribute('formaction')&&!e.hasAttribute('formmethod')&&!e.hasAttribute('formtarget')&&!e.formNoValidate).catch(()=>false);
  if(!valid||!await r.handle.isVisible())throw new StaleReferenceError('Submission form invalid');
  const before=s.page.url(),probe=createAjaxProbe(s.origin),target=await r.handle.evaluateHandle(e=>e);
  s.ajaxCandidate=null;s.stagedOffline=true;s.visualAssetsFrozen=true;s.ajaxProbe=probe;
  try{
   try{await r.handle.click({timeout:5000});await s.page.waitForTimeout(1200)}catch{}finally{s.ajaxProbe=null}
   const result=probe.result(),state=s.page.url()===before?await inspect(s):null;
   let matched=null;
   if(result.singleCandidate&&executableAjaxCandidate(result.candidates[0])&&state&&!state.blocked){
    for(const [element,x] of s.refs){if(x.info.type==='submit'&&await x.handle.evaluate((e,t)=>e===t&&e.isConnected,target).catch(()=>false)){matched=element;break}}
   }
   if(matched){
    const candidate=result.candidates[0];
    s.ajaxCandidate={session:s.id,snapshot:s.snapshot,element:matched,url:before,tab:s.tabs.indexOf(s.page)+1,action:candidate.endpoint,demo:s.demo,digest:candidate.digest,dedupeDigest:createHash('sha256').update(JSON.stringify(['ajax-application',before])).digest('hex'),candidate,expires:Date.now()+180000};
   }
   return {...result,session:s.id,demo:s.demo,pageChanged:s.page.url()!==before,...(state?{snapshot:state.snapshot}:{}),...(matched?{element:matched,executionAvailable:true,expires:s.ajaxCandidate.expires}:{executionAvailable:false}),localDraftMayHaveChanged:true};
  }finally{await target.dispose().catch(()=>{})}
 }),
 ajaxSubmissionPlan:(id,ref,element)=>run(id,s=>ajaxSubmissionPlan(s,ref,element)),
 submitAjax:(id,ref,element,expected)=>run(id,async s=>{
  const plan=await ajaxSubmissionPlan(s,ref,element);if(JSON.stringify(plan)!==JSON.stringify(expected))throw new StaleReferenceError('Form changed');
  const r=findRef(ref,s.snapshot,s.refs,element),entry=ledger.reserve(plan);
  const permit=createAjaxExecutionPermit(plan.candidate,s.origin);
  let finish,timer;const completion=new Promise(resolve=>{finish=resolve});
  const ex={permit,attempted:false,httpStatus:null,mime:null,finish};s.ajaxExecution=ex;s.ajaxCandidate=null;
  try{
   try{await r.handle.click({timeout:5000})}catch{}
   await Promise.race([completion,new Promise(resolve=>{timer=setTimeout(resolve,18000)})]);
  }finally{
   clearTimeout(timer);const mismatch=permit.rejected();permit.cancel();s.ajaxExecution=null;
   s.lastSubmission=ledger.record(entry.id,{attempted:ex.attempted,httpStatus:ex.httpStatus,blockedReason:!ex.attempted&&mismatch?'submission_payload_mismatch':undefined});
   s.ajaxEvidence={id:entry.id,mime:ex.mime,responseObserved:Number.isInteger(ex.httpStatus),transport:'ajax'};
  }
  return {...s.lastSubmission,transport:'ajax',requiresReceiptReview:true};
 }),
 submissionPlan:(id,ref,element)=>run(id,s=>submissionPlan(s,ref,element)),
 submitForm:(id,ref,element,expected)=>run(id,async s=>{
  const plan=await submissionPlan(s,ref,element);if(JSON.stringify(plan)!==JSON.stringify(expected))throw new StaleReferenceError('Form changed');
  const r=findRef(ref,s.snapshot,s.refs,element);
  const entry=ledger.reserve(plan);
  s.postPlan=plan;s.postPermit=createPostPermit(plan.action);s.postStatus=null;s.receiptPermit=null;s.responseURL=null;s.responseStatus=null;s.postSent=false;s.postBlocked=null;
  try{await r.handle.click({timeout:15000});await s.page.waitForLoadState('domcontentloaded',{timeout:15000})}catch{}finally{
   const attempted=s.postSent;s.postPermit=null;s.receiptPermit=null;s.postPlan=null;
   s.lastSubmission=ledger.record(entry.id,{attempted,httpStatus:s.postStatus,responseURL:s.responseURL,responseStatus:s.responseStatus,blockedReason:s.postBlocked});
   s.status=s.lastSubmission.responseStatus??s.postStatus;s.statuses?.set(s.page,s.status);
  }
  return s.lastSubmission;
 }),
 submissionEvidence:(id)=>run(id,async s=>{
  if(!s.lastSubmission)throw new StaleReferenceError('No submission attempt');
  const entry=s.lastSubmission;
  if(s.ajaxEvidence?.id===entry.id)return {...entry,...s.ajaxEvidence,evidenceAvailable:entry.attempted&&s.ajaxEvidence.responseObserved,confirmed:false,submitted:false,requiresReceiptReview:true};
  if(!entry.attempted||entry.httpStatus===null)return {...entry,evidenceAvailable:false};
  await assertSafePage(s);
  const url=readViewURL(s.page.url());if(url.href!==(entry.responseURL??entry.endpoint))return {...entry,evidenceAvailable:false,reason:'page_changed'};
  if(entry.httpStatus>=300&&entry.httpStatus<400&&!entry.responseStatus)return {...entry,evidenceAvailable:false,reason:'submission_redirect_requires_manual_review'};
  const title=(await s.page.title()).slice(0,300);
  const body=(await s.page.locator('body').innerText({timeout:5000})).slice(0,12000);
  const evidenceSHA256=createHash('sha256').update(JSON.stringify([url.href,title,body])).digest('hex');
  if((entry.responseStatus??entry.httpStatus)<200||(entry.responseStatus??entry.httpStatus)>=300)return {...entry,evidenceAvailable:true,title,text:body,evidenceSHA256,evidenceStored:false,reason:'non_success_response',confirmed:false,submitted:false};
  const capture=storeResponseEvidence({entry,url:url.href,title,body,directory:join(root,'local-config','receipts')});
  return {...entry,...capture,httpStatus:entry.httpStatus,evidenceAvailable:true,title,text:body,confirmed:false,submitted:false};
 }),
 receiptDownload:(id,ref,element)=>run(id,async s=>{
  await assertSafePage(s);
  const entry=s.lastSubmission;
  if(!entry?.attempted||(entry.responseStatus??entry.httpStatus)<200||(entry.responseStatus??entry.httpStatus)>=300||s.page.url()!==(entry.responseURL??entry.endpoint))throw new StaleReferenceError('Current response required');
  const r=findRef(ref,s.snapshot,s.refs,element);
  if(r.info.tag!=='a'||!await r.handle.isVisible())throw new StaleReferenceError('Visible receipt link required');
  const href=await r.handle.evaluate(e=>e.href);
  const u=readURL(href);
  if(u.origin!==s.origin||s.demo&&u.href!==fixtureDownload)throw new StaleReferenceError('Receipt origin not approved');
  if(s.demo)return storeReceipt({entry,url:u.href,bytes:sampleDocument,mime:'text/plain',demo:true});
  const response=await s.context.request.get(u.href,{maxRedirects:0,maxRetries:0,timeout:10000});
  try{
   if(response.status()!==200)throw new StaleReferenceError('Receipt unavailable');
   const headers=response.headers(),length=Number(headers['content-length']);
   if(!Number.isSafeInteger(length)||length<1||length>10*1024*1024||headers['content-encoding'])throw new StaleReferenceError('Receipt requires bounded uncompressed response');
   const bytes=await response.body();
   if(bytes.length!==length)throw new StaleReferenceError('Receipt length mismatch');
   return storeReceipt({entry,url:u.href,bytes,mime:headers['content-type'],directory:join(root,'local-config','receipts')});
  }finally{await response.dispose()}
 }),
 attachDemo:(id)=>run(id,async s=>{
  if(!s.demo||s.page.url()!==fixture)throw Error('Offline demo form required');
  const input=s.page.locator('input[type=file][name=demoDocument]');
  await input.setInputFiles({name:'ecoagent-demo.txt',mimeType:'text/plain',buffer:sampleDocument});
  const file=await input.evaluate(e=>({name:e.files[0]?.name,size:e.files[0]?.size,count:e.files.length}));
  if(file.count!==1||file.size!==sampleDocument.length)throw Error('Attachment verification failed');
  return {demo:true,attached:true,submitted:false,name:file.name,size:file.size,sha256:sampleHash};
 }),
 downloadDemo:(id)=>run(id,async s=>{
  if(!s.demo||s.page.url()!==fixture)throw Error('Offline demo form required');
  // The anchor is a fixed trusted test element, not supplied by the remote caller.
  await s.page.evaluate(url=>{const a=document.createElement('a');a.id='ecoagent-demo-download';a.href=url;a.textContent='Download demo document';document.body.appendChild(a)},fixtureDownload);
  const [d]=await Promise.all([s.page.waitForEvent('download',{timeout:10000}),s.page.locator('#ecoagent-demo-download').first().click({timeout:5000})]);
  try{
   const stream=await d.createReadStream();let size=0;const h=createHash('sha256');
   for await(const chunk of stream){size+=chunk.length;if(size>4096)throw Error('Demo download too large');h.update(chunk)}
   const sha256=h.digest('hex');if(sha256!==sampleHash)throw Error('Download hash mismatch');
   return {demo:true,downloaded:true,name:d.suggestedFilename(),size,sha256};
  }finally{await d.delete().catch(()=>{});await s.page.locator('#ecoagent-demo-download').first().evaluate(e=>e.remove()).catch(()=>{})}
 }),
 preview:async(id)=>{const s=lookup(id);
  if(s.status!==200||s.handoff||s.humanAuth||s.authenticatedPreviewBlocked)throw new StaleReferenceError('Page unavailable');
  await assertSafePage(s);
  const bytes=await s.page.screenshot({type:'jpeg',quality:50,timeout:5000,mask:[s.page.locator('input,textarea,select,[contenteditable],iframe,[role=textbox]')],maskColor:'#777777'});
  if(bytes.length>512000)throw Error('Preview too large');
  return {data:bytes.toString('base64'),mimeType:'image/jpeg',sha256:createHash('sha256').update(bytes).digest('hex')};
 },
 review:(id)=>run(id,async s=>{
  await assertSafePage(s);
  if(!(s.demo||s.draftMode))throw Error('Draft mode required');
  const fields=await s.page.locator('input,textarea,select').evaluateAll(reviewNativeFields,s.dynamicDemo);
  const editors=await s.page.locator('[contenteditable][role=textbox],[contenteditable=plaintext-only]').evaluateAll(nodes=>nodes.filter(e=>e.isContentEditable&&e.getClientRects().length&&!e.parentElement?.isContentEditable).map(e=>{const required=e.getAttribute('aria-required')==='true';const filled=!!e.innerText.trim();return {required,requiredHint:required,filled,valid:!required||filled}}));fields.push(...editors);
  return {session:s.id,demo:s.demo,fields,...(s.editorEditedPages?.has(s.page)?{customEditorSubmissionRequiresReview:true}:{}),...draftReadiness(fields,!s.demo&&verificationDependencyBlocked(s.resources.snapshot())),submitted:false};
 }),
 capture:(id)=>run(id,async s=>{
  if(!s.demo)throw Error('Capture limited to offline fixture');
  const bytes=await s.page.screenshot({type:'jpeg',quality:55,timeout:5000});
  if(bytes.length>512000)throw Error('Capture too large');
  return {data:bytes.toString('base64'),mimeType:'image/jpeg',sha256:createHash('sha256').update(bytes).digest('hex')};
 }),
 verify:(id,ref,element,value)=>run(id,async s=>{
  await assertSafePage(s);
  if(!(s.demo||s.draftMode))throw Error('Draft mode required');
  const r=findRef(ref,s.snapshot,s.refs,element);validateDraft(r.info,value);
  const matches=r.info.type==='contenteditable'?await r.handle.evaluate((e,v)=>e.isConnected&&e.isContentEditable&&e.innerText.replace(/\r\n/g,'\n')===v.replace(/\r\n/g,'\n'),value).catch(()=>false):r.info.tag==='select'?normalizedOptionLabel(await r.handle.evaluate(e=>e.isConnected&&!e.multiple&&e.selectedOptions.length===1?e.selectedOptions[0].label:null).catch(()=>null))===normalizedOptionLabel(value)&&!!normalizedOptionLabel(value):await r.handle.evaluate((e,v)=>e.isConnected&&e.value===v,value).catch(()=>false);
  return {matches,submitted:false};
 }),
 async close(id){lookup(id);return close()}
 };
}
