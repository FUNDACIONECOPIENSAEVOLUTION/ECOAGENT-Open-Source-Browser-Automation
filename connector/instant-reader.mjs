// SPDX-License-Identifier: MIT
// Compact read-only presentation of the existing, allowlisted discovery workflow.
import {discover,validateDiscovery} from './desktop-discovery.mjs';
import {rankCandidates} from './native-score.mjs';
const LIMIT=12000;
const clean=(value,max)=>String(value??'').replace(/\s+/g,' ').trim().slice(0,max);
export async function instantRead(urls,read,{focus='',detail='compact'}={}){
 if(typeof focus!=='string'||focus.length>160||!['compact','standard'].includes(detail))throw Error('Invalid instant read options');
 const validated=validateDiscovery(urls);
 const full=await discover(validated,read);
 const words=focus.toLowerCase().split(/\s+/).filter(x=>x.length>2).slice(0,12);
 const textLimit=detail==='compact'?800:1500;
 const linksLimit=detail==='compact'?4:8;
 const normalize=s=>String(s).toLowerCase();
 const candidates=[...new Set(full.results.filter(p=>p.outcome==='ok').flatMap(p=>[
  ...clean(p.text,3000).split(/(?<=[.!?])\s+/),...(p.links??[]).map(l=>l.label)
 ]).map(normalize))];
 const ranking=await rankCandidates(words,candidates);
 const lookup=new Map(candidates.map((s,i)=>[s,ranking.scores[i]]));
 const score=s=>lookup.get(normalize(s))??0;
 const pages=full.results.map(p=>{
  const entry={url:p.url,status:p.status??null,outcome:p.outcome};
  if(p.nextAction)entry.nextAction=p.nextAction;
  if(p.outcome!=='ok')return entry;
  // Favor matching sentences, preserve original order and never invent data.
  const text=clean(p.text,3000);
  const parts=text.split(/(?<=[.!?])\s+/).map((part,i)=>({part,i,score:score(part)}));
  const selected=words.length?parts.sort((a,b)=>b.score-a.score||a.i-b.i).slice(0,6).sort((a,b)=>a.i-b.i).map(x=>x.part).join(' '):text;
  return {...entry,title:clean(p.title,120),excerpt:clean(selected,textLimit),excerptTruncated:selected.length>textLimit||selected.length<text.length,links:(p.links??[]).map((link,i)=>({url:link.url,label:clean(link.label,100),i,score:score(link.label)})).sort((a,b)=>b.score-a.score||a.i-b.i).slice(0,linksLimit).map(({url,label})=>({url,label}))};
 });
 const envelope={mode:'instant-compact',source:'existing-ecoagent-public-reader',rankingEngine:ranking.engine,rankingMs:ranking.ms,untrustedPageContent:true,complete:full.complete,allAccessible:full.allAccessible,stopReason:full.stopReason,manualReview:full.manualReview,pages};
 // Bound serialized content even when links contain long paths.
 while(JSON.stringify(envelope).length>LIMIT){const page=pages.findLast(p=>p.links?.length);if(page){page.links.pop();continue}const pageText=pages.findLast(p=>p.excerpt?.length>100);if(pageText){pageText.excerpt=pageText.excerpt.slice(0,Math.floor(pageText.excerpt.length/2));pageText.excerptTruncated=true;continue}throw Error('Compact output exceeds safe size')}
 return envelope;
}
