import test from 'node:test';import assert from 'node:assert/strict';import {createPostPermit,submissionRedirect,createReceiptReadPermit} from './submission-permit.mjs';
test('one exact main-frame POST only',()=>{const url='https://example.org/submit',p=createPostPermit(url);assert.equal(p.consume({url:url+'/other',method:'POST',main:true}),false);assert.equal(p.consume({url,method:'POST',main:false}),false);assert.equal(p.consume({url,method:'GET',main:true}),false);assert.equal(p.consume({url,method:'POST',main:true}),true);assert.equal(p.consume({url,method:'POST',main:true}),false);assert.equal(p.used(),true)});

test('receipt redirect permits only one actual same-origin GET after a POST',()=>{
 const endpoint='https://example.org/submit',target='https://example.org/thanks';
 assert.equal(submissionRedirect('/thanks',endpoint,303),target);
 assert.equal(submissionRedirect('/thanks',endpoint,302),target);
 for(const location of ['/submit','/thanks?token=123','/thanks#fragment','https://other.example.org/thanks','https://user@example.org/thanks','http://example.org/thanks'])assert.equal(submissionRedirect(location,endpoint,303),null);
 for(const status of [301,307,308,200])assert.equal(submissionRedirect('/thanks',endpoint,status),null);
 const p=createReceiptReadPermit(endpoint,target,303),r={url:target,method:'GET',main:true,previousURL:endpoint,previousMethod:'POST'};
 for(const x of [{method:'POST'},{main:false},{previousURL:target},{previousMethod:'GET'},{url:target+'/other'}])assert.equal(p.consume({...r,...x}),false);
 assert.equal(p.consume(r),true);assert.equal(p.consume(r),false);
});
