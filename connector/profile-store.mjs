import {mkdirSync,existsSync,lstatSync} from 'node:fs';
import {resolve} from 'node:path';
import {homedir} from 'node:os';
import {profilePath} from '../privacy.mjs';
import {browserEngineName} from './browser-engine.mjs';
export const profileNames=Object.freeze(['institutional','professional','personal']);
export function createProfileStore({directory=resolve(process.env.LOCALAPPDATA||(process.platform==='win32'?resolve(homedir(),'AppData','Local'):resolve(homedir(),'.local','share')),'ECOAGENT','independent')}={}){
 const active=new Set();
 function path(name,engine){if(!profileNames.includes(name))throw Error('Unknown owned profile');return profilePath(resolve(directory,browserEngineName(engine)),name)}
 return {
  list(){return profileNames.flatMap(name=>['chromium','chrome'].map(engine=>({name,engine,exists:existsSync(path(name,engine)),active:active.has(engine+':'+name)})))},
  acquire(name,engine){
   const target=path(name,engine),key=engine+':'+name;
   if(active.has(key))throw Error('Profile already open');
   for(const dir of [directory,resolve(directory,engine),resolve(directory,engine,'profiles'),target]){
    if(existsSync(dir)&&lstatSync(dir).isSymbolicLink())throw Error('Profile symlink not allowed');
    mkdirSync(dir,{recursive:true,mode:0o700});
   }
   active.add(key);let released=false;
   return {name,engine,directory:target,release(){if(!released){active.delete(key);released=true}}};
  }
 };
}
