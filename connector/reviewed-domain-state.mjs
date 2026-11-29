// Restore only previously locally approved entries in the current reviewed catalog.
// Never restore pending decisions, browser sessions, credentials or submission grants.
export function createReviewedDomainState({catalog,enable,disable,store=null}){
 let status=store?'ready':'temporary';
 const valid=list=>Array.isArray(list)&&list.length<=catalog().length&&new Set(list).size===list.length&&list.every(x=>typeof x==='string'&&catalog().some(r=>r.origin===x));
 if(store){try{const rows=store.read();if(!valid(rows))throw Error('Invalid stored domain approvals');if(rows.length)enable(rows)}catch{status='restore_failed'}}
 return {
  status:()=>status,
  approve(list){
   if(!valid(list)||!list.length)throw Error('Site not in reviewed catalog');
   const combined=[...new Set([...catalog().filter(r=>r.enabled).map(r=>r.origin),...list])];
   if(store){store.write(combined);status='ready'}
   return enable(list);
  },
  revoke(list){
   if(typeof disable!=='function'||!valid(list)||!list.length)throw Error('Site not in reviewed catalog');
   const remaining=catalog().filter(r=>r.enabled&&!list.includes(r.origin)).map(r=>r.origin);
   if(store){store.write(remaining);status='ready'}
   return disable(list);
  }
 };
}
