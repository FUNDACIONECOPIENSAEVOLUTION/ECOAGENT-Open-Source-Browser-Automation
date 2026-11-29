import test from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {Readable} from 'node:stream';
import {publicAddress,publicURL,resolvePublic,publicFetch,fetchPublicRoute,fulfillPublicResponse} from './public-network.mjs';

test('public address validation covers private, mapped, transitional and reserved networks',()=>{
 for(const address of ['0.0.0.0','10.1.2.3','100.64.0.1','127.0.0.1','169.254.169.254','172.16.0.1','192.168.1.1','192.0.2.1','198.18.0.1','198.51.100.1','203.0.113.1','224.0.0.1','255.255.255.255','::1','::','fe80::1','fc00::1','::ffff:127.0.0.1','::ffff:8.8.8.8','2002:7f00:1::','2001:db8::1','2001::1','3fff::1'])assert.equal(publicAddress(address),false,address);
 for(const address of ['8.8.8.8','1.1.1.1','2606:4700:4700::1111','2001:4860:4860::8888'])assert.equal(publicAddress(address),true,address);
 for(const url of ['http://2130706433','http://0x7f000001','http://127.1','http://[::ffff:127.0.0.1]','http://localhost.','http://service.local','ftp://example.org','https://user:password@example.org'])assert.throws(()=>publicURL(url));
 assert.equal(publicURL('https://public-site.org/jobs?page=2#apply').search,'?page=2');
});
test('all DNS answers must be public; checks run again for every connection',async()=>{
 let count=0;const lookup=async()=>++count===1?[{address:'8.8.8.8',family:4}]:[{address:'127.0.0.1',family:4}];
 assert.equal((await resolvePublic('public-site.org',{lookup})).address,'8.8.8.8');
 await assert.rejects(resolvePublic('public-site.org',{lookup}),/private_destination/);
 await assert.rejects(resolvePublic('public-site.org',{lookup:async()=>[{address:'8.8.8.8',family:4},{address:'10.0.0.1',family:4}]}),/private_destination/);
 await assert.rejects(resolvePublic('public-site.org',{lookup:async()=>[]}),/private_destination/);
});
function upstream({data='content',status=200,headers={},inspect=()=>{}}={}){
 return (url,options,callback)=>{
  inspect(url,options);const connection=new EventEmitter();connection.destroy=()=>{};
  connection.end=body=>{connection.body=body;queueMicrotask(()=>{const res=Readable.from([Buffer.from(data)]);res.statusCode=status;res.headers=headers;callback(res)})};return connection;
 };
}
const lookup=async()=>[{address:'8.8.8.8',family:4}];
test('anonymous HTTPS socket pins DNS and strips authentication headers',async()=>{
 const response=await publicFetch('https://public-site.org/read',{headers:{host:'localhost',authorization:'synthetic',cookie:'synthetic','proxy-authorization':'synthetic','accept-encoding':'gzip'},lookup,request:upstream({status:200,headers:{'set-cookie':'a=1; Secure','content-type':'text/plain'},inspect:(url,options)=>{
  assert.equal(url.hostname,'public-site.org');assert.equal(options.agent,false);
  for(const h of ['host','authorization','cookie','proxy-authorization'])assert.equal(options.headers[h],undefined);
  options.lookup('public-site.org',{},(e,address,family)=>{assert.equal(e,null);assert.equal(address,'8.8.8.8');assert.equal(family,4)});
 }})});
 assert.equal(response.status(),200);assert.equal(response.headers()['set-cookie'],undefined);
 assert.equal((await response.body()).toString(),'content');
});
test('anonymous transport refuses writes even with an injected method list',async()=>{
 await assert.rejects(publicFetch('https://public-site.org/form',{method:'POST',allowedMethods:['POST'],lookup}),/method_not_allowed/);
 await assert.rejects(publicFetch('https://public-site.org/form',{body:Buffer.from('a=b'),lookup}),/request_body_not_allowed/);
 assert.throws(()=>publicURL('http://public-site.org'));
});
test('private DNS blocks before any socket is created and redirects are never fetched automatically',async()=>{
 let connections=0;const request=upstream({status:302,headers:{location:'http://127.0.0.1/admin'},inspect:()=>connections++});
 await assert.rejects(publicFetch('https://public-site.org',{lookup:async()=>[{address:'10.0.0.1',family:4}],request}),/private_destination/);assert.equal(connections,0);
 const res=await publicFetch('https://public-site.org',{lookup,request});assert.equal(res.status(),302);assert.equal(connections,1);
});
test('bounded response and DNS timeout stop the request without retry',async()=>{
 await assert.rejects(publicFetch('https://public-site.org',{lookup,maxBytes:3,request:upstream({data:'1234'})}),/response_too_large/);
 await assert.rejects(publicFetch('https://public-site.org',{lookup,maxBytes:3,request:upstream({headers:{'content-length':'4'}})}),/response_too_large/);
 let connections=0;
 await assert.rejects(publicFetch('https://public-site.org',{lookup:()=>new Promise(()=>{}),timeout:10,request:()=>connections++}),/public_request_timeout/);assert.equal(connections,0);
});
test('Playwright bridge uses complete request headers and fulfills bytes without a second fetch',async()=>{
 let fulfilled;
 const route={request:()=>({url:()=> 'https://public-site.org/file',method:()=> 'GET',allHeaders:async()=>({cookie:'synthetic'}),postDataBuffer:()=>null}),fulfill:async value=>{fulfilled=value}};
 const res=await fetchPublicRoute(route,{lookup,request:upstream({data:'file bytes',headers:{'content-type':'text/plain'}})});
 await fulfillPublicResponse(route,res);
 assert.equal(fulfilled.status,200);assert.equal(fulfilled.body.toString(),'file bytes');
});

test('a redirect cannot be handed back to Chromium for unguarded follow-up',async()=>{let fulfilled=false;const res=await publicFetch('https://public-site.org',{lookup,request:upstream({status:302,headers:{location:'http://127.0.0.1/'}})});await assert.rejects(fulfillPublicResponse({fulfill:()=>{fulfilled=true}},res),/redirect_requires_navigation/);assert.equal(fulfilled,false)});
