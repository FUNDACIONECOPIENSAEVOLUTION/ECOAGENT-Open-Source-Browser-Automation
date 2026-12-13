import {test} from 'node:test';
import assert from 'node:assert/strict';
import {localOrigin, authorizeLocal} from './local-origin-policy.mjs';
const origin='http://127.0.0.1:8788';
const grants=[{origin,expiresAt:2000,operations:['inspect','click']}];
test('exact origin and operation',()=>{
 assert.equal(authorizeLocal(origin+'/viewer',grants,'inspect',1000),true);
 assert.equal(authorizeLocal(origin,grants,'fill',1000),false);
});
test('another port and protocol denied',()=>{
 assert.equal(authorizeLocal('http://127.0.0.1:8799',grants,'inspect',1000),false);
 assert.equal(authorizeLocal('https://127.0.0.1:8788',grants,'inspect',1000),false);
});
test('expired and revoked grants denied',()=>{
 assert.equal(authorizeLocal(origin,grants,'click',2000),false);
 assert.equal(authorizeLocal(origin,[],'click',1000),false);
});
test('nonlocal and credential URLs rejected',()=>{
 for(const url of ['https://example.org','http://192.168.1.1','file:///tmp/a','http://u:p@127.0.0.1:8788']) assert.throws(()=>localOrigin(url));
});
test('IPv6 loopback supported',()=>assert.equal(localOrigin('http://[::1]:9999/demo'),'http://[::1]:9999'));
