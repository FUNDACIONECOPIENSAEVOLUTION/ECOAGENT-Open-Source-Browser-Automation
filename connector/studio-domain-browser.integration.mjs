import {createLocalWorkSites,createViewRequests} from './local-work-sites.mjs';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {createApprovals} from './approval-policy.mjs';
import {startApprovalUI} from './approval-ui.mjs';
import {createDomainRequest} from './domain-request.mjs';
const sites=['https://comeet.com','https://www.comeet.com','https://www.awesomefoundation.org'];
const enabled=new Set();const catalog=()=>sites.map(origin=>({origin,enabled:enabled.has(origin)}));const enable=list=>{for(const site of list)enabled.add(site);return catalog()};
const workSites=createLocalWorkSites({verify:async()=>{}}),viewRequests=createViewRequests({registry:workSites});
const requests=createDomainRequest({catalog,enable});
const ui=await startApprovalUI(createApprovals(),{port:0,domains:{list:catalog,enable:site=>enable([site]),enableBatch:enable},domainRequests:requests,workSites:{...workSites,add:raw=>{const origin=new URL(raw).origin;return sites.includes(origin)?{alreadyRegistered:true,origin,enabled:enabled.has(origin)}:workSites.add(raw)}},viewRequests});
let browser;
try{
 browser=await chromium.launch({headless:true,chromiumSandbox:true});const page=await browser.newPage();
 await page.goto(ui.url);
 const first=page.locator('#domainItems li').filter({hasText:'https://comeet.com'}).getByRole('button',{name:'Autorizar',exact:true});
 await first.click();
 await page.locator('#domainItems li').filter({hasText:'https://comeet.com'}).locator('button[data-state=authorized]').waitFor();
 assert.equal(enabled.size,1);
 await page.locator('#workSiteUrl').fill('https://comeet.com/project/');await page.locator('#workSiteAdd').click();await page.waitForFunction(()=>document.querySelector('#workSiteStatus').textContent.includes('Ya autorizado'));assert.equal(workSites.list().length,0);
 await page.locator('#workSiteUrl').fill('https://example.com/project/');await page.locator('#workSiteAdd').click();const work=page.locator('#workSiteItems li').filter({hasText:'https://example.com'});await work.getByRole('button',{name:'Autorizar',exact:true}).click();await work.getByRole('button',{name:'✓ Autorizado',exact:true}).waitFor();assert.equal(workSites.enabled('https://example.com'),true);viewRequests.request({origin:'https://example.net',description:'Inspect public site'});await page.locator('#viewRequest').getByRole('button',{name:'Autorizar visualización'}).click();await page.locator('#workSiteItems li').filter({hasText:'https://example.net'}).getByRole('button',{name:'✓ Autorizado',exact:true}).waitFor();assert.equal(workSites.enabled('https://example.net'),true);await work.getByRole('button',{name:'Quitar'}).click();await work.waitFor({state:'detached'});assert.equal(workSites.has('https://example.com'),false);
 requests.request({description:'Research two sites',origins:sites.slice(1)});
 await page.locator('#domainRequest').getByRole('button',{name:'Autorizar todos (2)',exact:true}).click();
 await page.waitForFunction(()=>document.querySelectorAll('#domainItems button[data-state=authorized]').length===3);
 assert.equal(requests.list().state,'approved');assert.equal(enabled.size,3);
 assert.equal(await page.locator('#domainStatus').textContent(),'Autorizados: 2 de 2');
 enabled.clear();await page.reload();await page.locator('#domainEnableAll').click();await page.waitForFunction(()=>document.querySelectorAll('#domainItems button[data-state=authorized]').length===3);assert.equal(enabled.size,3);assert.equal(await page.locator('#domainEnableAll').textContent(),'Todos autorizados');console.log('STUDIO SINGLE CLICK AND ALWAYS VISIBLE BATCH OK');
}finally{await browser?.close();await ui.close()}
