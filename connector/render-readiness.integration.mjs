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
 console.log('DELAYED DYNAMIC FORM AND BLOCKED TEMPLATE READINESS OK');
}finally{await browser.close()}
