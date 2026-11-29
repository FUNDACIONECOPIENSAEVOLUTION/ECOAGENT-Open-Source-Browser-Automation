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
