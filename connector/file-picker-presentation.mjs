// Executed within the page, with no file values, network or click operations.
export function filePickerPresentation(e){
 if(!e.isConnected||e.tagName!=='INPUT'||e.type!=='file'||e.disabled)return null;
 const visible=x=>{if(!x||!x.isConnected||x.closest('[hidden],[inert],[aria-hidden="true"]'))return false;const r=x.getBoundingClientRect(),s=getComputedStyle(x);return r.width>0&&r.height>0&&s.display!=='none'&&s.visibility!=='hidden'&&s.visibility!=='collapse'};
 const label=x=>String(x.getAttribute('aria-label')||x.innerText||x.textContent||'').replace(/\s+/g,' ').trim().slice(0,160);
 const matches=[];
 for(const x of Array.from(e.labels||[])){if(x.control===e&&visible(x)&&label(x))matches.push(x)}
 const parent=e.closest('button,[role="button"]');
 if(parent&&visible(parent)&&!parent.disabled&&parent.getAttribute('aria-disabled')!=='true'&&parent.querySelectorAll('input[type=file]').length===1&&label(parent))matches.push(parent);
 // Custom upload widgets may use aria-controls rather than a native label.
 // Accept only a unique, visible explicit controller in the same form/tree.
 // No guessing from nearby text or clicking the widget.
 if(matches.length===0&&e.id&&e.getRootNode&&e.form){
  const root=e.getRootNode();
  if(root.querySelectorAll&&Array.from(root.querySelectorAll('[id]')).filter(n=>n.id===e.id).length===1){
   for(const x of root.querySelectorAll('button[aria-controls],[role="button"][aria-controls],a[aria-controls]')){
    if(x.getAttribute('aria-controls')?.trim()!==e.id||x.closest('form')!==e.form||!visible(x)||x.disabled||x.getAttribute('aria-disabled')==='true'||!label(x))continue;
    matches.push(x);
   }
  }
 }
 const unique=[...new Set(matches)];
 if(unique.length!==1)return null;
 return {label:label(unique[0]),kind:unique[0].tagName==='LABEL'?'label':'button'};
}
