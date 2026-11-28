import {spawnSync} from 'node:child_process';
import {mkdirSync,readFileSync,writeFileSync,renameSync,unlinkSync} from 'node:fs';
import {join,isAbsolute} from 'node:path';
import {randomUUID} from 'node:crypto';
// DPAPI CurrentUser. Data is supplied via stdin, never command-line arguments.
// This adapter is for the single local engine writer, not concurrent processes.
const scripts={
 protect:"$ErrorActionPreference='Stop'; Add-Type -AssemblyName System.Security; $s=[Console]::In.ReadToEnd(); $b=[Text.Encoding]::UTF8.GetBytes($s); [Console]::Write([Convert]::ToBase64String([Security.Cryptography.ProtectedData]::Protect($b,$null,[Security.Cryptography.DataProtectionScope]::CurrentUser)))",
 unprotect:"$ErrorActionPreference='Stop'; Add-Type -AssemblyName System.Security; $b=[Convert]::FromBase64String([Console]::In.ReadToEnd()); [Console]::Write([Text.Encoding]::UTF8.GetString([Security.Cryptography.ProtectedData]::Unprotect($b,$null,[Security.Cryptography.DataProtectionScope]::CurrentUser)))"
};
function dpapi(mode,input){
 if(process.platform!=='win32'||!process.env.SystemRoot||!isAbsolute(process.env.SystemRoot))throw Error('Windows protected storage unavailable');
 const exe=join(process.env.SystemRoot,'System32','WindowsPowerShell','v1.0','powershell.exe');
 const p=spawnSync(exe,['-NoProfile','-NonInteractive','-Command',scripts[mode]],{input,encoding:'utf8',windowsHide:true,timeout:15000,maxBuffer:131072});
 if(p.error||p.status!==0||!p.stdout)throw Error('Windows protected storage operation failed');
 return p.stdout;
}
export function createDirectProtectedStore({directory,transform=dpapi}={}){
 if(typeof directory!=='string'||!isAbsolute(directory))throw Error('Absolute protected directory required');
 const file=join(directory,'direct-devices.dpapi');
 return {
  read(){
   let encrypted;
   try{encrypted=readFileSync(file,'utf8')}catch(e){if(e.code==='ENOENT')return [];throw Error('Protected registry read failed')}
   if(!encrypted||encrypted.length>131072||! /^[A-Za-z0-9+/]+={0,2}$/.test(encrypted))throw Error('Invalid protected registry');
   try{return JSON.parse(transform('unprotect',encrypted))}catch{throw Error('Protected registry cannot be decrypted')}
  },
  write(rows){
   const data=JSON.stringify(rows);if(!Array.isArray(rows)||Buffer.byteLength(data)>32768)throw Error('Invalid registry write');
   const encrypted=transform('protect',data);
   if(typeof encrypted!=='string'||!encrypted||encrypted.length>131072||! /^[A-Za-z0-9+/]+={0,2}$/.test(encrypted))throw Error('Invalid protected output');
   mkdirSync(directory,{recursive:true});
   const temp=join(directory,'direct-devices-'+randomUUID()+'.tmp');
   try{writeFileSync(temp,encrypted,{flag:'wx',mode:0o600,flush:true});renameSync(temp,file)}finally{try{unlinkSync(temp)}catch(e){if(e.code!=='ENOENT')throw e}}
  }
 };
}
