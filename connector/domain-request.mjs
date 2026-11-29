import {randomUUID} from 'node:crypto';
// A request is not an authorization; only the local operator decides.
export function createDomainRequest({catalog,enable,clock=Date.now,ttl=900000}){
 let current=null;
 function list(){if(current?.state==='pending'&&clock()>=current.expires)current.state='expired';return current?{...current,origins:[...current.origins]}:null}
 return {list,request({description,origins}){
  if(typeof description!=='string'||!description.trim()||description.length>300||!Array.isArray(origins)||!origins.length||origins.length>10||new Set(origins).size!==origins.length)throw Error('Invalid domain request');
  const allowed=new Set(catalog().map(x=>x.origin));
  if(origins.some(x=>!allowed.has(x)))throw Error('Site not in reviewed catalog');
  if(list()?.state==='pending')throw Error('Domain request already pending');
  current={id:randomUUID(),description,origins:[...origins],state:'pending',expires:clock()+ttl};return list();
 },decideLocal(id,allow){if(list()?.state!=='pending'||current.id!==id||typeof allow!=='boolean')throw Error('Invalid domain request decision');if(allow)enable(current.origins);current.state=allow?'approved':'denied';return list()}};
}
