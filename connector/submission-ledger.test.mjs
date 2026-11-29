import test from 'node:test';import assert from 'node:assert/strict';import {createSubmissionLedger} from './submission-ledger.mjs';
test('same endpoint and digest cannot be automatically retried across sessions',()=>{const l=createSubmissionLedger(),p={action:'https://example.org/submit',digest:'abc',demo:false,session:'one'};const e=l.reserve(p);const r=l.record(e.id,{attempted:true,httpStatus:null});assert.equal(r.state,'uncertain');assert.throws(()=>l.reserve({...p,session:'two'}));assert.equal(l.list()[0].confirmed,false);assert.equal(l.list()[0].submitted,false);assert.equal(l.list()[0].digest,undefined)});
test('HTTP 200 is not confirmation and ledger capacity fails closed',()=>{const l=createSubmissionLedger({limit:1});const e=l.reserve({action:'https://example.org/submit',digest:'abc',demo:true});assert.equal(l.record(e.id,{attempted:true,httpStatus:200}).state,'response_received');assert.equal(l.list()[0].confirmed,false);assert.throws(()=>l.reserve({action:'https://example.org/other',digest:'def',demo:true}))});

import {mkdtempSync,rmSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';
test('persistent reservation blocks repeat after restart and preserves uncertain result',()=>{const directory=mkdtempSync(join(tmpdir(),'ecoagent-ledger-'));try{const p={action:'https://example.org/submit',digest:'abc',demo:false};const a=createSubmissionLedger({directory});const e=a.reserve(p);const b=createSubmissionLedger({directory});assert.throws(()=>b.reserve(p));assert.equal(b.list()[0].state,'reserved');a.record(e.id,{attempted:true,httpStatus:null});const c=createSubmissionLedger({directory});assert.equal(c.list()[0].state,'uncertain');assert.throws(()=>c.reserve(p));assert.equal(c.list()[0].confirmed,false)}finally{rmSync(directory,{recursive:true,force:true})}});

test('rotated CSRF digest cannot duplicate an otherwise identical application, including restart',()=>{
 const directory=mkdtempSync(join(tmpdir(),'ecoagent-stable-ledger-'));
 try{const p={action:'https://example.org/submit',digest:'csrf-original',dedupeDigest:'stable',demo:false};
 const l=createSubmissionLedger({directory});const e=l.reserve(p);l.record(e.id,{attempted:true,httpStatus:303});
 assert.throws(()=>l.reserve({...p,digest:'csrf-rotated'}));
 const restarted=createSubmissionLedger({directory});assert.throws(()=>restarted.reserve({...p,digest:'csrf-rotated'}));
 assert.doesNotThrow(()=>restarted.reserve({...p,digest:'another-application',dedupeDigest:'different'}));
 }finally{rmSync(directory,{recursive:true,force:true})}
});
test('a new plan cannot repeat a legacy exact persisted reservation',()=>{
 const directory=mkdtempSync(join(tmpdir(),'ecoagent-legacy-ledger-'));
 try{const p={action:'https://example.org/submit',digest:'old-exact',demo:false};createSubmissionLedger({directory}).reserve(p);assert.throws(()=>createSubmissionLedger({directory}).reserve({...p,dedupeDigest:'new-fingerprint'}))}finally{rmSync(directory,{recursive:true,force:true})}
});

test('payload mismatch does not count as external attempt and safe redirected receipt status persists',()=>{
 const l=createSubmissionLedger();
 const a=l.reserve({action:'https://example.org/submit',digest:'one',demo:false});
 const blocked=l.record(a.id,{attempted:false,httpStatus:null,blockedReason:'submission_payload_mismatch'});
 assert.equal(blocked.attempted,false);assert.equal(blocked.state,'not_observed');assert.equal(blocked.blockedReason,'submission_payload_mismatch');
 const b=l.reserve({action:'https://example.org/submit',digest:'two',demo:false});
 const received=l.record(b.id,{attempted:true,httpStatus:303,responseURL:'https://example.org/thanks',responseStatus:200});
 assert.equal(received.httpStatus,303);assert.equal(received.responseStatus,200);assert.equal(received.submitted,false);
 const c=l.reserve({action:'https://example.org/submit',digest:'three',demo:false});
 assert.equal(l.record(c.id,{attempted:true,httpStatus:303,responseURL:'https://other.example.org/thanks',responseStatus:200}).responseURL,undefined);
});
