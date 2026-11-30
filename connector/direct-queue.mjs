import {randomUUID,randomBytes,timingSafeEqual} from 'node:crypto';
import {readURL} from './desktop-policy.mjs';
import {elementView,sharedView} from './direct-view.mjs';
import {validateJob} from '../bridge-protocol.mjs';
import {allowedOrigins} from '../extension/background-policy.mjs';
const uuid=x=>typeof x==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(x);
const editable=e=>['input','textarea','select'].includes(e.tag)&&['text','email','tel','url','number','search','date','textarea','select-one'].includes(e.type);
const clickAllowed=e=>e.tag==='a'||(e.tag==='button'&&e.type==='button');
const sensitiveLabel=x=>/password|passwd|contrase|otp|secret|token|verification|security.code|c[oó]digo de verificaci[oó]n|payment|pay now|purchase|checkout|submit|send|publish|delete|remove|enviar|publicar|eliminar|pagar|comprar/i.test(x);
function externalOrigin(e){try{if(e.tag!=='a'||typeof e.externalOrigin!=='string')return {};const u=new URL(e.externalOrigin);if(u.origin!==e.externalOrigin||u.protocol!=='https:'||u.port||!['drive.google.com','docs.google.com','forms.gle'].includes(u.hostname))return {};return {externalOrigin:u.origin}}catch{return {}}}
function safeLink(e,origin){try{if(e.tag!=='a'||typeof e.url!=='string'||e.url.length>2048)return {};const u=readURL(e.url);return u.origin===origin?{url:u.href}:{}}catch{return {}}}
// Read-only first integration. A local operator chooses the active tab and whether to share labels.
export function createDirectQueue({clock=Date.now,ttl=300000,limit=20}={}){
 const jobs=new Map(),expired=new Map();let lastPoll=null;const key=randomBytes(32).toString('hex');
 function clean(){const now=clock();for(const [id,j] of jobs)if(now>=j.expires){if(['pending','running'].includes(j.status)){expired.set(id,{id,origin:j.origin,operation:j.steps[0].op,status:'expired',expires:j.expires,result:null,diagnostic:{reason:j.status==='running'?'execution_unconfirmed':'not_claimed',requestedAt:j.requestedAt,claimedAt:j.claimedAt??null,priorReason:diagnostic(j).reason,automaticRetry:false}})}jobs.delete(id)}for(const [id,j] of expired)if(now>=j.expires+900000)expired.delete(id);while(expired.size>100)expired.delete(expired.keys().next().value)}
 function diagnostic(j){
  const p=lastPoll, fresh=p&&clock()-p.at<=90000;
  let reason='awaiting_extension';
  if(j.status==='pending'){
   if(['fill','click','toggle'].includes(j.steps[0].op))reason='awaiting_local_action_review';
   else if(!allowedOrigins.includes(j.origin))reason='outside_automatic_scope';
   else if(fresh){
    if(!p.scope)reason='local_scope_unreported';
    else if(j.steps[0].op==='inspect'&&(!p.inspectPublic||p.scope!==j.origin))reason='inspection_scope_mismatch';
    else if(j.steps[0].op==='scroll'&&(p.scope!==j.origin||!p.visible))reason='waiting_visible_authorized_tab';
    else if(j.steps[0].op==='open'&&p.scope!==j.origin&&!(p.multiOrigin&&p.backgroundOpen))reason='open_scope_mismatch';
    else reason='waiting_claim';
   }
  }else if(j.status==='running')reason='execution_unconfirmed';else if(j.status==='completed')reason='executor_reported_completion';else reason=j.status;
  return {reason,requestedAt:j.requestedAt,claimedAt:j.claimedAt??null,finishedAt:j.finishedAt??null,lastExtensionPoll:p?.at??null,extensionVersion:p?.version??null,pollFresh:!!fresh,automaticRetry:false};
 }
 function observePoll(report){
  const v=typeof report?.version==='string'&&/^\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(report.version)?report.version:null;
  const scope=allowedOrigins.includes(report?.scope)?report.scope:null;
  lastPoll={at:clock(),version:v,scope,inspectPublic:report?.inspectPublic===true,backgroundOpen:report?.backgroundOpen===true,multiOrigin:report?.multiOrigin===true,visible:report?.visible===true};
 }
 function get(id){clean();const j=jobs.get(id);if(!j)throw Error('Job unavailable');return j}
 function summary(j){return {id:j.id,origin:j.origin,status:j.status,expires:j.expires,result:j.result??null,diagnostic:diagnostic(j)}}
 return {
  operatorKey:()=>key,observePoll,
  health(){clean();const p=lastPoll;const fresh=!!p&&clock()-p.at<=90000;return {pollState:!p?'not_observed':fresh?'recent':'stale',lastPollAt:p?.at??null,extensionVersion:p?.version??null,workScope:p?.scope??null,inspectPublic:p?.inspectPublic??false,backgroundOpen:p?.backgroundOpen??false,multiOrigin:p?.multiOrigin??false,visible:p?.visible??false,pending:[...jobs.values()].filter(j=>j.status==='pending').length,running:[...jobs.values()].filter(j=>j.status==='running').length,expired:expired.size};},
  authenticate(value){const a=Buffer.from(typeof value==='string'?value:''),b=Buffer.from('Bearer '+key);return a.length===b.length&&timingSafeEqual(a,b)},
  enqueue(origin,direction){clean();const v=validateJob({origin,steps:[{op:'inspect'}]});if(direction!==undefined){if(!['up','down'].includes(direction))throw Error('Invalid scroll direction');v.steps=[{op:'scroll',direction}];}if(new URL(v.origin).protocol!=='https:')throw Error('HTTPS required');if(jobs.size>=limit)throw Error('Queue full');const j={id:randomUUID(),...v,status:'pending',requestedAt:clock(),expires:clock()+ttl};jobs.set(j.id,j);return summary(j)},
  action({source,element,op,value,checked}){
   clean();const inspected=get(source),snapshot=inspected.result?.[0];
   if(inspected.status!=='completed'||inspected.steps[0].op!=='inspect'||!uuid(snapshot?.snapshot)||inspected.usedForAction||clock()-inspected.finishedAt>120000)throw Error('Fresh shared local inspection required');
   if(!Number.isInteger(element)||element<0||element>=100||!['fill','click','toggle'].includes(op))throw Error('Invalid action');
   const matches=snapshot.elements.filter(e=>e.id===element);
   if(matches.length!==1)throw Error('Exact element required');
   const e=matches[0];if(e.disabled||op==='fill'&&e.readOnly)throw Error('Control not editable');if(!e.label.trim()||sensitiveLabel(e.label))throw Error('Sensitive or consequential control requires manual handling');
   if(op==='fill'&&Number.isInteger(e.maxLength)&&value?.length>e.maxLength)throw Error('Field length exceeded');
   if(op==='fill'&&(!editable(e)||typeof value!=='string'||value.length>8000||checked!==undefined)||op==='click'&&(!clickAllowed(e)||value!==undefined||checked!==undefined)||op==='toggle'&&(e.tag!=='input'||!['radio','checkbox'].includes(e.type)||typeof checked!=='boolean'||e.type==='radio'&&!checked||value!==undefined))throw Error('Unsupported control');
   if(jobs.size>=limit)throw Error('Queue full');
   const step={op,element,snapshot:snapshot.snapshot,label:e.label,tag:e.tag,type:e.type,...(op==='fill'?{value}:op==='toggle'?{checked}:{})};
   const j={id:randomUUID(),origin:inspected.origin,steps:[step],status:'pending',requestedAt:clock(),expires:Math.min(clock()+ttl,inspected.finishedAt+120000)};
   inspected.usedForAction=true;jobs.set(j.id,j);return summary(j);
  },
  sharedTabs(){clean();return [...jobs.values()].filter(j=>j.status==='completed'&&j.steps[0].op==='inspect'&&uuid(j.result?.[0]?.snapshot)).map(j=>({inspection:j.id,origin:j.origin,observedAt:j.finishedAt,actionAvailable:!j.usedForAction&&clock()-j.finishedAt<=120000}));},
  open(url){clean();const u=readURL(url);if(jobs.size>=limit)throw Error('Queue full');const j={id:randomUUID(),origin:u.origin,steps:[{op:'open',url:u.href}],status:'pending',requestedAt:clock(),expires:clock()+ttl};jobs.set(j.id,j);return summary(j)},
  activity(){clean();return [...[...jobs.values()].map(j=>({id:j.id,origin:j.origin,operation:j.steps[0].op,status:j.status,expires:j.expires,diagnostic:diagnostic(j)})),...[...expired.values()].map(({id,origin,operation,status,expires,diagnostic})=>({id,origin,operation,status,expires,diagnostic}))].sort((a,b)=>b.diagnostic.requestedAt-a.diagnostic.requestedAt)},
  cancelPending(id){const j=get(id);if(j.status!=='pending')throw Error('Not pending');j.status='cancelled';j.finishedAt=clock();if(j.steps[0].op==='fill')delete j.steps[0].value;return {ok:true}},
  pending({supervised=false}={}){clean();return [...jobs.values()].filter(j=>j.status==='pending'&&(supervised||!['fill','click','toggle'].includes(j.steps[0].op))).map(({id,origin,steps})=>({id,origin,steps}))},
  status(id){clean();return expired.get(id)||summary(get(id))},
  claim(id){const j=get(id);if(j.status!=='pending')throw Error('Not pending');j.status='running';j.claimedAt=clock();return {ok:true}},
  reject(id){const j=get(id);if(j.status!=='pending')throw Error('Not pending');j.status='rejected';j.finishedAt=clock();if(j.steps[0].op==='fill')delete j.steps[0].value;return {ok:true}},
  finish(id,input){const j=get(id);if(j.status!=='running')throw Error('Not running');if(!['completed','failed','cancelled'].includes(input?.status)||!Array.isArray(input.results)||input.results.length>1)throw Error('Invalid result');const x=input.results[0];let result=[];if(x&&x.op==='open'&&j.steps[0].op==='open'&&typeof x.ok==='boolean'){result=[{op:'open',ok:x.ok}]}else if(x&&x.op==='scroll'&&j.steps[0].op==='scroll'&&typeof x.ok==='boolean'){result=[{op:'scroll',ok:x.ok}]}else if(x&&['fill','click','toggle'].includes(x.op)&&x.op===j.steps[0].op){result=[{op:x.op,ok:x.ok===true,...(['fill','toggle'].includes(x.op)?{verified:x.verified===true}:{})}]}else if(x&&x.op==='inspect'&&j.steps[0].op==='inspect'&&Array.isArray(x.elements)){result=[{op:'inspect',...(uuid(x.snapshot)?{snapshot:x.snapshot,...sharedView(x)}:{}),elements:x.elements.slice(0,100).map(e=>({id:Number.isInteger(e.id)?e.id:-1,tag:String(e.tag||'').slice(0,20),type:String(e.type||'').slice(0,30),label:String(e.label||'').slice(0,160),...safeLink(e,j.origin),...externalOrigin(e),...(uuid(x.snapshot)?elementView(e,sharedView(x).viewport):{})}))}]}const verified=result.length===1&&(j.steps[0].op==='inspect'?result[0].op==='inspect':result[0].ok===true&&(!['fill','toggle'].includes(j.steps[0].op)||result[0].verified===true));j.status=input.status==='completed'&&!verified?'failed':input.status;j.finishedAt=clock();j.result=result;if(j.steps[0].op==='fill')delete j.steps[0].value;return {ok:true}}
 };
}
