export function createPostPermit(endpoint){let consumed=false;return {consume({url,method,main}){if(consumed||url!==endpoint||method!=='POST'||main!==true)return false;consumed=true;return true},used:()=>consumed}}

// One same-origin read following an observed POST redirect; never repeat POST.
// No query, fragment, credentials, external host or redirect chain.
export function submissionRedirect(location,endpoint,status){
 if(![302,303].includes(status)||typeof location!=='string'||!location.trim())return null;
 try{const from=new URL(endpoint),u=new URL(location,from);if(u.protocol!=='https:'||u.origin!==from.origin||u.username||u.password||u.search||u.hash||u.href===from.href)return null;return u.href}catch{return null}
}
export function createReceiptReadPermit(endpoint,target,status){
 if(submissionRedirect(target,endpoint,status)!==target)throw Error('Unsupported submission redirect');
 let consumed=false;return {consume({url,method,main,previousURL,previousMethod}){if(consumed||url!==target||method!=='GET'||main!==true||previousURL!==endpoint||previousMethod!=='POST')return false;consumed=true;return true},used:()=>consumed}
}
