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
