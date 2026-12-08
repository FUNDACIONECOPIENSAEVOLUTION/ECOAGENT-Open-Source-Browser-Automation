// Local CLI only. No network, execution, or automatic disclosure.
import {readdir,open} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {constants} from 'node:fs';
import {homedir} from 'node:os';
import {join} from 'node:path';
const root=join(homedir(),'.ecoblend','reviews');
const args=process.argv.slice(2);
if(args.length!==1 || !/^(list|queue|[a-f0-9]{32})$/.test(args[0])) throw Error('Usage: node scripts/ecoblend-review-inbox.mjs list|queue|ID');
const names=(await readdir(root)).filter(n=>/^[a-f0-9]{32}\.json$/.test(n)).sort();
if(args[0]==='list'){console.log(JSON.stringify({ids:names.slice(0,1000).map(n=>n.slice(0,-5))},null,2));}
async function read(id){
 const fd=await open(join(root,id+'.json'),constants.O_RDONLY|constants.O_NOFOLLOW);
 try{
 const st=await fd.stat();
 if(!st.isFile()||st.size>12000)throw Error('Invalid record');
 const d=JSON.parse(await fd.readFile('utf8'));
 if(d.id!==id||!/^job-[A-Za-z0-9_-]+$/.test(d.project)||!/^\d+$/.test(d.revision)||typeof d.request!=='string'||d.request.length>2000||typeof d.piece!=='string'||d.piece.length>300||d.status!=='pending')throw Error('Invalid or nonpending record');
 return {id,project:d.project,revision:d.revision,piece:d.piece,request:d.request,status:d.status};
 }finally{await fd.close();}
}
if(args[0]==='queue'){
 const groups=new Map(), rejected=[];
 for(const name of names.slice(0,1000)){
  const id=name.slice(0,-5);
  try{
   const d=await read(id);
   const key=createHash('sha256').update(JSON.stringify([d.project,d.revision,d.piece,d.request.trim()])).digest('hex');
   if(groups.has(key))groups.get(key).duplicates.push(id);
   else groups.set(key,{key,id,project:d.project,revision:d.revision,duplicates:[]});
  }catch{rejected.push(id);}
 }
 console.log(JSON.stringify({unique:groups.size,duplicates:[...groups.values()].reduce((n,g)=>n+g.duplicates.length,0),groups:[...groups.values()],rejected},null,2));
}else if(args[0]!=='list')console.log(JSON.stringify(await read(args[0]),null,2));
