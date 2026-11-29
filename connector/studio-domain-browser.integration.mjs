import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {createApprovals} from './approval-policy.mjs';
import {startApprovalUI} from './approval-ui.mjs';
import {createDomainRequest} from './domain-request.mjs';
const sites=['https://comeet.com','https://www.comeet.com','https://www.awesomefoundation.org'];
const enabled=new Set();const catalog=()=>sites.map(origin=>({origin,enabled:enabled.has(origin)}));const enable=list=>{for(const site of list)enabled.add(site);return catalog()};
const requests=createDomainRequest({catalog,enable});
const ui=await startApprovalUI(createApprovals(),{port:0,domains:{list:catalog,enable:site=>enable([site]),enableBatch:enable},domainRequests:requests});
let browser;
try{
 browser=await chromium.launch({headless:true,chromiumSandbox:true});const page=await browser.newPage();
 await page.goto(ui.url);
 const first=page.locator('#domainItems li').filter({hasText:'https://comeet.com'}).getByRole('button',{name:'Autorizar',exact:true});
 await first.click();
 await page.locator('#domainItems li').filter({hasText:'https://comeet.com'}).locator('button[data-state=authorized]').waitFor();
 assert.equal(enabled.size,1);
 requests.request({description:'Research two sites',origins:sites.slice(1)});
 await page.locator('#domainRequest').getByRole('button',{name:'Autorizar todos (2)',exact:true}).click();
 await page.waitForFunction(()=>document.querySelectorAll('#domainItems button[data-state=authorized]').length===3);
 assert.equal(requests.list().state,'approved');assert.equal(enabled.size,3);
 assert.equal(await page.locator('#domainStatus').textContent(),'Autorizados: 2 de 2');
 enabled.clear();await page.reload();await page.locator('#domainEnableAll').click();await page.waitForFunction(()=>document.querySelectorAll('#domainItems button[data-state=authorized]').length===3);assert.equal(enabled.size,3);assert.equal(await page.locator('#domainEnableAll').textContent(),'Todos autorizados');console.log('STUDIO SINGLE CLICK AND ALWAYS VISIBLE BATCH OK');
}finally{await browser?.close();await ui.close()}
