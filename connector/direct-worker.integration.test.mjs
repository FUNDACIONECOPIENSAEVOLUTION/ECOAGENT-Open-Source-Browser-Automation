import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {webcrypto} from 'node:crypto';
import {createDirectQueue} from './direct-queue.mjs';

// Exercise the actual service worker module against a deterministic Chrome API harness.
// No real account, browser, network or credential is used.
test('worker activation, pending open, foreground guard and persistent activation failure',async()=>{
 const source=await readFile(new URL('../extension/background.js',import.meta.url),'utf8');
 const policy=new URL('../extension/background-policy.mjs',import.meta.url).href;
 const data=new Map(),handlers={},queue=createDirectQueue();
 const origin='https://example.org',tab={id:1,windowId:2,url:origin+'/',active:true};
 let focused=true,failAlarm=false,badge='',created=0,expectedActive=true,expectedUrl=origin+'/work';
 const event=name=>({addListener(fn){handlers[name]=fn}});
 const session={
  async get(keys){return Object.fromEntries((Array.isArray(keys)?keys:[keys]).filter(k=>data.has(k)).map(k=>[k,data.get(k)]) )},
  async set(obj){for(const [k,v] of Object.entries(obj))data.set(k,v)},
  async remove(keys){for(const k of Array.isArray(keys)?keys:[keys])data.delete(k)}
 };
 const chrome={
  scripting:{async executeScript({target}){assert.equal(target.tabId,1);return [{result:[{id:0,tag:'button',type:'button',label:'Control button'}]}]}},storage:{session},action:{async setBadgeText({text}){badge=text}},
  alarms:{async clear(){},async create(){if(failAlarm)throw Error('fixture alarm failure')},onAlarm:event('alarm')},
  tabs:{async get(){return {...tab}},async create(options){assert.equal(options.url,expectedUrl);assert.equal(options.active,expectedActive);created++;return {id:9}},onActivated:event('activated'),onRemoved:event('removed'),onUpdated:event('updated')},
  windows:{async get(){return {id:2,focused,state:'normal'}},onFocusChanged:event('focus')},
  runtime:{id:'fixture',getURL:p=>'chrome-extension://fixture/'+p,onMessage:event('message'),onStartup:event('startup'),async sendNativeMessage(){return {ok:true,device:{id:'fixture',secret:'fixture'}}}}
 };
 const fetch=async(url,options)=>{const route=new URL(url).pathname.split('/direct/v1/')[1];const body=JSON.parse(options.body);let value;if(route==='renew')value={token:'a'.repeat(64)};else if(route==='pending')value={jobs:queue.pending()};else{const [,id,action]=route.split('/');value=action==='claim'?queue.claim(id):queue.finish(id,body)}return {ok:true,json:async()=>value}};
 // Import-free execution of the unchanged worker body with explicit mock dependencies.
 const {allowedOrigins,scrollJob,openJob,inspectJob,visibleWorkTab}=await import(policy);
 const body=source.replace(/^import[^\n]*\n/,'');
 const AsyncFunction=Object.getPrototypeOf(async function(){}).constructor;
 const run=new AsyncFunction('chrome','fetch','crypto','allowedOrigins','scrollJob','openJob','inspectJob','visibleWorkTab',body+'\nreturn {tick};');
 const worker=await run(chrome,fetch,webcrypto,allowedOrigins,scrollJob,openJob,inspectJob,visibleWorkTab);
 const send=(type,extra={})=>new Promise(resolve=>handlers.message({type,...extra},{id:'fixture',url:'chrome-extension://fixture/popup.html'},resolve));
 assert.equal((await send('auto-scroll-status')).enabled,false);assert.equal((await send('auto-scroll-poll')).code,'inactive');
 assert.equal((await send('auto-scroll-start',{tabId:1,origin})).ok,true);
 assert.equal(badge,'AUTO');
 assert.equal((await send('auto-scroll-status')).activity,'ready');
 const job=queue.open(origin+'/work');
 focused=false;await worker.tick();
 assert.equal(queue.status(job.id).status,'pending');
 assert.equal((await send('auto-scroll-status')).activity,'paused');
 focused=true;const poll=await send('auto-scroll-poll');assert.equal(poll.ok,true);assert.equal(poll.activity,'completed');
 assert.equal(created,1);
 assert.equal(queue.status(job.id).status,'completed');
 assert.equal((await send('auto-scroll-status')).activity,'completed');
 await worker.tick();assert.equal(created,1);
 await send('auto-scroll-stop');assert.equal(badge,'');
 expectedActive=false;focused=false;assert.equal((await send('auto-scroll-start',{tabId:1,origin,backgroundOpen:true})).ok,true);
 const bgJob=queue.open(origin+'/work');await worker.tick();assert.equal(queue.status(bgJob.id).status,'completed');assert.equal(created,2);assert.equal((await send('auto-scroll-status')).backgroundOpen,true);
 const scroll=queue.enqueue(origin,'down');await worker.tick();assert.equal(queue.status(scroll.id).status,'pending');await send('auto-scroll-stop');await worker.tick();assert.equal(created,2);
 expectedUrl='https://www.undp.org/es/colombia';const cross=queue.open(expectedUrl);assert.equal((await send('auto-scroll-start',{tabId:1,origin,backgroundOpen:true})).ok,true);await worker.tick();assert.equal(queue.status(cross.id).status,'pending');await send('auto-scroll-stop');assert.equal((await send('auto-scroll-start',{tabId:1,origin,backgroundOpen:true,multiOrigin:true})).ok,true);await worker.tick();assert.equal(queue.status(cross.id).status,'completed');assert.equal(created,3);assert.equal((await send('auto-scroll-status')).multiOrigin,true);await send('auto-scroll-stop');
 assert.equal((await send('auto-scroll-start',{tabId:1,origin,backgroundOpen:true,inspectPublic:true})).ok,true);const inspection=queue.enqueue(origin);await worker.tick();assert.equal(queue.status(inspection.id).status,'completed');assert.equal(queue.status(inspection.id).result[0].elements[0].label,'Control button');await send('auto-scroll-stop');
 // Drain a limited group of background opens in a single authorized poll.
 expectedUrl=origin+'/work';expectedActive=false;focused=false;
 assert.equal((await send('auto-scroll-start',{tabId:1,origin,backgroundOpen:true})).ok,true);
 const burst=Array.from({length:6},()=>queue.open(expectedUrl));const before=created;
 await worker.tick();assert.equal(created-before,5);assert.equal(burst.filter(j=>queue.status(j.id).status==='completed').length,5);
 await worker.tick();assert.equal(created-before,6);assert.equal(queue.status(burst[5].id).status,'completed');
 await send('auto-scroll-stop');
 failAlarm=true;assert.equal((await send('auto-scroll-start',{tabId:1,origin})).code,'activation_alarm');
 const status=await send('auto-scroll-status');assert.equal(status.enabled,false);assert.equal(status.activationError,'activation_alarm');
 assert.equal((await send('auto-scroll-status')).activationError,'activation_alarm');
});
