import {readURL} from './desktop-policy.mjs';
export function createPageQueue({limit=80}={}){
 const items=new Map(),denied=new Set();let paused=false,running=false,halt=null;
 function status(){return {limit,paused,running,halt,items:[...items.values()].map(x=>({...x}))}}
 return {status,
 enqueue(urls){if(!Array.isArray(urls)||!urls.length||urls.length>limit)throw Error('Invalid queue size');const unique=[...new Set(urls.map(x=>readURL(x).href))];const fresh=unique.filter(x=>!items.has(x));if(items.size+fresh.length>limit)throw Error('Queue full');for(const url of fresh)items.set(url,{url,state:'pending'});return status()},
 pause(){paused=true;return status()},
 resume(){if(halt)throw Error('Queue requires review');paused=false;return status()},
 clear(){if(running)throw Error('Queue running');items.clear();paused=false;halt=null;/* denied origins remain blocked for this process */return status()},
 async step(read){if(running||paused||halt)return status();const item=[...items.values()].find(x=>x.state==='pending');if(!item)return status();const origin=new URL(item.url).origin;if(denied.has(origin)){item.state='blocked';item.outcome='access_denied';return status()}running=true;item.state='running';try{const p=await read(item.url);item.status=p.status??null;item.outcome=p.outcome??'unknown';if(p.status===401||p.status===403||p.outcome==='access_denied'){denied.add(origin);item.state='blocked';for(const x of items.values())if(x.state==='pending'&&new URL(x.url).origin===origin){x.state='blocked';x.outcome='access_denied'}}else if(p.status===429||p.outcome==='rate_limited'){item.state='blocked';halt='rate_limited'}else{item.state=p.outcome==='ok'?'complete':'failed';item.title=String(p.title??'').slice(0,200);item.text=String(p.text??'').slice(0,3000);if(item.state==='failed')halt='read_failed'}}catch{item.state='failed';item.outcome='read_failed';halt='read_failed'}finally{running=false}return status()}
 };
}
