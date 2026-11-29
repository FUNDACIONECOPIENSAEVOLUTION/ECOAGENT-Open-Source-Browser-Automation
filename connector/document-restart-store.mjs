import {createCipheriv,createDecipheriv,randomBytes,randomUUID} from 'node:crypto';
import {mkdirSync,openSync,closeSync,fstatSync,readFileSync,writeFileSync,renameSync,unlinkSync} from 'node:fs';
import {join,isAbsolute} from 'node:path';
// Single local runtime writer. Key is held by a separate Windows CurrentUser protected store.
// No plaintext document data is written to disk, and no remote path is accepted.
const magic=Buffer.from('ECO-DOC-1');
const maxBytes=72*1024*1024;
export function createDocumentRestartStore({directory,keyStore}){
 if(typeof directory!=='string'||!isAbsolute(directory)||!keyStore)throw Error('Invalid protected document store');
 const path=join(directory,'vault.enc');
 function key(create=false){
  const rows=keyStore.read();
  if(!Array.isArray(rows))throw Error('Invalid document key');
  if(!rows.length&&create){
   const k=randomBytes(32);
   try{keyStore.write([k.toString('base64')]);return k}catch(e){k.fill(0);throw e}
  }
  if(rows.length!==1||typeof rows[0]!=='string'||!/^[A-Za-z0-9+/]{43}=$/.test(rows[0]))throw Error('Invalid document key');
  const k=Buffer.from(rows[0],'base64');if(k.length!==32||k.toString('base64')!==rows[0]){k.fill(0);throw Error('Invalid document key')}
  return k;
 }
 return {
  read(){
   let fd;
   try{fd=openSync(path,'r')}catch(e){if(e.code==='ENOENT')return [];throw Error('Protected document read failed')}
   let data;
   try{const st=fstatSync(fd);if(!st.isFile()||st.size<magic.length+28||st.size>maxBytes)throw Error('Invalid document store size');data=readFileSync(fd)}finally{closeSync(fd)}
   if(data.length>maxBytes||!data.subarray(0,magic.length).equals(magic))throw Error('Invalid document store');
   const k=key();let plain;
   try{
    const offset=magic.length, decipher=createDecipheriv('aes-256-gcm',k,data.subarray(offset,offset+12));
    decipher.setAAD(magic);decipher.setAuthTag(data.subarray(offset+12,offset+28));
    plain=Buffer.concat([decipher.update(data.subarray(offset+28)),decipher.final()]);
    return JSON.parse(plain.toString('utf8'));
   }finally{k.fill(0);plain?.fill(0)}
  },
  write(rows){
   if(!Array.isArray(rows))throw Error('Invalid document records');
   const plain=Buffer.from(JSON.stringify(rows),'utf8');
   if(plain.length>maxBytes-magic.length-28){plain.fill(0);throw Error('Protected document capacity exceeded')}
   let k,temp;
   try{
    k=key(true);const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',k,iv);cipher.setAAD(magic);
    const body=Buffer.concat([cipher.update(plain),cipher.final()]);
    const encrypted=Buffer.concat([magic,iv,cipher.getAuthTag(),body]);
    mkdirSync(directory,{recursive:true});temp=join(directory,'vault-'+randomUUID()+'.tmp');
    writeFileSync(temp,encrypted,{flag:'wx',mode:0o600,flush:true});renameSync(temp,path);
   }finally{plain.fill(0);k?.fill(0);if(temp)try{unlinkSync(temp)}catch(e){if(e.code!=='ENOENT')throw e}}
  }
 };
}
