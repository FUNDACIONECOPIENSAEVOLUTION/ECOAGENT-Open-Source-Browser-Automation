import test from 'node:test';import assert from 'node:assert/strict';import {versionedStaticAsset,approvedStaticDependency,allowRenderAsset,reviewedDraftBootstrapAsset,reviewedBundleResponseOK,bootstrapPageURL,anonymousBootstrapRead,anonymousBootstrapResponseOK} from './dynamic-asset-policy.mjs';
const origin='https://www.comeet.com';
test('allow cache-busted static resources on the same origin only',()=>{assert.equal(versionedStaticAsset(origin+'/app.js?v=1.2.3',origin,'GET','script'),true);assert.equal(versionedStaticAsset(origin+'/style.css?hash=abcd1234',origin,'GET','stylesheet'),true);for(const [url,method,type] of [[origin+'/app.js?token=secret','GET','script'],[origin+'/app.js?v=1','POST','script'],[origin+'/form?v=1','GET','document'],[origin+'/api.js?v=1','GET','xhr'],['https://cdn.other.com/app.js?v=1','GET','script'],['https://127.0.0.1/app.js?v=1','GET','script'],[origin+'/app.js?v=https%3A%2F%2Fother.com','GET','script'],[origin+'/app.js?v=1#fragment','GET','script']])assert.equal(versionedStaticAsset(url,origin,method,type),false)});

test('cross-origin static dependencies require exact approved origin and do not grant navigation or API access',()=>{const cdn='https://cdn.example.com',approved=[origin,cdn];assert.equal(approvedStaticDependency(cdn+'/app.js',origin,'GET','script',approved),true);assert.equal(approvedStaticDependency(cdn+'/app.css?v=3',origin,'GET','stylesheet',approved),true);for(const [url,method,type] of [[cdn+'/app.js?token=secret','GET','script'],[cdn+'/app.js','POST','script'],[cdn+'/form.html','GET','document'],[cdn+'/data.json','GET','xhr'],[cdn+'/app.js','GET','fetch'],['https://cdn.example.com.evil.net/app.js','GET','script'],['https://127.0.0.1/app.js','GET','script']])assert.equal(approvedStaticDependency(url,origin,method,type,approved),false);assert.equal(approvedStaticDependency(cdn+'/app.js',origin,'GET','script',[origin]),false)});

test('public navigation and dynamic drafts use approved static dependencies but not authenticated or staged sessions',()=>{const cdn='https://cdn.example.com',base={raw:cdn+'/app.js',origin,method:'GET',type:'script',approved:[origin,cdn]};assert.equal(allowRenderAsset(base),true);assert.equal(allowRenderAsset({...base,draftMode:true,dynamicDraft:true}),true);for(const override of [{draftMode:true},{demo:true},{localView:true},{handoff:true},{humanAuth:true},{authenticatedPreviewBlocked:true},{stagedOffline:true},{localInteraction:true},{method:'POST'},{type:'document'},{type:'xhr'},{approved:[origin]}])assert.equal(allowRenderAsset({...base,...override}),false)});


test('static drafts load only approved visual assets before any field mutation',()=>{
 const cdn='https://cdn.example.com',base={raw:cdn+'/app.css',origin,method:'GET',type:'stylesheet',approved:[origin,cdn],draftMode:true};
 assert.equal(allowRenderAsset(base),true);
 assert.equal(allowRenderAsset({...base,raw:origin+'/app.css?v=2'}),true);
 for(const x of [{visualAssetsFrozen:true},{type:'script',raw:cdn+'/app.js'},{type:'xhr'},{type:'document'},{method:'POST'},{approved:[origin]},{raw:cdn+'/app.css?token=secret'},{localView:true},{humanAuth:true}])assert.equal(allowRenderAsset({...base,...x}),false);
});

test('reviewed public job bootstrap permits bounded static assets only before edits',()=>{
 const base={raw:origin+'/assets/app.js?build=20261129',origin,method:'GET',type:'script',pageURL:origin+'/jobs/tripleten/98.008/ai-automation-teaching-experts/5E.A6A-69.40C',draftMode:true,dynamicDraft:true,approved:[origin]};
 assert.equal(reviewedDraftBootstrapAsset(base),true);assert.equal(allowRenderAsset(base),true);
 assert.equal(allowRenderAsset({...base,raw:origin+'/assets/style.css?build=17',type:'stylesheet'}),true);
 for(const override of [{visualAssetsFrozen:true},{stagedOffline:true},{handoff:true},{humanAuth:true},{localInteraction:true},{method:'POST'},{type:'document'},{type:'xhr'},{type:'fetch'},{pageURL:origin+'/account/'},{raw:origin+'/assets/app.js?token=secret'},{raw:origin+'/private/app.js?build=1'},{raw:origin+'/assets/app.js?build=https%3A%2F%2Fevil.net'},{raw:'https://evil.net/app.js?build=1'}])assert.equal(allowRenderAsset({...base,...override}),false);
 assert.equal(allowRenderAsset({...base,raw:origin+'/app.js?v=2',visualAssetsFrozen:true}),false);
});

