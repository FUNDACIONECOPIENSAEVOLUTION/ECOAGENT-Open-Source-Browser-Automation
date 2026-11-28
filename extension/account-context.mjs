// Account binding policy, independent of any AI provider.
// Only a trusted local operator may verify identity. No cookies or credentials.
export function createAccountContext({clock=Date.now}={}){
 const bindings=new Map();
 const validTab=id=>Number.isSafeInteger(id)&&id>=0;
 function exactOrigin(value){const u=new URL(value);if(u.protocol!=='https:'||u.origin!==value)throw Error('Exact HTTPS origin required');return u.origin}
 function identity(value){if(typeof value!=='string'||!value.trim()||value.length>160)throw Error('Invalid account alias');return value}
 return {
  bindLocal({tabId,origin,accountAlias,verified}){
   if(!validTab(tabId)||verified!==true)throw Error('Local account verification required');
   const b={tabId,origin:exactOrigin(origin),accountAlias:identity(accountAlias),verifiedAt:clock()};
   bindings.set(tabId,b);return {...b};
  },
  check({tabId,origin,expectedAlias,observedAlias}){
   const b=bindings.get(tabId);
   if(!b)return {ok:false,reason:'account_selection_required'};
   if(b.origin!==exactOrigin(origin)){bindings.delete(tabId);return {ok:false,reason:'origin_changed'}}
   if(typeof observedAlias!=='string'||!observedAlias||observedAlias!==b.accountAlias){bindings.delete(tabId);return {ok:false,reason:'account_unverified_or_changed'}}
   if(identity(expectedAlias)!==b.accountAlias)return {ok:false,reason:'wrong_account'};
   return {ok:true};
  },
  invalidate(tabId){return bindings.delete(tabId)},
  clear(){bindings.clear()},
  listLocal(){return [...bindings.values()].map(b=>({...b}))}
 };
}
