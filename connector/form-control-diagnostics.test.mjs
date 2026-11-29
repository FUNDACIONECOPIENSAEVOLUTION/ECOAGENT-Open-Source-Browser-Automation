import test from 'node:test';
import assert from 'node:assert/strict';
import {buttonRole} from './form-control-diagnostics.mjs';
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
