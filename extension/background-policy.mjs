// Autonomous mode accepts reviewed public opening and bounded scrolling; no page contents.
export const allowedOrigins=Object.freeze(['https://example.org','https://www.undp.org','https://www.grants.gov','https://www.globalgiving.org','https://www.ungm.org','https://www.minciencias.gov.co','https://minciencias.gov.co']);
// Profile-only scope is selected explicitly in the local popup. No open or scroll permission.
export const profileOrigin='https://www.linkedin.com';
export function profilePage(raw){try{const u=new URL(raw);return u.origin===profileOrigin&&!u.username&&!u.password&&!u.search&&!u.hash&&/^\/in\/[a-zA-Z0-9_%.-]+\/?$/.test(u.pathname)}catch{return false}}
export function scrollJob(job,scope){
 if(!scope||!allowedOrigins.includes(scope.origin)||!Number.isInteger(scope.tabId)||job?.origin!==scope.origin||!Array.isArray(job.steps)||job.steps.length!==1||! /^[a-f0-9-]{36}$/.test(job.id||''))return null;
 const step=job.steps[0];return step?.op==='scroll'&&['up','down'].includes(step.direction)?{id:job.id,direction:step.direction}:null;
}

// Never operate a hidden tab or an unfocused/minimized window in visible mode.
export function visibleWorkTab(scope,tab,window){try{return !!scope&&tab?.id===scope.tabId&&tab.active===true&&new URL(tab.url).origin===scope.origin&&window?.id===tab.windowId&&window.focused===true&&window.state!=='minimized'}catch{return false}}

// New tab only: never replace a user's existing form or repeat a POST.
export function openJob(job,scope){try{if(!scope||!allowedOrigins.includes(scope.origin)||!Number.isInteger(scope.tabId)||!allowedOrigins.includes(job?.origin)||(job.origin!==scope.origin&&!(scope.backgroundOpen===true&&scope.multiOrigin===true&&Number.isFinite(scope.expires)&&Date.now()<scope.expires))||!Array.isArray(job.steps)||job.steps.length!==1||! /^[a-f0-9-]{36}$/.test(job.id||''))return null;const step=job.steps[0];if(step.op!=='open'||typeof step.url!=='string'||step.url.length>2048)return null;const u=new URL(step.url);if(u.protocol!=='https:'||u.origin!==job.origin||u.username||u.password||u.search||u.hash)return null;return {id:job.id,op:'open',url:u.href}}catch{return null}}

// Read structural link/control metadata only from the exact locally selected tab.
export function inspectJob(job,scope){if(!scope?.inspectPublic||!(allowedOrigins.includes(scope.origin)||(scope.profileOnly===true&&scope.origin===profileOrigin&&profilePage(scope.profileHref)&&Number.isFinite(scope.expires)&&Date.now()<scope.expires))||job?.origin!==scope.origin||!Number.isInteger(scope.tabId)||!Array.isArray(job.steps)||job.steps.length!==1||job.steps[0]?.op!=='inspect'||! /^[a-f0-9-]{36}$/.test(job.id||''))return null;return {id:job.id,op:'inspect'}}
