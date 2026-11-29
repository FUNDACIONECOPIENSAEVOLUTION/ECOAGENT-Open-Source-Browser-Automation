// Exact public, non-credential-bearing entry links reviewed from official pages.
// A route grants only anonymous document GET; it cannot authorize an API, POST,
// arbitrary parameter, redirect, private session or an unapproved origin.
const reviewedEntries=Object.freeze([
 'https://www.awesomefoundation.org/en/submissions/new?chapter=conservationandclimate'
]);
export function reviewedEntryURL(raw,approved){
 if(typeof raw!=='string'||raw.length>2048||!Array.isArray(approved))return null;
 try{const u=new URL(raw);if(u.protocol!=='https:'||u.username||u.password||u.hash||!approved.includes(u.origin)||!reviewedEntries.includes(u.href))return null;return u}catch{return null}
}
export function reviewedEntryRequest({raw,approved,origin,method,type,main,body}){
 const u=reviewedEntryURL(raw,approved);
 return !!u&&u.origin===origin&&method==='GET'&&type==='document'&&main===true&&body===null;
}
