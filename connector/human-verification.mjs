// Detect a visible human-verification screen; never read puzzle contents or solve it.
export async function humanVerificationVisible(page){
 const selectors=['iframe[title*="captcha" i]','iframe[title*="human verification" i]','iframe[src*="recaptcha/api2/anchor"]','iframe[src*="recaptcha/api2/bframe"]','iframe[src*="hcaptcha.com"][title]','iframe[src*="challenges.cloudflare.com"][title]','[role="dialog"][aria-label*="captcha" i]'];
 const frames=page.frames().slice(0,12);
 for(const frame of frames){
  for(const selector of selectors){
   const nodes=frame.locator(selector);
   const n=Math.min(await nodes.count().catch(()=>0),8);
   for(let i=0;i<n;i++)if(await nodes.nth(i).isVisible().catch(()=>false))return true;
  }
 }
 return false;
}

// A blocked verification dependency is not proof of a visible challenge or
// failed human check; the offline draft cannot establish submission readiness.
const verificationOrigins=new Set(['https://challenges.cloudflare.com','https://hcaptcha.com','https://js.hcaptcha.com','https://newassets.hcaptcha.com','https://www.recaptcha.net','https://recaptcha.net']);
export function verificationDependencyBlocked(diagnostics){
 return !!diagnostics?.dependencies?.some(d=>verificationOrigins.has(d.origin)&&['script','document','fetch','xhr'].includes(d.type)&&['policy_block','draft_url_block','redirect_block','upstream_error'].includes(d.reason)&&Number.isInteger(d.count)&&d.count>0);
}
export function draftReadiness(fields,verificationBlocked=false){
 const fieldsReady=Array.isArray(fields)&&fields.length>0&&fields.every(f=>f.valid&&(!f.requiredHint||f.filled));
 return {fieldsReady,ready:fieldsReady&&!verificationBlocked,...(verificationBlocked?{requiresReview:true,manualRequired:true,reason:'verification_dependency_blocked'}:{})};
}
