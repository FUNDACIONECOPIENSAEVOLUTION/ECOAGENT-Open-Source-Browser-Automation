import test from 'node:test';
import assert from 'node:assert/strict';
import {filePickerPresentation} from './file-picker-presentation.mjs';

test('only a unique visible associated file picker is discoverable',()=>{
 const original=globalThis.getComputedStyle;
 globalThis.getComputedStyle=x=>({display:x.hiddenStyle?'none':'block',visibility:'visible'});
 try{
  const button={tagName:'BUTTON',isConnected:true,disabled:false,innerText:'Drop here or browse',closest:()=>null,getBoundingClientRect:()=>({width:300,height:80}),getAttribute:()=>null,querySelectorAll:()=>[input]};
  const input={tagName:'INPUT',type:'file',isConnected:true,disabled:false,labels:[],closest:()=>button};
  assert.deepEqual(filePickerPresentation(input),{label:'Drop here or browse',kind:'button'});
  button.hiddenStyle=true;assert.equal(filePickerPresentation(input),null);button.hiddenStyle=false;
  input.disabled=true;assert.equal(filePickerPresentation(input),null);input.disabled=false;
  button.querySelectorAll=()=>[input,{}];assert.equal(filePickerPresentation(input),null);
  button.querySelectorAll=()=>[input];button.closest=()=>({});assert.equal(filePickerPresentation(input),null);button.closest=()=>null;
  const label={...button,tagName:'LABEL',control:input,innerText:'Choose document'};
  input.labels=[label];assert.equal(filePickerPresentation(input),null);
  input.closest=()=>null;assert.deepEqual(filePickerPresentation(input),{label:'Choose document',kind:'label'});
  label.control={};assert.equal(filePickerPresentation(input),null);
  input.type='hidden';assert.equal(filePickerPresentation(input),null);
 }finally{if(original===undefined)delete globalThis.getComputedStyle;else globalThis.getComputedStyle=original}
});

test('explicit same-form ARIA upload controller is unique and revalidated',()=>{
 const original=globalThis.getComputedStyle;
 globalThis.getComputedStyle=()=>({display:'block',visibility:'visible'});
 try{
  const form={},other={};
  const input={tagName:'INPUT',id:'cv',type:'file',isConnected:true,disabled:false,labels:[],form,closest:()=>null,getRootNode:()=>root};
  const controller={tagName:'BUTTON',isConnected:true,innerText:'Attach resume',closest:s=>s==='form'?form:null,getBoundingClientRect:()=>({width:100,height:30}),getAttribute:n=>n==='aria-controls'?'cv':null};
  let nodes=[input],controllers=[controller];
  const root={querySelectorAll:s=>s==='[id]'?nodes:controllers};
  assert.deepEqual(filePickerPresentation(input),{label:'Attach resume',kind:'button'});
  controllers=[controller,{...controller}];assert.equal(filePickerPresentation(input),null);
  controllers=[controller];nodes=[input,{id:'cv'}];assert.equal(filePickerPresentation(input),null);
  nodes=[input];controller.closest=s=>s==='form'?other:null;assert.equal(filePickerPresentation(input),null);
  controller.closest=s=>s==='form'?form:null;controller.disabled=true;assert.equal(filePickerPresentation(input),null);
 }finally{if(original===undefined)delete globalThis.getComputedStyle;else globalThis.getComputedStyle=original}
});