test('observed Comeet career stylesheet accepts only bounded release marker before edits',()=>{
 const base={raw:origin+'/common/css/career.css?rc-315-10',origin,method:'GET',type:'stylesheet',pageURL:origin+'/jobs/tripleten/98.008/ai-automation-teaching-experts/5E.A6A-69.40C',draftMode:true,dynamicDraft:true,approved:[origin]};
 assert.equal(allowRenderAsset(base),true);
 for(const override of [{raw:origin+'/common/css/career.css?rc-315-10&token=secret'},{raw:origin+'/other.css?rc-315-10'},{raw:origin+'/common/css/career.css?rc-315-10#fragment'},{stagedOffline:true},{visualAssetsFrozen:true},{type:'document'},{method:'POST'},{pageURL:origin+'/account/'}])assert.equal(allowRenderAsset({...base,...override}),false);
});

test('reviewed public bundle paths accept release markers without allowing API or token requests',()=>{
 const base={raw:origin+'/common/assets/angular-bundle?rc-315-0',origin,method:'GET',type:'script',pageURL:origin+'/jobs/tripleten/98.008/ai-automation-teaching-experts/5E.A6A-69.40C',draftMode:true,dynamicDraft:true,approved:[origin]};
 assert.equal(allowRenderAsset(base),true);
 assert.equal(allowRenderAsset({...base,raw:origin+'/common/assets/angular-bundle?version=rc-315-0'}),true);
 for(const patch of [{raw:origin+'/api/bundle'},{raw:origin+'/common/assets/private/bundle'},{raw:origin+'/common/assets/bundle?token=abc'},{raw:origin+'/common/assets/bundle?rc-315-0&x=y'},{type:'fetch'},{method:'POST'},{stagedOffline:true},{visualAssetsFrozen:true},{pageURL:origin+'/login'}])assert.equal(allowRenderAsset({...base,...patch}),false);
 assert.equal(reviewedBundleResponseOK(base.raw,'script','application/javascript; charset=UTF-8'),true);
 assert.equal(reviewedBundleResponseOK(base.raw,'script','text/html'),false);
 assert.equal(reviewedBundleResponseOK(base.raw,'script','application/json'),false);
});

test('initial navigation bootstrap remains bound to the reviewed main frame and page',()=>{
 const url=origin+'/jobs/tripleten/98.008/ai-automation-teaching-experts/5E.A6A-69.40C';
 const base={frameURL:'about:blank',pendingURL:url,mainFrame:true,samePage:true};
 assert.equal(bootstrapPageURL(base),url);
 assert.equal(bootstrapPageURL({...base,frameURL:url,pendingURL:''}),url);
 for(const patch of [{mainFrame:false},{samePage:false},{frameURL:origin+'/account/'},{pendingURL:origin+'/account/'},{frameURL:'https://www.comeet.co/account/'},{pendingURL:url+'?token=x'}])assert.equal(bootstrapPageURL({...base,...patch}),'');
});

