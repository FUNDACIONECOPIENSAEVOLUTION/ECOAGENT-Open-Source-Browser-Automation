import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewNativeFields} from './form-review.mjs';
import {draftReadiness} from './human-verification.mjs';
const form={},root={};
function field({type='radio',name='choice',owner=form,tree=root,checked=false,required=true,disabled=false,valid=true}={}){
 return {type,name,form:owner,checked,required,labels:[],matches:q=>q===':disabled'&&disabled,getRootNode:()=>tree,getClientRects:()=>[{}],getAttribute:()=>null,validity:{valid}};
}
test('one selected option completes all required radios in its own group',()=>{
 const fields=reviewNativeFields([field(),field({checked:true}),field()]);
 assert.equal(fields.length,3);assert.ok(fields.every(f=>f.filled));
 assert.equal(draftReadiness(fields).ready,true);
});
test('unselected, disabled, unrelated or unnamed radios cannot satisfy the question',()=>{
 for(const other of [field(),field({checked:true,disabled:true}),field({checked:true,name:'other'}),field({checked:true,owner:{}}),field({checked:true,tree:{}})]){
  const result=reviewNativeFields([field(),other]);
  assert.equal(result[0].filled,false);
  assert.equal(draftReadiness(result).ready,false);
 }
 assert.equal(reviewNativeFields([field({name:''}),field({name:'',checked:true})])[0].filled,false);
});
test('checkboxes remain independent and native validity is preserved',()=>{
 const result=reviewNativeFields([field({type:'checkbox'}),field({type:'checkbox',checked:true}),field({checked:true,valid:false})]);
 assert.deepEqual(result.map(f=>[f.filled,f.valid]),[[false,true],[true,true],[true,false]]);
 assert.equal(draftReadiness(result).ready,false);
});
