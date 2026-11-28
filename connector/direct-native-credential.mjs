// Narrow Native Messaging credential adapter. No shell commands or arbitrary paths from messages.
import {createDirectProtectedStore} from './direct-protected-store.mjs';
import {join,isAbsolute} from 'node:path';
const validOrigin=s=>typeof s==='string'&&/^chrome-extension:\/\/[a-p]{32}\/$/.test(s);
const validDevice=d=>d&&typeof d.id==='string'&&/^[a-f0-9-]{36}$/.test(d.id)&&typeof d.secret==='string'&&/^[a-f0-9]{64}$/.test(d.secret);
export function handleNativeCredential(message,{store}){
 if(!message||typeof message!=='object'||Array.isArray(message))throw Error('Invalid message');
 const rows=store.read();
 if(!Array.isArray(rows)||rows.length>1||rows.some(d=>!validDevice(d)))throw Error('Invalid credential store');
 switch(message.op){
 case 'save':
  if(!validDevice(message.device)||rows.length)throw Error('Credential already stored or invalid');
  store.write([{id:message.device.id,secret:message.device.secret}]);return {ok:true};
 case 'load':return {ok:true,device:rows[0]||null};
 case 'forget':store.write([]);return {ok:true};
 default:throw Error('Operation denied');
 }
}
export function createNativeCredentialHandler({origin,base=process.env.LOCALAPPDATA,storeFactory=createDirectProtectedStore}={}){
 if(!validOrigin(origin)||typeof base!=='string'||!isAbsolute(base))throw Error('Native origin or storage unavailable');
 const id=origin.slice(19,-1);
 const store=storeFactory({directory:join(base,'ECOAGENT','chrome-direct',id)});
 return message=>handleNativeCredential(message,{store});
}
