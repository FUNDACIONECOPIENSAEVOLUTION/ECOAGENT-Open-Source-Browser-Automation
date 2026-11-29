import test from 'node:test';import assert from 'node:assert/strict';import {createResourceDiagnostics} from './resource-diagnostics.mjs';
test('resource diagnostics aggregate only fixed categories without URLs or secrets',()=>{const d=createResourceDiagnostics();d.record('policy_block','script');d.record('policy_block','script');d.record('upstream_error','https://example.org/private?token=secret');d.record('unknown-secret','image');assert.deepEqual(d.snapshot(),{scope:'session',counts:{'policy_block:script':2,'upstream_error:other':1}});assert.deepEqual(createResourceDiagnostics().snapshot(),{scope:'session',counts:{}});const copy=d.snapshot();copy.counts['policy_block:script']=0;assert.equal(d.snapshot().counts['policy_block:script'],2)});

test('anonymous dependency report retains only bounded public HTTPS origin and type',()=>{const d=createResourceDiagnostics({dependencyOrigins:true});d.record('policy_block','script','https://cdn.example.com/assets/app.js?token=private');d.record('policy_block','script','https://cdn.example.com/another.js?secret=other');d.record('policy_block','document','https://127.0.0.1/private');d.record('policy_block','script','https://user:password@cdn.example.com/a.js');assert.deepEqual(d.snapshot().dependencies,[{origin:'https://cdn.example.com',type:'script',reason:'policy_block',count:2}]);assert.doesNotMatch(JSON.stringify(d.snapshot()),/token|password|private|assets|another/);for(let i=0;i<30;i++)d.record('policy_block','script','https://cdn'+i+'.example.com/x.js');assert.equal(d.snapshot().dependencies.length,24);assert.equal(d.snapshot().dependenciesTruncated,true)});

test('dynamic asset diagnostics classify rejected query shape without keys or values',()=>{const d=createResourceDiagnostics({dependencyOrigins:true});for(const url of ['https://www.comeet.com/sensitive.js?12345','https://www.comeet.com/private.js?secret=private','https://www.comeet.com/bundle?version=1'])d.record('draft_url_block','script',url);assert.deepEqual(d.snapshot().staticRejections,{'script:bare_numeric_version':1,'script:unreviewed_parameter':1,'script:nonstandard_asset_path':1});assert.doesNotMatch(JSON.stringify(d.snapshot()),/sensitive|12345|secret|private|bundle/)});


test('cross-origin policy blocks expose static asset shapes without query values or paths',()=>{
 const d=createResourceDiagnostics({dependencyOrigins:true});
 d.record('policy_block','script','https://cdn.example.com/assets/private.js');
 d.record('policy_block','stylesheet','https://cdn.example.com/assets/styles.css?v=3');
 d.record('policy_block','script','https://cdn.example.com/opaque?access=secret');
 d.record('policy_block','xhr','https://cdn.example.com/api.js?v=3');
 assert.deepEqual(d.snapshot().staticRejections,{'script:no_query':1,'stylesheet:recognized_version':1,'script:nonstandard_asset_path':1});
 assert.doesNotMatch(JSON.stringify(d.snapshot()),/private|assets|opaque|secret|access|styles\.css/);
});
