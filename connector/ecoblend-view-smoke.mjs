// Local QA only. No MCP registration, no arbitrary URL/JS, no file edits.
import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import { allowedViewerRequest } from './ecoblend-view-policy.mjs';
const origin='http://127.0.0.1:8788';
if(process.argv.length!==3||process.argv[2]!=='--confirm-local-review')throw Error('Run locally with --confirm-local-review; captures stay on this computer');
const out=resolve('local-config','ecoblend-review',randomUUID());
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const context=await browser.newContext({viewport:{width:1100,height:850},acceptDownloads:false,serviceWorkers:'block'});
 const blocked=[];
 await context.route('**/*',r=>{const q=r.request();if(!allowedViewerRequest(q.url(),q.method())){blocked.push(q.resourceType());return r.abort()}try{const response=await r.fetch({maxRedirects:0,timeout:15000});if(response.status()>=300&&response.status()<400){blocked.push('redirect');return r.abort()}return await r.fulfill({response})}catch{return r.abort()}});
 await context.routeWebSocket('**/*',ws=>ws.close());
 const page=await context.newPage();const errors=[];
 page.on('pageerror',()=>errors.push('pageerror'));
 page.on('requestfailed',q=>{if(allowedViewerRequest(q.url(),q.method()))errors.push('local_request_failed')});
 await page.goto(origin+'/',{waitUntil:'domcontentloaded',timeout:15000});
 const catalog=async()=>{const r=await context.request.get(origin+'/api/projects',{maxRedirects:0,timeout:10000});if(!r.ok())throw Error('Catalog unavailable');const d=await r.json();if(d.version!=='0.9.16'||!Array.isArray(d.projects))throw Error('Unsupported viewer version');return d.projects};
 const rows=await catalog();
 if(!rows.length)throw Error('No active projects');
 await page.locator('#view canvas').waitFor({state:'visible',timeout:15000});
 await page.waitForFunction(()=>document.querySelector('#activeModel')?.textContent.startsWith('Mostrando '),{},{timeout:30000});
 await page.locator('#follow').uncheck();
 const value=await page.locator('#jobs').inputValue();
 const id=/^\/model\/(job-[A-Za-z0-9_-]+)\/demo\.glb$/.exec(value)?.[1];
 const row=rows.find(x=>x.id===id);
 if(!row||row.revision==null)throw Error('Project revision unavailable');
 // Explicitly reload the selected model with automatic following disabled.
 await page.locator('#jobs').selectOption(value);
 await page.waitForFunction(()=>document.querySelector('#activeModel')?.textContent.startsWith('Mostrando '),{},{timeout:30000});
 const count=await page.locator('#objects button').count();if(!count)throw Error('No visible model mesh inventory');
 await mkdir(out,{recursive:true});
 for(const view of ['iso','front','side','top']){
  await page.locator('#'+view).click({timeout:5000});
  if(await page.locator('#jobs').inputValue()!==value)throw Error('Project changed during review');
  await page.locator('#view canvas').screenshot({path:join(out,view+'.png'),timeout:10000});
 }
 const after=(await catalog()).find(x=>x.id===id);
 if(!after||after.revision!==row.revision||errors.length)throw Error('Unstable revision or render errors; do not treat captures as validated');
 const result={ok:true,viewer:'0.9.16',project:id,revision:row.revision,meshCount:count,views:['iso','front','side','top'],blockedRequests:blocked.length,localOnly:true,geometryChanged:false};
 await writeFile(join(out,'report.json'),JSON.stringify(result,null,2));console.log(JSON.stringify({...result,output:out},null,2));
}finally{await browser.close()}
