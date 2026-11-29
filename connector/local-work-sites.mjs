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
