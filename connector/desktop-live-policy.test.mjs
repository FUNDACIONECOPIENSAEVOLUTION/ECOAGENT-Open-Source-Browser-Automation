import test from 'node:test';
import assert from 'node:assert/strict';
import {canDraft,validateDraft,findRef,resolveDraftOption,canRenderFirstDraft} from './desktop-live-policy.mjs';
test('draft limits and sensitive fields',()=>{const f={tag:'input',type:'text',label:'Project'};assert.equal(canDraft(f),true);assert.equal(validateDraft(f,'demo'),'demo');for(const x of [{...f,type:'password'},{...f,type:'file'},{...f,label:'API token'},{...f,label:'Passport'},{...f,disabled:true},{...f,readOnly:true},{tag:'button',type:'submit'}])assert.throws(()=>validateDraft(x,'demo'));assert.throws(()=>validateDraft(f,'a'.repeat(2001)))});
test('live references fail closed',()=>{const refs=new Map([['x',{id:1}]]);assert.equal(findRef('a','a',refs,'x').id,1);assert.throws(()=>findRef('old','new',refs,'x'));assert.throws(()=>findRef('a','a',refs,'missing'))});

test('field-specific maxlength is enforced before editing',()=>{const f={tag:'input',type:'text',label:'Project',maxLength:5};assert.equal(validateDraft(f,'12345'),'12345');assert.throws(()=>validateDraft(f,'123456'),/maximum length/);assert.equal(validateDraft({...f,maxLength:null},'123456'),'123456');assert.throws(()=>validateDraft({...f,tag:'textarea',maxLength:0},'a'),/maximum length/);});

test('native select resolves exact normalized labels and rejects ambiguous, disabled or placeholder choices',()=>{
 const options=[{index:0,label:'Choose',value:''},{index:1,label:'  Fundación\u00a0Colombia ',value:'co'},{index:2,label:'Other',value:'other',disabled:true}];
 assert.deepEqual(resolveDraftOption(options,'Fundacio\u0301n Colombia'),{index:1,label:options[1].label,value:'co'});
 for(const v of ['Choose','Other','co','Fundación',''])assert.throws(()=>resolveDraftOption(options,v),/unavailable/);
 assert.throws(()=>resolveDraftOption([...options,{...options[1],index:3,value:'other-co'}],'Fundación Colombia'),/ambiguous/);
 assert.throws(()=>resolveDraftOption(options,'Fundación Colombia',{multiple:true}),/manual review/);
});

test('render-first recovery is limited to untouched anonymous dynamic forms without visible controls',()=>{
 const initial={status:200,rendering:{state:'dependencies_blocked',editableFields:0,fileInputs:0,nativeSubmit:0}};
 const args={dynamicDraft:true,initial};
 assert.equal(canRenderFirstDraft(args),true);
 for(const patch of [{dynamicDraft:false},{localView:true},{stagedOffline:true},{manual:true},{verificationBlocked:true},{initial:{...initial,status:403}},{initial:{...initial,blocked:true}},{initial:{...initial,rendering:{...initial.rendering,editableFields:1}}},{initial:{...initial,rendering:{...initial.rendering,fileInputs:1}}},{initial:{...initial,rendering:{...initial.rendering,nativeSubmit:1}}},{initial:{...initial,rendering:{...initial.rendering,state:'no_visible_controls'}}}])assert.equal(canRenderFirstDraft({...args,...patch}),false);
});

test('modern text editors require an explicit labelled plain editor and reject sensitive or readonly editors',()=>{
 const f={tag:'div',type:'contenteditable',plainEditor:true,label:'Project summary'};
 assert.equal(validateDraft(f,'Plain text'), 'Plain text');
 for(const patch of [{label:''},{label:'Password'},{label:'Passport'},{plainEditor:false},{readOnly:true},{disabled:true},{tag:'iframe'},{type:'password'}])assert.throws(()=>validateDraft({...f,...patch},'text'));
});
