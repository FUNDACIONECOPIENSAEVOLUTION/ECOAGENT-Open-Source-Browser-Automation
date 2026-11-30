// Report page construction separately from HTTP success. No page data, input values or URLs.
export function classifyRender({httpStatus,controls=0,template=false,documentReady='loading',blocked=0,frames=0,editableFields=0,fileInputs=0,nativeSubmit=0,unassociatedButtons=0,nonSubmitButtons=0,visibleFrames=0,formGroups=[],formGroupsTruncated=false,hiddenFileInputs=0,stylesheets={declared:0,loaded:0},blockedStyleRequests=0}){
 const state=httpStatus!==200?'http_unavailable':template?'unresolved_template':controls>0?'controls_visible':blocked>0?'dependencies_blocked':documentReady==='loading'?'loading':'no_visible_controls';
 const interactionStage=httpStatus!==200?'unavailable':template?'template_unresolved':editableFields+fileInputs>0?'fields_detected':unassociatedButtons+nonSubmitButtons>0?'button_only':visibleFrames>0?'frame_only':controls>0?'controls_without_fields':'no_fields';
 const visualStatus=blockedStyleRequests>0?'stylesheet_requests_blocked':stylesheets.loaded<stylesheets.declared?'stylesheet_objects_missing':'visual_review_required';
 return {state,controls,template,documentReady,blocked,frames,formReady:false,visualStatus,blockedStyleRequests,interactionStage,editableFields,fileInputs,nativeSubmit,unassociatedButtons,nonSubmitButtons,visibleFrames,formGroups,formGroupsTruncated,hiddenFileInputs,stylesheets};
}
export async function observeRender(page,httpStatus,blocked=()=>0,{waitMs=2500,waitForFields=false,blockedStyles=()=>0}={}){
 const sample=async()=>page.evaluate(()=>{
  const visible=e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return r.width>0&&r.height>0&&s.visibility!=='hidden'&&s.display!=='none'&&!e.closest('[hidden]')};
  const nodes=Array.from(document.querySelectorAll('input:not([type=hidden]):not([type=password]),textarea,select,button,[role=button],[contenteditable][role=textbox],[contenteditable=plaintext-only]')).filter(visible);
  const controls=nodes.length;
  // Aggregate signals only. No values, field names, frame URLs, or permissions.
  const usable=e=>!e.disabled&&!e.readOnly&&e.getAttribute('aria-disabled')!=='true'&&e.getAttribute('aria-readonly')!=='true';
  const editableFields=nodes.filter(e=>usable(e)&&(e.isContentEditable||e.tagName==='TEXTAREA'||e.tagName==='SELECT'||e.tagName==='INPUT'&&!['submit','reset','button','image','file','password','hidden'].includes(e.type))).length;
  const fileInputs=nodes.filter(e=>usable(e)&&e.tagName==='INPUT'&&e.type==='file').length;
  const nativeSubmit=nodes.filter(e=>usable(e)&&['BUTTON','INPUT'].includes(e.tagName)&&['submit','image'].includes(e.type)&&!!e.form).length;
  const unassociatedButtons=nodes.filter(e=>usable(e)&&['BUTTON','INPUT'].includes(e.tagName)&&['submit','image'].includes(e.type)&&!e.form).length;
  const nonSubmitButtons=nodes.filter(e=>usable(e)&&(e.type==='button'||(!['BUTTON','INPUT'].includes(e.tagName)&&e.getAttribute('role')==='button'))).length;
  const visibleFrames=Array.from(document.querySelectorAll('iframe,frame')).filter(visible).length;
  // Aggregate bounded native form groups; no names, values, targets or URLs.
  const forms=Array.from(document.forms);
  const formGroups=forms.slice(0,20).map((form,i)=>{
   const members=nodes.filter(e=>e.form===form&&usable(e));
   return {index:i+1,editableFields:members.filter(e=>e.tagName==='TEXTAREA'||e.tagName==='SELECT'||e.tagName==='INPUT'&&!['submit','reset','button','image','file','password','hidden'].includes(e.type)).length,
    fileInputs:members.filter(e=>e.tagName==='INPUT'&&e.type==='file').length,
    submitControls:members.filter(e=>['submit','image'].includes(e.type)).length};
  });
  const formGroupsTruncated=forms.length>20;
  const hiddenFileInputs=Array.from(document.querySelectorAll('input[type=file]')).filter(e=>usable(e)&&!visible(e)).length;
  const sheets=Array.from(document.querySelectorAll('link[rel~="stylesheet"]')).filter(e=>!e.disabled);
  const stylesheets={declared:sheets.length,loaded:sheets.filter(e=>!!e.sheet).length};
  const walker=document.createTreeWalker(document.body||document.documentElement,NodeFilter.SHOW_TEXT,{acceptNode:n=>n.parentElement?.closest('script,style,template,noscript')?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT});
  let template=false,n,i=0;while((n=walker.nextNode())&&i++<800){if(/\{\{\s*[\w$][\w$.\[\] ()|:-]{0,100}\s*\}\}/.test(n.textContent||'')){template=true;break}}
  return {controls,template,documentReady:document.readyState,frames:document.querySelectorAll('iframe,frame').length,editableFields,fileInputs,nativeSubmit,unassociatedButtons,nonSubmitButtons,visibleFrames,formGroups,formGroupsTruncated,hiddenFileInputs,stylesheets};
 });
 const end=Date.now()+Math.max(0,Math.min(waitMs,5000));
 let value=await sample();
 while(httpStatus===200&&(value.template||!value.controls||(waitForFields&&value.editableFields+value.fileInputs===0))&&Date.now()<end){await new Promise(r=>setTimeout(r,Math.min(200,Math.max(0,end-Date.now()))));value=await sample()}
 return classifyRender({httpStatus,...value,blocked:blocked(),blockedStyleRequests:blockedStyles()});
}

// Diagnostic failure must not be mistaken for a rendered or validated form.
// The caller still performs its normal security checks before exposing fields.
export async function observeRenderSafely(page,httpStatus,blocked,options){
 try{return await observeRender(page,httpStatus,blocked,options)}
 catch{return {state:'diagnostic_unavailable',interactionStage:'unavailable',formReady:false,requiresReview:true}}
}
