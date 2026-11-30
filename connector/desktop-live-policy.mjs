import {sensitiveField} from '../privacy.mjs';
export function canDraft(f){return !!f&&!f.disabled&&!f.readOnly&&!sensitiveField(f)&&!/(?:credit|card.number|bank.account|social.security|document.number|identificaci|c[eé]dula|passport|pasaporte|tax.id)/i.test([f.name,f.label,f.autocomplete].join(' '))&&((f.tag==='input'&&['text','email','tel','url','number'].includes(f.type))||f.tag==='textarea'||f.tag==='select'||(f.type==='contenteditable'&&f.plainEditor===true&&typeof f.label==='string'&&!!f.label.trim()&&['div','span','p'].includes(f.tag)))}
export function validateDraft(f,value){if(!canDraft(f)||typeof value!=='string'||value.length>2000)throw new StaleReferenceError('Field not approved for draft');if(['input','textarea'].includes(f.tag)&&Number.isInteger(f.maxLength)&&f.maxLength>=0&&value.length>f.maxLength)throw new StaleReferenceError('Field value exceeds maximum length');return value}
export class StaleReferenceError extends Error {}
export function findRef(snapshot,expected,refs,id){if(snapshot!==expected||!refs.has(id))throw new StaleReferenceError('Stale or unknown element reference');return refs.get(id)}

// Native selects on public forms: match an exact human-visible label after
// Unicode/whitespace normalization, not a guessed internal option value.
export function normalizedOptionLabel(value){return String(value??'').normalize('NFC').replace(/\s+/g,' ').trim()}
export function resolveDraftOption(options,requested,{multiple=false}={}){
 if(multiple||!Array.isArray(options)||options.length>1000)throw new StaleReferenceError('Select requires manual review');
 const label=normalizedOptionLabel(requested);
 if(!label)throw new StaleReferenceError('Select option unavailable');
 const matches=options.filter(o=>normalizedOptionLabel(o.label)===label);
 if(matches.length>1)throw new StaleReferenceError('Select option ambiguous');
 if(matches.length!==1||matches[0].disabled||!Number.isInteger(matches[0].index)||typeof matches[0].value!=='string'||!matches[0].value)throw new StaleReferenceError('Select option unavailable');
 return {index:matches[0].index,label:matches[0].label,value:matches[0].value};
}

// Reuse the existing anonymous read renderer only when an untouched public
// dynamic form failed to initialize. Never retry authentication, CAPTCHA,
// access-denied pages, edits or a submission.
export function canRenderFirstDraft({dynamicDraft=false,localView=false,stagedOffline=false,manual=false,verificationBlocked=false,initial}={}){
 const r=initial?.rendering;
 return dynamicDraft&&!localView&&!stagedOffline&&!manual&&!verificationBlocked&&initial?.status===200&&!initial.blocked&&r?.state==='dependencies_blocked'&&r.editableFields===0&&r.fileInputs===0&&r.nativeSubmit===0;
}
