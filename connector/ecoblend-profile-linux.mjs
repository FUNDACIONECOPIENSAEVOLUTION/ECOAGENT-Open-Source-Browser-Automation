// Stable random installation ID, never a serial number or an authentication secret.
import {randomBytes} from 'node:crypto';
import {homedir} from 'node:os';
import {join} from 'node:path';
import {lstat,mkdir,writeFile,link,unlink} from 'node:fs/promises';
import {safeRead} from './ecoblend-shared-review-linux.mjs';

export async function installation(root=join(homedir(),'.local/state/ecoblend')){
 if(process.platform!=='linux')throw Error('Linux only');
 await mkdir(root,{mode:0o700,recursive:true});
 const dir=await lstat(root);
 if(!dir.isDirectory()||dir.uid!==process.getuid())throw Error('Invalid local state');
 const path=join(root,'linux-id');
 const id='linux-'+randomBytes(16).toString('hex');
 const tmp=join(root,'.'+id);
 try{await lstat(path)}catch(e){
  if(e.code!=='ENOENT')throw e;
  await writeFile(tmp,id,{mode:0o600,flag:'wx'});
  try{await link(tmp,path)}catch(err){if(err.code!=='EEXIST')throw err}
  finally{await unlink(tmp)}
 }
 const value=(await safeRead(path,38)).toString('utf8');
 if(!/^linux-[a-f0-9]{32}$/.test(value))throw Error('Invalid installation identity');
 return value;
}
