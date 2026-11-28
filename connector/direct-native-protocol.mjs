// Chrome Native Messaging: exactly one bounded request, one framed response.
// Chrome's registered native-host manifest must restrict allowed_origins to the installed extension.
import {createNativeCredentialHandler} from './direct-native-credential.mjs';
const max=8192;
export function decodeNativeFrame(buffer){
 if(!Buffer.isBuffer(buffer)||buffer.length<4)throw Error('Incomplete frame');
 const length=buffer.readUInt32LE(0);
 if(length<1||length>max||buffer.length!==length+4)throw Error('Invalid frame');
 return JSON.parse(buffer.subarray(4).toString('utf8'));
}
export function encodeNativeFrame(message){
 const body=Buffer.from(JSON.stringify(message),'utf8');
 if(body.length>max)throw Error('Response too large');
 const header=Buffer.alloc(4);header.writeUInt32LE(body.length);
 return Buffer.concat([header,body]);
}
export async function readNativeFrame(stream){
 let buffer=Buffer.alloc(0);
 for await(const chunk of stream){
  if(buffer.length+chunk.length>max+4)throw Error('Frame too large');
  buffer=Buffer.concat([buffer,chunk]);
  if(buffer.length>=4){
   const size=buffer.readUInt32LE(0);
   if(size<1||size>max||buffer.length>size+4)throw Error('Invalid frame');
   if(buffer.length===size+4)return decodeNativeFrame(buffer);
  }
 }
 throw Error('Incomplete frame');
}
export async function runNativeHost({input=process.stdin,output=process.stdout,origin=process.argv[2],handlerFactory=createNativeCredentialHandler}={}){
 let result;
 try{const request=await readNativeFrame(input);const handle=handlerFactory({origin});result=handle(request)}catch{result={ok:false,error:'Native credential operation denied'}}
 await new Promise((resolve,reject)=>output.write(encodeNativeFrame(result),err=>err?reject(err):resolve()));
}
