// Runs inside the browser. Return only validation flags, never applicant values.
// Radios sharing a nonempty name, form owner and DOM tree are one question.
export function reviewNativeFields(nodes,dynamic=false){
 const eligible=e=>!e.matches(':disabled')&&!['hidden','submit','reset','button','image'].includes(e.type);
 const active=nodes.filter(eligible);
 const presented=e=>e.getClientRects().length>0||Array.from(e.labels||[]).some(l=>l.control===e&&l.getClientRects().length>0&&getComputedStyle(l).visibility==='visible');
 const filled=e=>{
  if(e.type==='radio')return e.checked||!!e.name&&active.some(other=>other.type==='radio'&&other.name===e.name&&other.form===e.form&&other.getRootNode()===e.getRootNode()&&other.checked);
  if(e.type==='checkbox')return e.checked;
  if(e.type==='file')return e.files.length>0;
  return !!e.value.trim();
 };
 return active.filter(e=>dynamic||presented(e)).map(e=>{
  const label=Array.from(e.labels||[]).map(l=>{const c=l.cloneNode(true);c.querySelectorAll('input,textarea,select,button').forEach(n=>n.remove());return c.textContent||''}).join(' ');
  const requiredHint=e.required||e.getAttribute('aria-required')==='true'||/^\s*\*/.test(e.getAttribute('aria-label')||label);
  return {required:e.required,requiredHint,filled:filled(e),valid:e.validity.valid};
 });
}
