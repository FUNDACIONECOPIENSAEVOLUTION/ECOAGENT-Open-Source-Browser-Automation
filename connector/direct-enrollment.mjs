import {randomBytes,createHash,timingSafeEqual} from 'node:crypto';
const validOrigin=x=>typeof x==='string'&&/^chrome-extension:\/\/[a-p]{32}$/.test(x);
const digest=x=>createHash('sha256').update(x).digest();
export function createDirectEnrollment({devices,clock=Date.now,ttl=120000}={}){
 if(!devices||typeof devices.enroll!=='function')throw Error('Registry required');
 let permit=null;
 return {
  issue(origin){
   if(!validOrigin(origin))throw Error('Invalid extension origin');
   const code=randomBytes(32).toString('hex');
   permit={origin,hash:digest(code),expires:clock()+ttl};
   return {code,expires:permit.expires};
  },
  consume(origin,code){
   if(!permit||clock()>=permit.expires||origin!==permit.origin||typeof code!=='string'||! /^[a-f0-9]{64}$/.test(code)||!timingSafeEqual(permit.hash,digest(code)))throw Error('Enrollment denied');
   permit=null;
   return devices.enroll(origin);
  },
  cancel(){permit=null}
 };
}
