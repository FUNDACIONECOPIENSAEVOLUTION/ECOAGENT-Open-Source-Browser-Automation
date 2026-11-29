import {sensitiveField} from '../privacy.mjs';
export function canDraft(f){return !!f&&!f.disabled&&!f.readOnly&&!sensitiveField(f)&&!/(?:credit|card.number|bank.account|social.security|document.number|identificaci|c[eé]dula|passport|pasaporte|tax.id)/i.test([f.name,f.label,f.autocomplete].join(' '))&&((f.tag==='input'&&['text','email','tel','url','number'].includes(f.type))||f.tag==='textarea'||f.tag==='select')}
export function validateDraft(f,value){if(!canDraft(f)||typeof value!=='string'||value.length>2000)throw Error('Field not approved for draft');if(['input','textarea'].includes(f.tag)&&Number.isInteger(f.maxLength)&&f.maxLength>=0&&value.length>f.maxLength)throw Error('Field value exceeds maximum length');return value}
export class StaleReferenceError extends Error {}
export function findRef(snapshot,expected,refs,id){if(snapshot!==expected||!refs.has(id))throw new StaleReferenceError('Stale or unknown element reference');return refs.get(id)}
