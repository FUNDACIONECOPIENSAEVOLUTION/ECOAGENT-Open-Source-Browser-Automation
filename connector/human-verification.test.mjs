import test from 'node:test';
import assert from 'node:assert/strict';
import {verificationDependencyBlocked,draftReadiness} from './human-verification.mjs';
test('blocked verification provider is not a completed or failed human check',()=>{
 const dependency={origin:'https://challenges.cloudflare.com',type:'script',reason:'policy_block',count:1};
 assert.equal(verificationDependencyBlocked({dependencies:[dependency]}),true);
 for(const patch of [{origin:'https://challenges.cloudflare.com.evil.test'},{origin:'https://static.cloudflareinsights.com'},{type:'image'},{count:0},{reason:'loaded'}])assert.equal(verificationDependencyBlocked({dependencies:[{...dependency,...patch}]}),false);
 assert.equal(verificationDependencyBlocked({}),false);
});
test('valid local fields do not imply readiness when human verification is blocked',()=>{
 const f=[{valid:true,requiredHint:true,filled:true}];
 assert.deepEqual(draftReadiness(f,true),{fieldsReady:true,ready:false,requiresReview:true,manualRequired:true,reason:'verification_dependency_blocked'});
 assert.deepEqual(draftReadiness(f,false),{fieldsReady:true,ready:true});
 assert.equal(draftReadiness([],false).ready,false);
 assert.equal(draftReadiness([{valid:true,requiredHint:true,filled:false}],false).ready,false);
});