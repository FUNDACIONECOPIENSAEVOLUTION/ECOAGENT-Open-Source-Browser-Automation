import test from 'node:test';
import assert from 'node:assert/strict';
import {allowedViewerRequest as allowed} from './ecoblend-view-policy.mjs';
const root='http://127.0.0.1:8788';
test('EcoBlend exact viewer paths only',()=>{
 for(const path of ['/','/api/projects','/model/job-vl2oxp9n/demo.glb','/vendor/three/build/three.module.js','/vendor/three/examples/jsm/loaders/GLTFLoader.js'])assert.equal(allowed(root+path,'GET'),true);
 for(const path of ['/manage','/api/projects?key=secret','/?state=trash','/model/job-1/secret.glb','/vendor/three/%2e%2e/private.js','/vendor/three/x.json','/api/projects#x'])assert.equal(allowed(root+path,'GET'),false);
 for(const u of ['http://localhost:8788/','http://127.0.0.1:8787/','http://127.0.0.1:8789/','http://192.168.1.1:8788/','http://user@127.0.0.1:8788/','https://example.com/'])assert.equal(allowed(u,'GET'),false);
 for(const method of ['POST','PATCH','DELETE','PUT'])assert.equal(allowed(root+'/api/projects',method),false);
});
