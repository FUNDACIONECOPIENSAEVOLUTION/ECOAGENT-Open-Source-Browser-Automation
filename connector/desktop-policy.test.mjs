import test from 'node:test';
import assert from 'node:assert/strict';
import {readURL,requestAllowed,cleanLinks,origins,safeReadRedirect,publicReadRedirect,approvedAssetOrigins,enableDomains,domainCatalog} from './desktop-policy.mjs';
test('approved institutional origins',()=>{for(const origin of origins)assert.equal(readURL(origin+'/').origin,origin)});
test('reject arbitrary hosts and credential-bearing URLs',()=>{for(const u of ['http://www.grants.gov','https://localhost','https://127.0.0.1','https://www.grants.gov.evil.test','https://user@www.grants.gov','https://www.grants.gov/?a=b','https://www.grants.gov/#a','file:///C:/Windows'])assert.throws(()=>readURL(u))});
test('network requests restricted to same origin and read methods',()=>{assert.equal(requestAllowed('https://www.grants.gov/a?x=1','https://www.grants.gov','GET'),true);assert.equal(requestAllowed('https://example.org/','https://www.grants.gov','GET'),false);assert.equal(requestAllowed('https://www.grants.gov/','https://www.grants.gov','POST'),false)});
test('links filtered, deduplicated and capped',()=>{const origin='https://www.grants.gov';assert.deepEqual(cleanLinks([{url:origin+'/a',label:' A '},{url:origin+'/a',label:'duplicate'},{url:'https://example.org/'},{url:origin+'/?token=x'}],origin),[{url:origin+'/a',label:'A'}]);assert.equal(cleanLinks(Array.from({length:100},(_,i)=>({url:origin+'/'+i})),origin).length,80)});

test('read redirects stay within approved origin and never permit writes',()=>{const o='https://www.grants.gov',u=o+'/start';for(const status of [301,302,303,307,308])assert.equal(safeReadRedirect('/next',u,o,status,'GET'),o+'/next');for(const dest of ['https://example.org/','//evil.test/a','/next?token=x','/next#part','https://user@www.grants.gov/a','http://www.grants.gov/a',''])assert.equal(safeReadRedirect(dest,u,o,302,'GET'),null);assert.equal(safeReadRedirect('/next',u,o,302,'POST'),null);assert.equal(safeReadRedirect('/next',u,o,304,'GET'),null)});

test('anonymous main-document redirect follows only safe unseen same-origin destinations',()=>{const o='https://minciencias.gov.co',a=o+'/node/1',b=o+'/convocatorias/test';assert.deepEqual(publicReadRedirect('/convocatorias/test',a,o,301,'GET',[a]),{target:b});for(const dest of ['https://www.minciencias.gov.co/node/1','https://127.0.0.1/','/next?token=x','/next#id'])assert.equal(publicReadRedirect(dest,a,o,302,'GET',[a]).reason,'redirect_policy');assert.equal(publicReadRedirect(a,a,o,302,'GET',[a]).reason,'redirect_loop_or_limit');assert.equal(publicReadRedirect(b,a,o,302,'GET',Array.from({length:5},(_,i)=>o+'/'+i)).reason,'redirect_loop_or_limit');assert.equal(publicReadRedirect(b,a,o,302,'POST',[a]).reason,'redirect_policy')});

test('observed public library origins are opt-in static dependencies, never navigation grants',()=>{const cdn='https://code.jquery.com';assert.equal(domainCatalog().find(x=>x.origin===cdn).purpose,'static-assets');assert.equal(approvedAssetOrigins().includes(cdn),false);assert.throws(()=>readURL(cdn+'/jquery.js'));enableDomains([cdn]);assert.equal(approvedAssetOrigins().includes(cdn),true);assert.equal(origins.includes(cdn),false);assert.throws(()=>readURL(cdn+'/jquery.js'));assert.equal(approvedAssetOrigins().includes('https://www.googletagmanager.com'),false);assert.equal(domainCatalog().find(x=>x.origin==='https://www.comeet.co').enabled,false)});

test('Ecopiensa GitHub Pages is an exact locally enabled public work origin',()=>{const site='https://fundacionecopiensaevolution.github.io';assert.equal(domainCatalog().find(x=>x.origin===site).enabled,false);assert.throws(()=>readURL(site+'/'));enableDomains([site]);assert.equal(readURL(site+'/ecoguia-ecoaldea/').origin,site);for(const url of ['https://other.github.io/','https://fundacionecopiensaevolution.github.io.evil.net/','http://fundacionecopiensaevolution.github.io/'])assert.throws(()=>readURL(url));assert.equal(requestAllowed(site+'/index.html',site,'POST'),false)});


test('newly observed CDN entries remain disabled until local opt-in and never become navigation origins',()=>{
 const cdns=['https://d13mwkvpspjvzo.cloudfront.net','https://netdna.bootstrapcdn.com'];
 for(const origin of cdns){
  assert.deepEqual(domainCatalog().find(r=>r.origin===origin),{origin,enabled:false,purpose:'static-assets'});
  assert.equal(approvedAssetOrigins().includes(origin),false);assert.throws(()=>readURL(origin+'/app.js'));
 }
 enableDomains(cdns);
 for(const origin of cdns){assert.equal(approvedAssetOrigins().includes(origin),true);assert.equal(origins.includes(origin),false);assert.throws(()=>readURL(origin+'/app.js'))}
 assert.equal(approvedAssetOrigins().includes('https://other.cloudfront.net'),false);
});

test('reviewed upload widget assets do not grant navigation or external upload',()=>{const cdn='https://releases.transloadit.com';assert.deepEqual(domainCatalog().find(r=>r.origin===cdn),{origin:cdn,enabled:false,purpose:'static-assets'});assert.equal(approvedAssetOrigins().includes(cdn),false);enableDomains([cdn]);assert.equal(approvedAssetOrigins().includes(cdn),true);assert.equal(origins.includes(cdn),false);assert.throws(()=>readURL(cdn+'/uppy/v5.2.4/uppy.min.css'));assert.equal(requestAllowed(cdn+'/uppy/v5.2.4/uppy.min.css','https://www.awesomefoundation.org','POST'),false);assert.equal(approvedAssetOrigins().includes('https://api2.transloadit.com'),false);});

test('social and professional sites require exact local opt-in without granting writes',()=>{const sites=['https://instructorandradedcc.github.io','https://www.facebook.com','https://www.instagram.com','https://www.linkedin.com'];for(const site of sites){assert.equal(domainCatalog().find(x=>x.origin===site).enabled,false);assert.throws(()=>readURL(site+'/'));}enableDomains(sites);for(const site of sites){assert.equal(readURL(site+'/').origin,site);assert.equal(requestAllowed(site+'/',site,'POST'),false);assert.equal(requestAllowed(site+'/',site,'PUT'),false);assert.throws(()=>readURL(site+'.evil.test/'));assert.throws(()=>readURL(site+'/?token=x'));}assert.throws(()=>readURL('https://m.facebook.com/'));assert.throws(()=>readURL('https://accounts.google.com/'));});
