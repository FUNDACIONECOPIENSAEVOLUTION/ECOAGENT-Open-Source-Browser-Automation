import test from 'node:test';
import assert from 'node:assert/strict';
import {buttonRole,dynamicControlKind} from './form-control-diagnostics.mjs';
test('classify default submit-type button without treating absence of a form as permission',()=>{
 const b={tag:'button',type:'submit'};
 assert.equal(buttonRole({...b,associatedForm:true}),'native_submit');
 assert.equal(buttonRole({...b,associatedForm:false}),'unassociated_submit_type');
 assert.equal(buttonRole({...b,override:true}),'form_override');
 assert.equal(buttonRole({...b,disabled:true}),'disabled');
 assert.equal(buttonRole({...b,type:'button'}),'non_submit');
 assert.equal(buttonRole({...b,type:'reset'}),'reset');
 assert.equal(buttonRole({tag:'input',type:'text'}),null);
 assert.equal(buttonRole({tag:'input',type:'image',associatedForm:true}),'native_submit');
});

test('reviewed Angular application expansion is exact and never permits a form-associated submit',()=>{
 const page='https://www.comeet.com/jobs/tripleten/98.008/ai-automation-teaching-experts/5E.A6A-69.40C';
 const info={tag:'button',type:'submit',label:'APPLY FOR THIS JOB',associatedForm:false,override:false,disabled:false,connected:true};
 assert.equal(dynamicControlKind(info,page),'reviewed_form_expansion');
 for(const patch of [{associatedForm:true},{override:true},{disabled:true},{connected:false},{tag:'input'},{label:'SUBMIT APPLICATION'},{type:'reset'}])assert.equal(dynamicControlKind({...info,...patch},page),null);
 for(const url of [page+'?x=1',page+'#apply','https://www.comeet.co/jobs/98.008/5E.A6A-69.40C/apply','https://www.comeet.com/account/'])assert.equal(dynamicControlKind(info,url),null);
 assert.equal(dynamicControlKind({...info,type:'button'},page),'explicit_non_submit');
});

test('visible ARIA listbox options are local non-submission controls only',()=>{
 const info={tag:'div',role:'option',inListbox:true,safeOption:true,connected:true,label:'Colombia'};
 assert.equal(dynamicControlKind(info,'https://example.org/form'),'offline_listbox_option');
 for(const patch of [{tag:'a'},{tag:'input'},{inListbox:false},{safeOption:false},{role:'menuitem'},{disabled:true},{override:true},{connected:false},{label:''}])assert.equal(dynamicControlKind({...info,...patch},'https://example.org/form'),null);
});
