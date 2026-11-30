// Classify native button semantics for diagnostics only. Never grants permission to click.
export function buttonRole({tag,type,associatedForm,override,disabled}){
 if(tag!=='button'&&tag!=='input')return null;
 if(disabled)return 'disabled';
 if(!['button','submit','reset','image'].includes(type))return null;
 if(override)return 'form_override';
 if(type==='reset')return 'reset';
 if(type==='button')return 'non_submit';
 return associatedForm?'native_submit':'unassociated_submit_type';
}

const reviewedJobPage='https://www.comeet.com/jobs/tripleten/98.008/ai-automation-teaching-experts/5E.A6A-69.40C';
// A submit-type HTML button without a form is NOT a general click grant.
// Only this observed, exact public form expansion is eligible, offline and
// under the same single-use local approval as an explicit non-submit button.
export function dynamicControlKind(info,pageURL){
 if(!info||info.disabled||info.override||info.connected!==true||!String(info.label||'').trim())return null;
 if(info.role==='option'&&info.inListbox===true&&info.safeOption===true&&['div','li','span'].includes(info.tag))return 'offline_listbox_option';
 if(info.tag!=='button')return null;
 if(info.type==='button')return 'explicit_non_submit';
 if(pageURL===reviewedJobPage&&info.type==='submit'&&info.associatedForm===false&&String(info.label).trim().replace(/\s+/g,' ').toUpperCase()==='APPLY FOR THIS JOB')return 'reviewed_form_expansion';
 return null;
}
