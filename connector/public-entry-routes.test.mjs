import test from 'node:test';import assert from 'node:assert/strict';
import {reviewedEntryURL,reviewedEntryRequest} from './public-entry-routes.mjs';
import {enableDomains,readURL,readViewURL,readReviewedNavigationURL} from './desktop-policy.mjs';
const origin='https://www.awesomefoundation.org',raw=origin+'/en/submissions/new?chapter=conservationandclimate';
test('verified official public entry is usable only after local origin opt-in, not as a submission endpoint',()=>{
 assert.throws(()=>readViewURL(raw));enableDomains([origin]);assert.equal(readViewURL(raw).href,raw);assert.equal(readReviewedNavigationURL(raw).href,raw);assert.throws(()=>readURL(raw));
 const args={raw,approved:[origin],origin,method:'GET',type:'document',main:true,body:null};
 assert.equal(reviewedEntryRequest(args),true);
 for(const change of [{method:'POST'},{method:'HEAD'},{type:'xhr'},{type:'script'},{main:false},{body:Buffer.from('data')},{origin:'https://example.org'},{approved:[]}])assert.equal(reviewedEntryRequest({...args,...change}),false);
});
test('query rules are exact; reject arbitrary chapters, extra keys, fragments, credentials and origins',()=>{
 for(const bad of [raw+'&token=secret',raw+'&chapter=other',raw+'#fragment',raw.replace('conservationandclimate','another'),raw.replace('www.awesomefoundation.org','user@www.awesomefoundation.org'),raw.replace('https:','http:'),raw.replace('/new?','/other?'),raw.replace('www.awesomefoundation.org','evil.example')])assert.equal(reviewedEntryURL(bad,[origin]),null);
 assert.equal(reviewedEntryURL(raw,[]),null);
});
