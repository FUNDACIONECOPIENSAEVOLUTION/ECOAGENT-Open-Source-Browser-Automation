// Report page construction separately from HTTP success. No page data, input values or URLs.
export function classifyRender({httpStatus,controls=0,template=false,documentReady='loading',blocked=0,frames=0}){
 const state=httpStatus!==200?'http_unavailable':template?'unresolved_template':controls>0?'controls_visible':blocked>0?'dependencies_blocked':documentReady==='loading'?'loading':'no_visible_controls';
 return {state,controls,template,documentReady,blocked,frames,formReady:false};
}
export async function observeRender(page,httpStatus,blocked=()=>0,{waitMs=2500}={}){
 const sample=async()=>page.evaluate(()=>{
  const visible=e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return r.width>0&&r.height>0&&s.visibility!=='hidden'&&s.display!=='none'&&!e.closest('[hidden]')};
  const controls=Array.from(document.querySelectorAll('input:not([type=hidden]):not([type=password]),textarea,select,button,[role=button]')).filter(visible).length;
  const walker=document.createTreeWalker(document.body||document.documentElement,NodeFilter.SHOW_TEXT,{acceptNode:n=>n.parentElement?.closest('script,style,template,noscript')?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT});
  let template=false,n,i=0;while((n=walker.nextNode())&&i++<800){if(/\{\{\s*[\w$][\w$.\[\] ()|:-]{0,100}\s*\}\}/.test(n.textContent||'')){template=true;break}}
  return {controls,template,documentReady:document.readyState,frames:document.querySelectorAll('iframe,frame').length};
 });
 const end=Date.now()+Math.max(0,Math.min(waitMs,5000));
 let value=await sample();
 while(httpStatus===200&&(value.template||!value.controls)&&Date.now()<end){await new Promise(r=>setTimeout(r,Math.min(200,Math.max(0,end-Date.now()))));value=await sample()}
 return classifyRender({httpStatus,...value,blocked:blocked()});
}