test('observed AngularJS 1.8.2 and careers scripts load only on reviewed public job page',()=>{
 const base={origin,method:'GET',type:'script',pageURL:origin+'/jobs/tripleten/98.008/ai-automation-teaching-experts/5E.A6A-69.40C',draftMode:true,dynamicDraft:true,approved:[origin]};
 const paths=['/common/careers.js',...['angular','angular-animate','angular-cookies','angular-resource','angular-sanitize','angular-touch'].map(n=>'/common/vendor/1.8.2/'+n+'.min.js'),'/common/vendor/1.8.2/underscore-min.js'];
 for(const path of paths){
  const raw=origin+path+'?rc-315-10';
  assert.equal(allowRenderAsset({...base,raw}),true,path);
  for(const patch of [{raw:raw+'&token=secret'},{raw:raw+'#frag'},{pageURL:origin+'/account/'},{method:'POST'},{type:'xhr'},{stagedOffline:true},{humanAuth:true},{visualAssetsFrozen:true}])assert.equal(allowRenderAsset({...base,raw,...patch}),false);
  assert.equal(reviewedBundleResponseOK(raw,'script','application/javascript; charset=utf-8'),true);
  assert.equal(reviewedBundleResponseOK(raw,'script','text/html'),false);
 }
 assert.equal(allowRenderAsset({...base,raw:origin+'/common/vendor/private.js?rc-315-10'}),false);
});
test('observed Pollination translation endpoint is limited to anonymous script loading on exact login page',()=>{
 const site='https://thepollinationproject.smapply.us';
 const base={raw:site+'/jsi18n/?c=en',origin:site,method:'GET',type:'script',pageURL:site+'/acc/l/',draftMode:true,dynamicDraft:true,approved:[site]};
 assert.equal(allowRenderAsset(base),true);
 assert.equal(bootstrapPageURL({frameURL:'about:blank',pendingURL:base.pageURL,mainFrame:true,samePage:true}),base.pageURL);
 for(const patch of [{raw:site+'/jsi18n/?c=en&token=private'},{raw:site+'/jsi18n/?c=https%3A%2F%2Fexample.com'},{raw:site+'/jsi18n/?c=en&c=es'},{raw:site+'/acc/l/?c=en'},{raw:site+'/jsi18n/?c=en#x'},{pageURL:site+'/account/'},{method:'POST'},{type:'document'},{type:'fetch'},{stagedOffline:true},{humanAuth:true},{visualAssetsFrozen:true}])assert.equal(allowRenderAsset({...base,...patch}),false);
 assert.equal(reviewedBundleResponseOK(base.raw,'script','text/javascript'),true);
 assert.equal(reviewedBundleResponseOK(base.raw,'script','application/json'),false);
});

test('direct reviewed public application reuses careers bootstrap on its own origin',()=>{
 const site='https://www.comeet.co',pageURL=site+'/jobs/98.008/5E.A6A-69.40C/apply';
 const base={raw:site+'/common/vendor/1.8.2/angular.min.js?rc-315-10',origin:site,method:'GET',type:'script',pageURL,draftMode:true,dynamicDraft:true,approved:[site]};
 assert.equal(allowRenderAsset(base),true);
 assert.equal(allowRenderAsset({...base,raw:site+'/common/css/career.css?rc-315-10',type:'stylesheet'}),true);
 for(const patch of [{pageURL:site+'/account/'},{pageURL:pageURL+'?token=x'},{method:'POST'},{type:'document'},{type:'xhr'},{stagedOffline:true},{humanAuth:true},{raw:base.raw+'&token=x'}])assert.equal(allowRenderAsset({...base,...patch}),false);
 assert.equal(reviewedBundleResponseOK(base.raw,'script','text/html'),false);
});

test('anonymous form initialization is bounded to reviewed same-origin GETs before editing',()=>{
 const site='https://www.comeet.co',pageURL=site+'/jobs/98.008/5E.A6A-69.40C/apply';
 const base={raw:site+'/common/questionnaires?version=315',origin:site,method:'GET',type:'xhr',pageURL,dynamicDraft:true};
 assert.equal(anonymousBootstrapRead(base),true);
 assert.equal(anonymousBootstrapRead({...base,type:'script',raw:site+'/common/public-widget.js'}),true);
 for(const patch of [{raw:site+'/common/questionnaires?token=x'},{raw:site+'/common/questionnaires?email=a'},{raw:site+'/common/questionnaires?version=1&version=2'},{raw:site+'/api/submit'},{raw:site+'/auth'},{raw:site+'/api/upload'},{raw:site+'/api/update'},{raw:site+'/common/questionnaires?version=https%3A%2F%2Fother.com'},{raw:'https://other.com/x'},{raw:site+'/common/x#frag'},{method:'POST'},{body:Buffer.from('x')},{type:'document'},{pageURL:site+'/account/'},{dynamicDraft:false},{stagedOffline:true},{visualAssetsFrozen:true},{humanAuth:true},{handoff:true},{localInteraction:true},{authenticatedPreviewBlocked:true}])assert.equal(anonymousBootstrapRead({...base,...patch}),false);
 assert.equal(anonymousBootstrapResponseOK('xhr','application/json; charset=utf-8'),true);
 assert.equal(anonymousBootstrapResponseOK('script','text/javascript'),true);
 assert.equal(anonymousBootstrapResponseOK('script','text/html'),false);
 assert.equal(anonymousBootstrapResponseOK('xhr','application/octet-stream'),false);
});
