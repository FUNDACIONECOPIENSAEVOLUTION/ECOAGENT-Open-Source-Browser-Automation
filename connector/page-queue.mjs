import {readURL} from './desktop-policy.mjs';
import {resourceCapacity} from './mission-scheduler.mjs';
export function createPageQueue({limit=80,capacity=()=>resourceCapacity({requested:1}),clock=Date.now}={}){
 const items=new Map(),denied=new Set();let paused=false,running=false,halt=null,batching=false;
 function status(){return {limit,paused,running:running||batching,halt,items:[...items.values()].map(x=>({...x}))}}
 const api={status,
 enqueue(urls){if(!Array.isArray(urls)||!urls.length||urls.length>limit)throw Error('Invalid queue size');const unique=[...new Set(urls.map(x=>readURL(x).href))];const fresh=unique.filter(x=>!items.has(x));if(items.size+fresh.length>limit)throw Error('Queue full');for(const url of fresh)items.set(url,{url,state:'pending'});return status()},
 pause(){paused=true;return status()},
 resume(){if(halt)throw Error('Queue requires review');paused=false;return status()},
 clear(){if(running||batching)throw Error('Queue running');items.clear();paused=false;halt=null;/* denied origins remain blocked for this process */return status()},
 async step(read){if(running||paused||halt)return status();const item=[...items.values()].find(x=>x.state==='pending');if(!item)return status();const origin=new URL(item.url).origin;if(denied.has(origin)){item.state='blocked';item.outcome='access_denied';return status()}running=true;item.state='running';try{const p=await read(item.url);item.status=p.status??null;item.outcome=p.outcome??'unknown';if(p.status===401||p.status===403||p.outcome==='access_denied'){denied.add(origin);item.state='blocked';for(const x of items.values())if(x.state==='pending'&&new URL(x.url).origin===origin){x.state='blocked';x.outcome='access_denied'}}else if(p.outcome==='policy_block'){item.state='blocked';item.reason=String(p.reason||'redirect_policy').slice(0,80)}else if(p.status===429||p.outcome==='rate_limited'){item.state='blocked';halt='rate_limited'}else{item.state=p.outcome==='ok'?'complete':'failed';item.title=String(p.title??'').slice(0,200);item.text=String(p.text??'').slice(0,3000);if(item.state==='failed')halt='read_failed'}}catch{item.state='failed';item.outcome='read_failed';halt='read_failed'}finally{running=false}return status()}
 ,async run(read,count=5){if(!Number.isSafeInteger(count)||count<1||count>5)throw Error('Batch must contain 1 to 5 reads');if(running||batching||paused||halt)return status();batching=true;let processed=0;let deferred=null;const deadline=clock()+40000;try{while(processed<count&&!paused&&!halt&&[...items.values()].some(x=>x.state==='pending')){if(clock()>=deadline){deferred='time_budget';break}if(capacity()<1){deferred='resources';break}await api.step(read);processed++}}finally{batching=false}return {...status(),processed,deferred}}
 };return api;
}
