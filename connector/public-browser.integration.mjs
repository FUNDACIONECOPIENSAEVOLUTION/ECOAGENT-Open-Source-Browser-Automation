import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {Readable} from 'node:stream';
import {chromium} from 'playwright';
import {createLive} from './desktop-live.mjs';
import {fileURLToPath} from 'node:url';
import {fetchPublicRoute,fulfillPublicResponse} from './public-network.mjs';
// Offline HTTP responses behind the real route adapter, not external-site evidence.
const seen=[];
const request=(url,options,callback)=>{
 seen.push({host:url.hostname,path:url.pathname,method:options.method,cookie:options.headers.cookie});
 const socket=new EventEmitter();socket.destroy=()=>{};
 socket.end=body=>queueMicrotask(()=>{
  let status=200,headers={'content-type':'text/html'},data='';
  if(url.pathname==='/start'){status=302;headers.location='https://second-public.org/form?page=2';headers['set-cookie']=['first=1; Secure; Path=/','second=2; Secure; Path=/'];}
  else if(url.pathname==='/form')data='<form method="post" action="/submit"><input name="project"><button>Send</button></form><a href="/next">Next public page</a><script src="https://assets-public.org/app.js"></script>';
  else if(url.pathname==='/app.js'){headers={'content-type':'text/javascript'};data='document.body.dataset.loaded="yes"';}
  else if(url.pathname==='/submit'){assert.equal(body.toString(),'project=Synthetic');data='<h1>Offline receipt</h1>';}
  else if(url.pathname==='/next'){status=302;headers.location='https://third-public.org/done';}
  else if(url.pathname==='/done')data='<h1>Third public page</h1>';
  else if(url.pathname==='/cookies'){data='cookie check';headers['set-cookie']=['first=1; Secure; Path=/','second=2; Secure; Path=/'];}
  else if(url.pathname==='/private'){status=302;headers.location='http://127.0.0.1/';}
  const response=Readable.from([Buffer.from(data)]);response.statusCode=status;response.headers=headers;callback(response);
 });return socket;
};
const browser=await chromium.launch({headless:true,chromiumSandbox:true});
try{
 const context=await browser.newContext({serviceWorkers:'block'});
 await context.route('**/*',async route=>{
  try{const response=await fetchPublicRoute(route,{lookup:async()=>[{address:'8.8.8.8',family:4}],request});await fulfillPublicResponse(route,response)}catch{await route.abort()}
 });
 const page=await context.newPage();
 await page.goto('https://second-public.org/form?page=2');
 assert.equal(page.url(),'https://second-public.org/form?page=2');
 await page.waitForFunction(()=>document.body.dataset.loaded==='yes');
 await page.locator('input').fill('Synthetic');
 await Promise.all([page.waitForURL('**/submit'),page.locator('button').click()]);
 assert.equal(await page.locator('h1').innerText(),'Offline receipt');
 assert.equal(seen.filter(x=>x.method==='POST').length,1);
 await page.goto('https://first-public.org/cookies');
 await page.goto('https://first-public.org/cookies');
 const cookieRequest=seen.filter(x=>x.path==='/cookies').at(-1);
 assert.match(cookieRequest.cookie,/first=1/);assert.match(cookieRequest.cookie,/second=2/);
 const before=seen.length;
 await assert.rejects(page.goto('http://127.0.0.1/'));
 assert.equal(seen.length,before);
 console.log('PUBLIC ROUTE BROWSER OK (offline responses: CDN script, form POST, cookies, private-address rejection)');
}finally{await browser.close()}

process.env.ECOAGENT_BROWSER_ENGINE='chromium';
const live=createLive(fileURLToPath(new URL('../',import.meta.url)),{fetchRoute:route=>fetchPublicRoute(route,{lookup:async()=>[{address:'8.8.8.8',family:4}],request})});
let state;
try{
 state=await live.open('https://first-public.org/start');
 assert.equal(state.url,'https://second-public.org/form?page=2');
 assert.ok(seen.some(x=>x.host==='assets-public.org'));
 let link=state.elements.find(e=>e.label==='Next public page');assert.ok(link?.follow);
 state=await live.newTab(state.session,state.snapshot,link.id);
 assert.equal(state.url,'https://third-public.org/done');
 state=await live.switchTab(state.session,1);
 assert.equal(state.url,'https://second-public.org/form?page=2');
 link=state.elements.find(e=>e.label==='Next public page');
 state=await live.clickLink(state.session,state.snapshot,link.id);
 assert.equal(state.url,'https://third-public.org/done');
 state=await live.history(state.session,'back');
 assert.equal(state.url,'https://second-public.org/form?page=2');
 console.log('INDEPENDENT PUBLIC BROWSER OK (offline destinations, redirects, tab switching, back navigation)');
}finally{if(state)await live.close(state.session)}
