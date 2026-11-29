// Executed within the page, with no file values, network or click operations.
export function filePickerPresentation(e){
 if(!e.isConnected||e.tagName!=='INPUT'||e.type!=='file'||e.disabled)return null;
 const visible=x=>{if(!x||!x.isConnected||x.closest('[hidden],[inert],[aria-hidden="true"]'))return false;const r=x.getBoundingClientRect(),s=getComputedStyle(x);return r.width>0&&r.height>0&&s.display!=='none'&&s.visibility!=='hidden'&&s.visibility!=='collapse'};
 const label=x=>String(x.getAttribute('aria-label')||x.innerText||x.textContent||'').replace(/\s+/g,' ').trim().slice(0,160);
 const matches=[];
 for(const x of Array.from(e.labels||[])){if(x.control===e&&visible(x)&&label(x))matches.push(x)}
 const parent=e.closest('button,[role="button"]');
 if(parent&&visible(parent)&&!parent.disabled&&parent.getAttribute('aria-disabled')!=='true'&&parent.querySelectorAll('input[type=file]').length===1&&label(parent))matches.push(parent);
 const unique=[...new Set(matches)];
 if(unique.length!==1)return null;
 return {label:label(unique[0]),kind:unique[0].tagName==='LABEL'?'label':'button'};
}
