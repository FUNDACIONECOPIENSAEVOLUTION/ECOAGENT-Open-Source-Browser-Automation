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
