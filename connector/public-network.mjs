import {BlockList,isIP} from 'node:net';
import {lookup as dnsLookup} from 'node:dns/promises';
import http from 'node:http';
import https from 'node:https';

const denied=new BlockList();
for(const [ip,bits] of [['0.0.0.0',8],['10.0.0.0',8],['100.64.0.0',10],['127.0.0.0',8],['169.254.0.0',16],['172.16.0.0',12],['192.0.0.0',24],['192.0.2.0',24],['192.88.99.0',24],['192.168.0.0',16],['198.18.0.0',15],['198.51.100.0',24],['203.0.113.0',24],['224.0.0.0',4],['240.0.0.0',4]])denied.addSubnet(ip,bits,'ipv4');
for(const [ip,bits] of [['2001::',23],['2001:db8::',32],['2002::',16],['3fff::',20]])denied.addSubnet(ip,bits,'ipv6');
const globalV6=new BlockList();globalV6.addSubnet('2000::',3,'ipv6');
export function publicAddress(address){
 const family=isIP(address);
 if(family===4)return !denied.check(address,'ipv4');
 return family===6&&globalV6.check(address,'ipv6')&&!denied.check(address,'ipv6');
}
export function publicURL(raw){
 let u;try{u=new URL(raw)}catch{throw Error('invalid_url')}
 const host=u.hostname.replace(/^\[|\]$/g,'').replace(/\.$/,'').toLowerCase();
 if(!['https:','http:'].includes(u.protocol)||u.username||u.password)throw Error('url_not_allowed');
 if(!host||(!isIP(host)&&(!host.includes('.')||/(?:^|\.)(?:localhost|local|internal|invalid|test|example|onion)$/.test(host)))||(isIP(host)&&!publicAddress(host)))throw Error('private_destination');
 return u;
}
// DNS is checked at connection time and pinned into the actual socket lookup.
// A second DNS lookup cannot redirect this request into the local network.
export async function resolvePublic(host,{lookup=dnsLookup}={}){
 const hostname=host.replace(/^\[|\]$/g,'');
 const records=isIP(hostname)?[{address:hostname,family:isIP(hostname)}]:await lookup(hostname,{all:true,verbatim:true});
 if(!records.length||records.some(x=>!publicAddress(x.address)||isIP(x.address)!==x.family))throw Error('private_destination');
 return records[0];
}
export async function publicFetch(raw,{method='GET',headers={},body=null,timeout=15000,maxBytes=30*1024*1024,lookup=dnsLookup,request,allowedMethods=['GET','HEAD','POST']}={}){
 const u=publicURL(raw);
 if(!allowedMethods.includes(method))throw Error('method_not_allowed');
 if(body&&body.length>30*1024*1024)throw Error('request_too_large');
 let timer;
 return await new Promise((resolve,reject)=>{
  let connection,settled=false;
  const done=(error,value)=>{if(settled)return;settled=true;clearTimeout(timer);error?reject(error):resolve(value)};
  timer=setTimeout(()=>{done(Error('public_request_timeout'));connection?.destroy()},timeout);
  (async()=>{
   const address=await resolvePublic(u.hostname,{lookup});if(settled)return;
   const clean={};for(const [k,v] of Object.entries(headers))if(!['host','connection','proxy-authorization','proxy-connection','transfer-encoding','content-length','accept-encoding'].includes(k.toLowerCase()))clean[k]=v;
   clean['accept-encoding']='identity';if(body)clean['content-length']=String(body.length);
   const pinnedLookup=(_host,options,callback)=>{if(typeof options==='function'){callback=options;options={}};options?.all?callback(null,[address]):callback(null,address.address,address.family)};
   connection=(request||(u.protocol==='https:'?https.request:http.request))(u,{method,headers:clean,agent:false,lookup:pinnedLookup},res=>{
    const chunks=[];let size=0;
    const length=Number(res.headers['content-length']);
    if(Number.isFinite(length)&&length>maxBytes){done(Error('response_too_large'));res.destroy();connection?.destroy();return}
    res.on('data',chunk=>{size+=chunk.length;if(size>maxBytes){done(Error('response_too_large'));res.destroy();connection?.destroy()}else chunks.push(chunk)});
    res.on('error',()=>done(Error('public_request_failed')));
    res.on('aborted',()=>done(Error('public_request_failed')));
    res.on('end',()=>{
     const responseHeaders={};for(const [k,v] of Object.entries(res.headers))if(v!==undefined&&!['transfer-encoding','connection','keep-alive','proxy-authenticate','upgrade'].includes(k))responseHeaders[k]=Array.isArray(v)?v.join('\n'):String(v);
     const bytes=Buffer.concat(chunks);
     done(null,{status:()=>res.statusCode,headers:()=>({...responseHeaders}),body:async()=>bytes,dispose:async()=>{}});
    });
   });
   connection.on('error',()=>done(Error('public_request_failed')));
   connection.end(body||undefined);
  })().catch(e=>done(e?.message==='private_destination'?e:Error('public_request_failed')));
 });
}
export async function fetchPublicRoute(route,options={}){
 const req=route.request();
 return publicFetch(req.url(),{...options,method:req.method(),headers:await req.allHeaders(),body:req.postDataBuffer()});
}
export async function fulfillPublicResponse(route,response,overrides={}){
 if(response.status()>=300&&response.status()<400&&response.status()!==304)throw Error('redirect_requires_navigation');
 return route.fulfill({status:response.status(),headers:response.headers(),body:await response.body(),...overrides});
}
