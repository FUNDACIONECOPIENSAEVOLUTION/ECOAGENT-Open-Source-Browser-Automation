import test from 'node:test';
import assert from 'node:assert/strict';
import {readURL,requestAllowed,cleanLinks,origins,safeReadRedirect,publicReadRedirect,destinationStatus,domainCatalog} from './desktop-policy.mjs';
test('public websites do not require registration in a catalogue',()=>{
 const before=domainCatalog();
 for(const url of [...origins,'https://www.comeet.com/jobs?position=123#apply','https://www.facebook.com','https://new-public-site.org:8443/page','http://public-site.net/']){
  assert.equal(readURL(url).href,new URL(url).href);
  assert.deepEqual(destinationStatus(url),{allowed:true,reason:'public_destination',networkCheck:'required_at_connection'});
 }
 assert.deepEqual(domainCatalog(),before);
});
test('preflight rejects local addresses and credential-bearing URLs without exposing them',()=>{
 for(const [url,reason] of [['invalid','invalid_url'],['https://user:secret@example.org','url_not_allowed'],['file:///etc/passwd','url_not_allowed'],['https://localhost','private_destination'],['http://127.1','private_destination'],['https://[::1]','private_destination'],['http://metadata.google.internal','private_destination']]){
  assert.deepEqual(destinationStatus(url),{allowed:false,reason});assert.throws(()=>readURL(url),e=>e.message===reason);
 }
});
test('read requests allow public resources only when explicitly selected; writes stay denied',()=>{
 assert.equal(requestAllowed('https://example.org/a?x=1','https://example.org','GET'),true);
 assert.equal(requestAllowed('https://cdn.public-site.org/a.js','https://example.org','GET'),false);
 assert.equal(requestAllowed('https://cdn.public-site.org/a.js','https://example.org','GET',{publicResources:true}),true);
 for(const url of ['http://127.0.0.1/a','https://localhost/a','https://user@example.org/a'])assert.equal(requestAllowed(url,'https://example.org','GET',{publicResources:true}),false);
 assert.equal(requestAllowed('https://example.org','https://example.org','POST',{publicResources:true}),false);
});
test('links retain ordinary query strings and fragments, deduplicate and cap',()=>{
 const origin='https://www.grants.gov';
 assert.deepEqual(cleanLinks([{url:origin+'/a',label:' A '},{url:origin+'/a',label:'duplicate'},{url:'https://example.org/'},{url:origin+'/?page=2#results'}],origin),[{url:origin+'/a',label:'A'},{url:origin+'/?page=2#results',label:''}]);
 assert.equal(cleanLinks(Array.from({length:100},(_,i)=>({url:origin+'/'+i})),origin).length,80);
});
test('draft redirects stay same-origin while anonymous reads can follow public canonical domains',()=>{
 const o='https://www.grants.gov',u=o+'/start';
 for(const status of [301,302,303,307,308])assert.equal(safeReadRedirect('/next?page=2',u,o,status,'GET'),o+'/next?page=2');
 for(const dest of ['https://example.org/','http://127.0.0.1/','https://user@example.org/a',''])assert.equal(safeReadRedirect(dest,u,o,302,'GET'),null);
 assert.equal(safeReadRedirect('/next',u,o,302,'POST'),null);
 assert.equal(safeReadRedirect('/next',u,o,304,'GET'),null);
 assert.equal(safeReadRedirect('https://example.org/',u,o,302,'GET',true),'https://example.org/');
});
test('anonymous redirect chains stop at private destinations, loops and hop limits',()=>{
 const o='https://minciencias.gov.co',a=o+'/node/1',b='https://www.minciencias.gov.co/convocatorias?page=2';
 assert.deepEqual(publicReadRedirect(b,a,o,301,'GET',[a]),{target:b});
 assert.equal(publicReadRedirect('https://127.0.0.1/',a,o,302,'GET',[a]).reason,'redirect_policy');
 assert.equal(publicReadRedirect(a,a,o,302,'GET',[a]).reason,'redirect_loop_or_limit');
 assert.equal(publicReadRedirect(b,a,o,302,'GET',Array.from({length:5},(_,i)=>o+'/'+i)).reason,'redirect_loop_or_limit');
 assert.equal(publicReadRedirect(b,a,o,302,'POST',[a]).reason,'redirect_policy');
});
