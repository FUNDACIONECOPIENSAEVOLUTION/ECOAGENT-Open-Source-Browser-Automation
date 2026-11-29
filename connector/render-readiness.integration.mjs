import {formSnapshotNodes} from './form-snapshot-order.mjs';
import {allowRenderAsset} from './dynamic-asset-policy.mjs';
import {humanVerificationVisible} from './human-verification.mjs';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {observeRender} from './render-readiness.mjs';
const browser=await chromium.launch({headless:true,chromiumSandbox:true});
try{
 const page=await browser.newPage();let requests=0;
 await page.route('**/*',r=>{requests++;return r.abort()});
 await page.setContent('<main id="app">{{ position.name }}</main><script>setTimeout(()=>{document.querySelector("#app").innerHTML="<label>Name <input required></label><button>Next</button>"},300)</script>');
 let r=await observeRender(page,200,()=>0,{waitMs:2000});
 assert.equal(r.state,'controls_visible');assert.equal(r.controls,2);assert.equal(r.template,false);assert.equal(r.formReady,false);
 await page.setContent('<main>{{ position.name }}</main><iframe src="about:blank"></iframe>');
 r=await observeRender(page,200,()=>3,{waitMs:300});
 assert.equal(r.state,'unresolved_template');assert.equal(r.controls,0);assert.equal(r.blocked,3);assert.equal(r.frames,1);assert.equal(requests,0);
 // Only detect a synthetic visible marker, never inspect or solve a challenge.
 await page.setContent('<label>Project <input id="project"></label><iframe title="CAPTCHA" hidden src="about:blank"></iframe>');
 await page.locator('#project').fill('Preserve this draft');
 assert.equal(await humanVerificationVisible(page),false);
 await page.locator('iframe').evaluate(e=>e.hidden=false);
 assert.equal(await humanVerificationVisible(page),true);
 await page.locator('iframe').evaluate(e=>e.remove());
 assert.equal(await humanVerificationVisible(page),false);
 assert.equal(await page.locator('#project').inputValue(),'Preserve this draft');
 console.log('SYNTHETIC HUMAN VERIFICATION DETECTION AND DRAFT PRESERVATION OK');
 // Synthetic cross-origin dependency fixture: all bytes are supplied offline.
 for(const draftMode of [false,true]){
 const dependencyPage=await browser.newPage();
 const site='https://example.org',cdn='https://cdn.example.com';let accepted=0,denied=0;
 await dependencyPage.route('**/*',async route=>{
  const request=route.request();
  if(request.url()===site+'/fixture')return route.fulfill({contentType:'text/html',body:'<main id="app"></main><script src="https://cdn.example.com/form.js?v=1"></script><script src="https://unapproved.example.com/other.js"></script>'});
  if(allowRenderAsset({raw:request.url(),origin:site,method:request.method(),type:request.resourceType(),approved:[site,cdn],draftMode,dynamicDraft:draftMode})){
   accepted++;return route.fulfill({contentType:'application/javascript',body:'document.querySelector("#app").innerHTML="<label>Project <input required></label><button>Next</button>"'});
  }
  denied++;return route.abort();
 });
 await dependencyPage.goto(site+'/fixture');
 const result=await observeRender(dependencyPage,200,()=>denied);
 assert.equal(result.state,'controls_visible');assert.equal(result.controls,2);assert.equal(accepted,1);assert.ok(denied>=1);
 await dependencyPage.close();
 }
 console.log('OFFLINE APPROVED STATIC DEPENDENCY RENDER IN BOTH MODES OK');

 // Regression for real application pages with large chapter/navigation menus.
 const longMenu=await browser.newPage();
 await longMenu.setContent('<nav>'+Array.from({length:180},(_,i)=>'<a href="/chapter/'+i+'">Chapter '+i+'</a>').join(' ')+'</nav><form><label>Chapter <select required><option>Choose</option></select></label><label>Project <input required></label><button type="submit">Submit application</button><input type="hidden" value="synthetic"></form>');
 const ordered=await formSnapshotNodes(longMenu);
 try{
  const first=await Promise.all(ordered.slice(0,3).map(h=>h.evaluate(e=>e.tagName)));
  assert.deepEqual(first,['SELECT','INPUT','BUTTON']);
  assert.equal(ordered.length,183);
 }finally{await Promise.all(ordered.map(h=>h.dispose()));await longMenu.close()}
 console.log('LONG MENU FORM CONTROL PRIORITY OK');
 console.log('DELAYED DYNAMIC FORM AND BLOCKED TEMPLATE READINESS OK');
}finally{await browser.close()}
