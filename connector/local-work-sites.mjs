import {versionedStaticAsset} from './dynamic-asset-policy.mjs';
import {randomUUID} from 'node:crypto';
import {isIP} from 'node:net';
import {publicURL,resolvePublic} from './public-network.mjs';
export const maxLocalSites=40;
export function localWorkOrigin(raw){
 if(typeof raw!=='string'||!raw.trim()||raw.length>2048)throw Error('Invalid work site');
 const u=publicURL(raw.trim());
 if(u.port||isIP(u.hostname)||u.hostname.endsWith('.')||!u.hostname.includes('.'))throw Error('Invalid work site');
 return u.origin;
}
export function createLocalWorkSites({verify=resolvePublic,limit=maxLocalSites}={}){
 const sites=new Map();
 function list(){return [...sites].map(([origin,enabled])=>({origin,enabled,purpose:'public-view',local:true}))}
 return {list,has:origin=>sites.has(origin),enabled:origin=>sites.get(origin)===true,
  async add(raw){const origin=localWorkOrigin(raw);if(sites.has(origin))return list();if(sites.size>=limit)throw Error('Work site catalog full');await verify(new URL(origin).hostname);if(sites.size>=limit&&!sites.has(origin))throw Error('Work site catalog full');if(!sites.has(origin))sites.set(origin,false);return list()},
  enable(origin){if(!sites.has(origin))throw Error('Unknown work site');sites.set(origin,true);return list()},
  remove(origin){if(!sites.has(origin))throw Error('Unknown work site');sites.delete(origin);return list()}
 };
}

export const localWorkSites=createLocalWorkSites();

export function createViewRequests({registry,clock=Date.now,ttl=900000}){
 let pending=null;
 const status=()=>{if(pending?.state==='pending'&&clock()>=pending.expires)pending.state='expired';return pending?{...pending}:null};
 return {status,request({origin,description}){
  if(typeof description!=='string'||!description.trim()||description.length>300||localWorkOrigin(origin)!==origin)throw Error('Invalid view request');
  if(['pending','processing'].includes(status()?.state))throw Error('View request already pending');
  pending={id:randomUUID(),origin,description,state:'pending',expires:clock()+ttl};return status();
 },async decide(id,allow){
  if(status()?.state!=='pending'||pending.id!==id||typeof allow!=='boolean')throw Error('Invalid view decision');
  const r=pending;r.state='processing';
  try{if(allow){await registry.add(r.origin);registry.enable(r.origin)}r.state=allow?'approved':'denied';return status()}
  catch(e){r.state='failed';throw e}
 }};
}

export function localWorkRequestAllowed({raw,origin,method,type,body=null,enabled,stagedOffline=false,localInteraction=false}){
 if(!enabled||stagedOffline||localInteraction||body!==null||!['GET','HEAD'].includes(method))return false;
 try{const u=publicURL(raw);return u.origin===origin&&!u.hash&&(!u.search||versionedStaticAsset(raw,origin,method,type))}catch{return false}
}
