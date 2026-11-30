import test from 'node:test';import assert from 'node:assert/strict';
import {elementView,sharedView} from './direct-view.mjs';
import {createDirectQueue} from './direct-queue.mjs';
const viewport={width:1280,height:720,scrollY:600};
test('viewport returns bounded coordinates and no arbitrary page fields',()=>{
 assert.deepEqual(sharedView({viewport:{...viewport,url:'secret'},context:['Instructions','x'.repeat(300)],html:'private'}),{viewport,context:['Instructions','x'.repeat(240)]});
 assert.deepEqual(elementView({tag:'input',bounds:{x:1200,y:700,width:100,height:20},value:'secret'},viewport),{});
 assert.deepEqual(elementView({tag:'input',bounds:{x:10,y:20,width:200,height:30},maxLength:40,required:true,value:'secret'},viewport),{required:true,maxLength:40,bounds:{x:10,y:20,width:200,height:30}});
 assert.deepEqual(sharedView({viewport:{width:Infinity,height:0}}),{});
});
test('choice labels are bounded and exclude raw values and selected state',()=>{
 const e=elementView({tag:'select',options:Array.from({length:25},(_,i)=>({label:'Option '+i,value:'private',selected:true,disabled:i===2})),optionsTruncated:true},viewport);
 assert.equal(e.options.length,20);assert.deepEqual(e.options[2],{label:'Option 2',disabled:true});assert.equal(e.optionsTruncated,true);
});
test('shared view feeds existing queue; constraints reject invalid mutations without consuming reference',()=>{
 const q=createDirectQueue(),j=q.enqueue('https://arbitrary.example');
 q.claim(j.id);q.finish(j.id,{status:'completed',results:[{op:'inspect',snapshot:'11111111-1111-4111-8111-111111111111',viewport,context:['Application instructions'],elements:[{id:0,tag:'input',type:'text',label:'Title',maxLength:4,required:true,value:'private',bounds:{x:10,y:20,width:200,height:30}},{id:1,tag:'input',type:'text',label:'Disabled',disabled:true}]}]});
 const view=q.status(j.id).result[0];assert.deepEqual(view.viewport,viewport);assert.deepEqual(view.context,['Application instructions']);assert.equal(view.elements[0].value,undefined);
 assert.throws(()=>q.action({source:j.id,element:0,op:'fill',value:'Too long'}),/length/);
 assert.throws(()=>q.action({source:j.id,element:1,op:'fill',value:'x'}),/editable/);
 assert.equal(q.action({source:j.id,element:0,op:'fill',value:'Test'}).status,'pending');
});
test('unattended structural results cannot add enhanced view metadata',()=>{
 const q=createDirectQueue(),j=q.enqueue('https://example.org');q.claim(j.id);q.finish(j.id,{status:'completed',results:[{op:'inspect',viewport,context:['private'],elements:[{id:0,tag:'input',type:'text',label:'Name',required:true}]}]});
 const r=q.status(j.id).result[0];assert.equal(r.viewport,undefined);assert.equal(r.context,undefined);assert.equal(r.elements[0].required,undefined);
});
