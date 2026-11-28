// In-memory, bounded operation metadata. Never retain arguments, page contents or errors.
export function createActivityLog({limit=100,clock=Date.now}={}){
 if(!Number.isInteger(limit)||limit<1||limit>200)throw Error('Invalid activity limit');
 let sequence=0;const entries=[];
 return {start(operation){if(!/^ecoagent_[a-z_]{1,60}$/.test(operation))throw Error('Invalid operation');const entry={id:++sequence,operation,started:clock(),state:'running'};entries.push(entry);if(entries.length>limit)entries.shift();return state=>{if(entry.state!=='running')return;entry.state=['complete','failed','blocked'].includes(state)?state:'failed';entry.duration=Math.max(0,clock()-entry.started)}},list(){return entries.slice().reverse().map(x=>({...x}))}};
}
