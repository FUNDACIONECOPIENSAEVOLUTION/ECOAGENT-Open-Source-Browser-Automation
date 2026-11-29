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
 // A button rendered first must not end the dynamic field wait prematurely.
 await page.setContent('<button>Open application</button><main id="fields"></main><script>setTimeout(()=>{document.querySelector("#fields").innerHTML="<label>Project <input required></label><input type=file>"},450)</script>');
 r=await observeRender(page,200,()=>0,{waitMs:2000,waitForFields:true});
 assert.equal(r.interactionStage,'fields_detected');assert.equal(r.editableFields,1);assert.equal(r.fileInputs,1);assert.equal(r.unassociatedButtons,1);assert.equal(r.formReady,false);
 await page.setContent('<button>Open application</button><input disabled><input type=hidden><iframe src="about:blank"></iframe>');
 r=await observeRender(page,200,()=>2,{waitMs:200,waitForFields:true});
 assert.equal(r.interactionStage,'button_only');assert.equal(r.editableFields,0);assert.equal(r.visibleFrames,1);assert.equal(r.nativeSubmit,0);assert.equal(r.formReady,false);
 await page.setContent('<form><input required><button>Send</button></form>');
 r=await observeRender(page,200,()=>0,{waitForFields:true});
 assert.equal(r.interactionStage,'fields_detected');assert.equal(r.nativeSubmit,1);assert.equal(r.formReady,false);
 console.log('FORM STAGES AND DELAYED FIELD DISCOVERY OK');
 // Distinguish search and application forms; count hidden file controls without making them actionable.
 await page.setContent('<form><input type="search"><button>Search</button></form><form><input required><textarea></textarea><input type="file" hidden><input type="file"><button>Send</button></form>');
 r=await observeRender(page,200,()=>0,{waitMs:0});
 assert.deepEqual(r.formGroups,[{index:1,editableFields:1,fileInputs:0,submitControls:1},{index:2,editableFields:2,fileInputs:1,submitControls:1}]);
 assert.equal(r.hiddenFileInputs,1);assert.equal(r.formGroupsTruncated,false);
 assert.deepEqual(r.stylesheets,{declared:0,loaded:0});
 console.log('MULTIPLE FORM AND HIDDEN FILE DIAGNOSTICS OK');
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

 // Static draft layout must render with approved CSS while JavaScript stays disabled.
 const visualContext=await browser.newContext({javaScriptEnabled:false,serviceWorkers:'block'});
 try{
  const visualPage=await visualContext.newPage();let styled=0,unexpected=0;
  const site='https://example.org',cdn='https://cdn.example.com';
  await visualPage.route('**/*',async route=>{
   const r=route.request();
   if(r.url()===site+'/visual')return route.fulfill({contentType:'text/html',body:'<link rel="stylesheet" href="https://cdn.example.com/layout.css"><form><input id="project"><button>Send</button></form><script src="https://cdn.example.com/app.js"></script>'});
   if(allowRenderAsset({raw:r.url(),origin:site,method:r.method(),type:r.resourceType(),approved:[site,cdn],draftMode:true})){
    styled++;return route.fulfill({contentType:'text/css',body:'form { width: 420px; background-color: rgb(20, 30, 40); }'});
   }
   unexpected++;return route.abort();
  });
  await visualPage.goto(site+'/visual',{waitUntil:'load'});
  assert.equal(await visualPage.locator('form').evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(20, 30, 40)');
  assert.equal(await visualPage.locator('form').evaluate(e=>e.getBoundingClientRect().width),420);
  assert.equal(styled,1);
  await visualPage.locator('#project').fill('Synthetic draft');
  assert.equal(await visualPage.locator('#project').inputValue(),'Synthetic draft');
 }finally{await visualContext.close()}
 console.log('STATIC DRAFT APPROVED CSS VISUAL PARITY OK');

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
