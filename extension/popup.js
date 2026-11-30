// activeTab grants access only after the user opens the extension on a tab.
const $=id=>document.getElementById(id);
let tabId=null, snapshot=null,busy=false;
async function active(){const [tab]=await chrome.tabs.query({active:true,currentWindow:true});if(!tab?.id||!/^https?:/.test(tab.url||''))throw Error('Abra una pestaña HTTP(S) normal.');return tab}
async function operate(op,arg){
 const tab=await active();
 if(tabId!==tab.id){snapshot=null;tabId=tab.id}
 const [r]=await chrome.scripting.executeScript({target:{tabId:tab.id},func:pageOperation,args:[op,arg||{}]});
 return r.result;
}
// Isolated world; no access to Chrome password store, cookies API or storage API.
function pageOperation(op,arg){
 const sensitive=e=>{const t=(e.getAttribute('type')||'').toLowerCase(),a=e.getAttribute('autocomplete')||'',n=[e.name,e.id,e.getAttribute('aria-label'),e.placeholder,...Array.from(e.labels||[]).map(l=>l.innerText)].join(' ');return /password|hidden|file/i.test(t)||/password|username|one-time-code|cc-|webauthn/i.test(a)||/password|passwd|contrase|otp|secret|token|verification.code|security.code|c[oó]digo de verificaci[oó]n|pin.code/i.test(n)};
 const authPage=()=>!!document.querySelector('input[type=password],input[autocomplete=one-time-code],input[autocomplete=current-password],input[autocomplete=new-password]');
 const visible=e=>e.getClientRects().length>0&&getComputedStyle(e).visibility!=='hidden';
 const label=e=>(e.getAttribute('aria-label')|| (e.getAttribute('aria-labelledby')||'').split(/\s+/).filter(Boolean).map(id=>document.getElementById(id)).filter(n=>n&&!n.matches('input,textarea,select,[contenteditable]')&&!n.querySelector('input,textarea,select,[contenteditable]')).map(n=>n.innerText).join(' ').trim()||Array.from(e.labels||[]).map(l=>{const c=l.cloneNode(true);c.querySelectorAll('input,select,textarea,button,script,style').forEach(n=>n.remove());return (c.textContent||'').replace(/\s+/g,' ').trim()}).join(' ').trim()||e.placeholder||(['A','BUTTON'].includes(e.tagName)||e.getAttribute('role')==='button'?e.innerText:'')||e.name||'').trim().slice(0,160);
 if(authPage())return {ok:false,error:'Página de autenticación: usa Chrome manualmente y vuelve a inspeccionar.'};
 if(op==='scroll'){
  if(location.origin!==arg.origin||!['up','down'].includes(arg.direction))return {ok:false};
  globalThis.__ecoagent=null;window.scrollBy({top:(arg.direction==='down'?1:-1)*Math.min(window.innerHeight*0.8,800),behavior:'instant'});return {ok:true};
 }
 if(op==='inspect'){
  const elements=Array.from(document.querySelectorAll('a[href],button,input,textarea,select,[role=button]')).filter(e=>visible(e)&&!sensitive(e)).slice(0,100);
  const nonce=crypto.randomUUID();globalThis.__ecoagent={nonce,elements,href:location.href,createdAt:Date.now()};
  const viewport={width:Math.max(1,Math.floor(innerWidth)),height:Math.max(1,Math.floor(innerHeight)),scrollY:Math.max(0,Math.round(scrollY))};
  const records=elements.map((e,id)=>{
   const r=e.getBoundingClientRect(),x=Math.max(0,Math.floor(r.left)),y=Math.max(0,Math.floor(r.top)),right=Math.min(viewport.width,Math.ceil(r.right)),bottom=Math.min(viewport.height,Math.ceil(r.bottom));
   const inViewport=right>x&&bottom>y;
   return {id,tag:e.tagName.toLowerCase(),type:e.type||'',label:label(e),role:e.getAttribute('role')||'',required:e.required===true||e.getAttribute('aria-required')==='true',disabled:e.matches(':disabled,[aria-disabled=true]'),readOnly:e.readOnly===true,inViewport,...(inViewport?{bounds:{x,y,width:right-x,height:bottom-y}}:{}),...(Number.isInteger(e.maxLength)&&e.maxLength>=0?{maxLength:e.maxLength}:{}),...(e.tagName==='SELECT'?{options:Array.from(e.options).slice(0,20).map(o=>({label:o.label.slice(0,100),disabled:o.disabled||o.parentElement?.matches('optgroup:disabled')===true})),optionsTruncated:e.options.length>20}:{})};
  });
  const context=Array.from(document.querySelectorAll('h1,h2,h3,legend,form p')).filter(n=>visible(n)&&!n.closest('[contenteditable]')&&!n.querySelector('input,textarea,select,[contenteditable],iframe')).filter(n=>{const r=n.getBoundingClientRect();return r.bottom>0&&r.top<innerHeight}).map(n=>n.innerText.trim().slice(0,240)).filter(Boolean).slice(0,12);
  // Bound UTF-8 payload for the existing loopback response limit, retaining control IDs.
  const view={ok:true,nonce,origin:location.origin,viewport,context,elements:records};
  while(new TextEncoder().encode(JSON.stringify(view)).length>55000&&view.elements.length)view.elements.pop();
  return view;
 }
 const state=globalThis.__ecoagent;
 if(!state||state.nonce!==arg.nonce||!Number.isInteger(arg.id))return {ok:false,error:'Inspección caducada'};
 const e=state.elements[arg.id];
 if(!e||!e.isConnected||!visible(e)||sensitive(e))return {ok:false,error:'Elemento no disponible'};
 if(arg.supervised){
  if(Date.now()-state.createdAt>120000||state.href!==location.href||arg.origin!==location.origin||arg.href!==location.href||arg.label!==label(e)||arg.tag!==e.tagName.toLowerCase()||arg.type!==(e.type||'')||e.matches(':disabled,[aria-disabled=true]')||e.closest('[inert]'))return {ok:false,error:'Referencia de trabajo caducada o modificada'};
  if(/password|passwd|contrase|otp|secret|token|verification|security.code|c[oó]digo de verificaci[oó]n|payment|pay now|purchase|checkout|submit|send|publish|delete|remove|enviar|publicar|eliminar|pagar|comprar/i.test(label(e)))return {ok:false,error:'Control reservado a operación manual'};
  if(op==='click'||op==='checkClick'){
   if(e.tagName==='A'){let u;try{u=new URL(e.href)}catch{return {ok:false}}if(u.protocol!=='https:'||u.origin!==location.origin||u.username||u.password||e.hasAttribute('download')||e.target&&e.target!=='_self')return {ok:false,error:'Enlace requiere revisión manual'}}
   else if(e.tagName!=='BUTTON'||e.type!=='button')return {ok:false,error:'Solo enlace o botón no submit'};
   if(op==='checkClick')return {ok:true};
  }
 }
 if(arg.supervised&&(op==='toggle'||op==='checkToggle')){
  if(e.tagName!=='INPUT'||!['checkbox','radio'].includes(e.type)||typeof arg.checked!=='boolean'||e.type==='radio'&&!arg.checked)return {ok:false,error:'Selección no admitida'};
  if(op==='checkToggle')return {ok:true};
  globalThis.__ecoagent=null;
  if(e.checked!==arg.checked)e.click();
  const verified=e.isConnected&&e.checked===arg.checked&&location.href===arg.href;return {ok:verified,verified};
 }
 if(op==='click'){if(arg.label!==label(e))return {ok:false,error:'El elemento cambió; inspecciona otra vez.'};globalThis.__ecoagent=null;e.click();return {ok:true}}
 if(op==='fill'||op==='checkFill'){
  if(location.origin!==arg.origin||location.href!==arg.href||arg.label!==label(e))return {ok:false,error:'El destino o el campo cambió'};
  if(typeof arg.value!=='string'||arg.value.length>8000||!['INPUT','TEXTAREA','SELECT'].includes(e.tagName)||e.disabled||e.readOnly)return {ok:false,error:'Campo no editable'};
  if(Number.isInteger(e.maxLength)&&e.maxLength>=0&&arg.value.length>e.maxLength)return {ok:false,error:'Longitud máxima excedida'};
  let expected=arg.value;
  if(e.tagName==='SELECT'){if(e.multiple)return {ok:false,error:'Selección múltiple no admitida en este lote'};const options=Array.from(e.options).filter(o=>o.label===arg.value||o.value===arg.value);if(options.length!==1||options[0].disabled||options[0].parentElement?.matches('optgroup:disabled'))return {ok:false,error:'Opción ausente, ambigua o deshabilitada'};const option=options[0];if(op==='checkFill')return {ok:true};e.value=option.value;expected=option.value}
  else {if(!['text','email','tel','url','number','search','date','textarea'].includes(e.type))return {ok:false,error:'Tipo no admitido'};if(op==='checkFill')return {ok:true};const proto=e.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(proto,'value').set.call(e,arg.value)}
  e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));const verified=e.isConnected&&e.value===expected&&location.href===arg.href;if(arg.supervised)globalThis.__ecoagent=null;return {ok:verified,verified,...(!verified?{error:'El campo cambió o rechazó el valor'}:{})};
 }
 return {ok:false,error:'Operación no admitida'};
}
function render(data){snapshot=data.ok?data:null;$('elements').replaceChildren();if(!snapshot)return;
 for(const e of data.elements){const d=document.createElement('div');d.className='item';const t=document.createElement('div');t.textContent=e.id+' · '+e.tag+' · '+e.label;d.append(t);
 const b=document.createElement('button');b.textContent='Clic';b.onclick=()=>run([{op:'click',id:e.id}]);d.append(b);
 if(['input','textarea','select'].includes(e.tag)){const i=document.createElement('input');i.placeholder='Valor autorizado';d.append(i);const f=document.createElement('button');f.textContent='Diligenciar';f.onclick=()=>run([{op:'fill',id:e.id,value:i.value}]);d.append(f)}
 $('elements').append(d)}
}
function prepareFillBatch(steps,snapshot){
 if(!Array.isArray(steps)||!steps.length||steps.length>20||!snapshot||!Array.isArray(snapshot.elements))throw Error('Lote inválido');
 const seen=new Set();let total=0;
 return steps.map(a=>{
  if(a?.op!=='fill'||!Number.isInteger(a.id)||seen.has(a.id)||typeof a.value!=='string'||a.value.length>8000)throw Error('Campo o valor inválido o duplicado');
  const e=snapshot.elements.find(x=>x.id===a.id);
  if(!e||!['input','textarea','select'].includes(e.tag)||!e.label?.trim()||!['text','email','tel','url','number','search','date','textarea','select-one'].includes(e.type))throw Error('Campo no editable');
  seen.add(a.id);total+=a.value.length;if(total>16000)throw Error('Lote de texto demasiado grande');
  return {id:a.id,label:e.label,value:a.value};
 });
}
async function run(steps){if(busy)return;busy=true;try{if(!Array.isArray(steps)||steps.length<1||steps.length>20)throw Error('Lote de 1 a 20 pasos');const results=[];
 // A user-entered local fill-only batch: preflight every field, then one explicit approval.
 // No external remote writes, no clicks, no submit, no access to credentials.
 if(steps.every(a=>a?.op==='fill')){
  const initial=await active();if(!snapshot||initial.id!==tabId||new URL(initial.url).origin!==snapshot.origin)throw Error('Inspecciona primero la pestaña actual');
  const original=snapshot;const plan=prepareFillBatch(steps,original);
  const args=a=>({id:a.id,nonce:original.nonce,label:a.label,value:a.value,origin:original.origin,href:initial.url});
  const same=async()=>{const t=await active();return t.id===initial.id&&t.url===initial.url&&snapshot===original};
  for(const a of plan){if(!await same())throw Error('La pestaña cambió');const check=await operate('checkFill',args(a));if(!check?.ok)throw Error(check?.error||'Campo no disponible')}
  $('result').textContent=JSON.stringify({origin:original.origin,fields:plan.map(({label,value})=>({label,value})),note:'Revisa los valores del lote local; algunas páginas pueden guardar al modificar un campo.'},null,2);
  if(!confirm('Autorizar el lote local de '+plan.length+' campos en '+original.origin+'? No incluye clics ni envío. Algunas páginas guardan al editar. Revisa el JSON introducido.')){$('status').textContent='Lote cancelado';return}
  for(const a of plan){if(!await same()){results.push({ok:false,error:'La pestaña cambió'});break}const result=await operate('fill',args(a));results.push({id:a.id,ok:result?.ok===true,verified:result?.verified===true,...(result?.error?{error:result.error}:{})});if(!result?.ok||!result?.verified)break}
  $('result').textContent=JSON.stringify(results,null,2);$('status').textContent=results.length===plan.length&&results.every(x=>x.verified)?'Lote de campos verificado; sin clic de envío.':'Lote detenido; revisa los cambios parciales.';return;
 }
 for(const a of steps){if(!['inspect','fill','click'].includes(a.op))throw Error('Operación no permitida');if(a.op==='inspect'){const r=await operate('inspect');render(r);results.push(r);if(!r.ok)break;continue}
 const tab=await active();if(tab.id!==tabId||!snapshot)throw Error('Inspecciona primero la pestaña actual');const e=snapshot.elements.find(e=>e.id===a.id);if(!e)throw Error('ID inválido');
 if(!confirm('Autorizar '+a.op+' en '+snapshot.origin+'\n'+e.label))break;
 const r=await operate(a.op,{id:a.id,nonce:snapshot.nonce,label:e.label,value:a.value,origin:snapshot.origin,href:tab.url});results.push(r);if(a.op==='click'){snapshot=null;$('elements').replaceChildren()}if(!r.ok)break;
 }$('result').textContent=JSON.stringify(results,null,2);$('status').textContent='Lote terminado; verifica cada resultado.';
 }catch(e){$('status').textContent=e.message}finally{busy=false}}
$('inspect').onclick=()=>run([{op:'inspect'}]);$('run').onclick=()=>{try{run(JSON.parse($('batch').value).steps)}catch(e){$('status').textContent=e.message}};

const sessionKey='directOperatorSession',deviceKey='directDeviceSession';
$('extensionId').textContent=chrome.runtime.id;
let device=null,lease=null,renewing=null,initializing=true;
async function nativeCredential(message){const response=await chrome.runtime.sendNativeMessage('com.ecoagent.direct',message);if(!response?.ok)throw Error('Almacenamiento nativo no disponible');return response}
const validDevice=d=>d&&typeof d.id==='string'&&/^[a-f0-9-]{36}$/.test(d.id)&&typeof d.secret==='string'&&/^[a-f0-9]{64}$/.test(d.secret);
async function pairingRequest(path,body){const r=await fetch('http://127.0.0.1:8793/direct/v1/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),cache:'no-store',redirect:'error'});if(!r.ok)throw Error('Vinculación o renovación rechazada');return r.json()}
async function renewLease(){if(!device)return null;if(lease&&lease.expires>Date.now()+30000)return lease.token;if(!renewing){const current=device,epoch=connectionEpoch;renewing=(async()=>{const next=await pairingRequest('renew',current);if(epoch!==connectionEpoch||current!==device)throw Error('Sesión desvinculada');if(!/^[a-f0-9]{64}$/.test(next.token)||!Number.isSafeInteger(next.expires)||next.expires<=Date.now())throw Error('Respuesta de renovación inválida');lease=next;return lease.token})().finally(()=>{renewing=null})}return renewing}
$('enroll').onclick=async()=>{if(busy||initializing||device)return;const code=$('enrollCode').value.trim();if(!/^[a-f0-9]{64}$/.test(code)||!confirm('¿Vincular este dispositivo? La credencial se guardará protegida en Windows hasta que la olvides o revoques.'))return;busy=true;try{const existing=await nativeCredential({op:'load'});if(existing.device)throw Error('Ya existe una credencial local; vuelve a abrir la extensión');const d=await pairingRequest('enroll',{code});if(!validDevice(d))throw Error('Respuesta inválida');try{await nativeCredential({op:'save',device:{id:d.id,secret:d.secret}})}catch{throw Error('No se guardó la credencial. Revoca el registro recién creado en Studio antes de repetir.')}device={id:d.id,secret:d.secret};await chrome.storage.session.remove(deviceKey);$('enrollCode').value='';await loadJobs()}catch(e){$('status').textContent=e.message}finally{busy=false}};
let connectionEpoch=0;
async function bridge(path,method='GET',body){
 const epoch=connectionEpoch;const key=device?await renewLease():$('operatorKey').value.trim();
 if(!/^[a-f0-9]{64}$/.test(key))throw Error('Introduce la clave temporal de Studio');
 const r=await fetch('http://127.0.0.1:8793/direct'+path,{method,headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},cache:'no-store',redirect:'error',...(body?{body:JSON.stringify(body)}:{})});const d=await r.json();if(!r.ok){if(r.status===401){lease=null;await chrome.storage.session.remove(sessionKey);$('operatorKey').value='';}throw Error(d.error||'Error de puente');}if(epoch!==connectionEpoch)throw Error('Sesión desvinculada');return d;
}
async function loadJobs(){try{const epoch=connectionEpoch;const key=$('operatorKey').value.trim();const d=await bridge('/v1/pending','POST',{version:chrome.runtime.getManifest().version,supervised:true});if(epoch!==connectionEpoch)return;if(!device)await chrome.storage.session.set({[sessionKey]:key});if(epoch!==connectionEpoch)return;$('connection').textContent=device?'Conectado · dispositivo permanente':'Conectado · sesión temporal';$('jobs').replaceChildren();for(const j of d.jobs){
 const item=document.createElement('div');item.className='item';const t=document.createElement('pre');t.textContent=JSON.stringify({origin:j.origin,steps:j.steps},null,2);item.append(t);
 const accept=document.createElement('button');accept.textContent='Revisar y ejecutar';accept.onclick=()=>executeJob(j);item.append(accept);
 const reject=document.createElement('button');reject.textContent='Rechazar';reject.onclick=async()=>{try{await bridge('/v1/jobs/'+j.id+'/reject','POST');await loadJobs()}catch(e){$('status').textContent=e.message}};item.append(reject);$('jobs').append(item)
 }if(!d.jobs.length)$('status').textContent='Sin solicitudes pendientes';}catch(e){$('connection').textContent='Sin conexión verificada';$('jobs').replaceChildren();$('status').textContent=e.message}}
async function executeJob(j){
 if(busy)return;busy=true;let claimed=false,results=[],status='completed';
 try{
 const tab=await active();const target=tab.id;if(new URL(tab.url).origin!==j.origin)throw Error('Abre el origen exacto de la solicitud');
 if(!confirm('¿Ejecutar solicitud en '+j.origin+'? Revisa cada acción.'))return;
 await bridge('/v1/jobs/'+j.id+'/claim','POST');claimed=true;
 for(const a of j.steps){
 if(!['inspect','scroll','fill','click','toggle'].includes(a.op))throw Error('Operación remota no permitida');
 const current=await active();if(current.id!==target||new URL(current.url).origin!==j.origin)throw Error('La pestaña u origen cambió');
 if(a.op==='scroll'){
  if(!['up','down'].includes(a.direction))throw Error('Dirección inválida');
  const [execution]=await chrome.scripting.executeScript({target:{tabId:target},func:pageOperation,args:['scroll',{origin:j.origin,direction:a.direction}]});
  const ok=execution?.result?.ok===true;results.push({op:'scroll',ok});snapshot=null;$('elements').replaceChildren();if(!ok)status='failed';continue;
 }
 if(a.op==='inspect'){const snap=await operate('inspect');if(!snap.ok||snap.origin!==j.origin)throw Error(snap.error||'Origen no coincide');results.push({op:'inspect',snapshot:snap.nonce,viewport:snap.viewport,context:snap.context,elements:snap.elements});continue}
 const args={id:a.element,nonce:a.snapshot,label:a.label,tag:a.tag,type:a.type,value:a.value,checked:a.checked,origin:j.origin,href:current.url,supervised:true};
 const check=await operate(a.op==='fill'?'checkFill':a.op==='toggle'?'checkToggle':'checkClick',args);if(!check?.ok)throw Error(check?.error||'Inspección compartida caducada');
 const message='Autorizar '+a.op+' en '+j.origin+'\n'+a.label+(a.op==='fill'?'\nValor: '+a.value+'\nLa página puede guardar cambios al editar.':a.op==='toggle'?'\nEstado solicitado: '+a.checked+'\nLa página puede guardar cambios.':'\nEl clic puede producir cambios. No autoriza envíos ni pagos.');
 if(!confirm(message)){status='cancelled';break}
 const after=await active();if(after.id!==target||after.url!==current.url)throw Error('Pestaña o documento cambió');
 const r=await operate(a.op,args);results.push({op:a.op,ok:r?.ok===true,...(['fill','toggle'].includes(a.op)?{verified:r?.verified===true}:{})});snapshot=null;$('elements').replaceChildren();if(!r?.ok){status='failed';break}
 }
 }catch(e){status='failed';results.push({error:e.message});$('status').textContent=e.message}
 finally{if(claimed){try{$('result').textContent=JSON.stringify(results,null,2);const share=confirm('¿Compartir los resultados de la pestaña con el cliente? Incluyen etiquetas, opciones y contexto visible, que pueden contener datos privados. Revisa el resultado local.');await bridge('/v1/jobs/'+j.id+'/finish','POST',{status,results:share?results:[]});}catch(e){$('status').textContent=e.message}}busy=false;await loadJobs()}
}
$('pending').onclick=()=>{if(!initializing&&!busy)loadJobs()};
$('disconnect').onclick=async()=>{if(busy||initializing)return;busy=true;try{if(device)await nativeCredential({op:'forget'});else{const stored=await nativeCredential({op:'load'});if(stored.device)await nativeCredential({op:'forget'})}connectionEpoch++;device=null;lease=null;await chrome.storage.session.remove([sessionKey,deviceKey]);$('operatorKey').value='';$('jobs').replaceChildren();$('result').textContent='';$('connection').textContent='Desvinculado localmente';$('status').textContent='';}catch{$('status').textContent='No se confirmó la eliminación local; revoca desde Studio.'}finally{busy=false}};
(async()=>{try{const saved=await chrome.storage.session.get(sessionKey);await chrome.storage.session.remove(deviceKey);const stored=await nativeCredential({op:'load'}).catch(()=>null);if(stored?.device){if(!validDevice(stored.device))throw Error('Credencial inválida');device=stored.device;await loadJobs();return}if(!stored)$('connection').textContent='Servicio nativo no disponible; conexión temporal opcional';if(typeof saved[sessionKey]==='string'&&!$('operatorKey').value){$('operatorKey').value=saved[sessionKey];await loadJobs();}}catch{$('connection').textContent='No se pudo recuperar la sesión local';}finally{initializing=false}})();


// Read-only diagnostic: never display credentials or raw response objects.
$('nativeDiagnostic').onclick=async()=>{
 const el=$('nativeReport');el.textContent='Comprobando...';
 const lines=['Native Messaging: '+(typeof chrome.runtime.sendNativeMessage==='function'?'API disponible':'API no disponible')];
 try{
  const r=await chrome.runtime.sendNativeMessage('com.ecoagent.direct',{op:'load'});
  lines.push('Motor nativo: '+(r?.ok===true?'OK':'Respuesta rechazada'));
  lines.push('Credencial guardada: '+(r?.ok===true?(validDevice(r.device)?'SI':r.device===null?'NO':'Respuesta inválida'):'No verificable'));
 }catch(e){
  const m=String(e?.message||'');
  const categories=[[/not found/i,'Host no encontrado'],[/forbidden|not allowed/i,'Origen no autorizado'],[/failed to start/i,'No se pudo iniciar el host'],[/exited|disconnected/i,'Host terminó o se desconectó'],[/communication|invalid message/i,'Error de protocolo nativo']];
  lines.push('Motor nativo: '+(categories.find(([p])=>p.test(m))?.[1]||'Error de comunicación no clasificado'));
 }
 try{const p=await fetch('http://127.0.0.1:8793/direct/v1/pending',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(5000)});lines.push('Servidor local: '+(p.status===401?'Disponible (autenticación requerida)':'HTTP '+p.status))}catch{lines.push('Servidor local: no accesible')}
 el.textContent=lines.join('\n');
};

const activationLabels={activation_busy:'Servicio ocupado; vuelva a activar al terminar',activation_tab:'No se pudo validar la pestaña o el dominio',activation_storage:'No se pudo guardar el modo de trabajo',activation_alarm:'No se pudo iniciar el temporizador',activation_badge:'No se pudo iniciar el indicador',tab_closed:'Se cerró la pestaña de trabajo',scope_expired:'Finalizó el permiso multidominio de 8 horas'};
let activationMessage='';let activationPending=false;
async function autoState(){if(activationPending)return;try{const r=await chrome.runtime.sendMessage({type:'auto-scroll-status'});if(!r||typeof r.enabled!=='boolean')throw Error('Respuesta inválida del servicio');$('autoStatus').textContent=r?.enabled?'Activo · '+r.origin+(r.multiOrigin?' · Multidominio público (8 h máx.)':r.backgroundOpen?' · Apertura en segundo plano':r.visible?' · Visible':' · En pausa, pestaña no visible'):'Desactivado'+((activationMessage||r.activationError)?' · '+(activationLabels[activationMessage||r.activationError]||activationMessage||r.activationError):'');$('autoActivity').textContent=r?.activity?({paused:'En pausa',running:'Ejecutando',completed:'Última operación completada',failed:'Última operación fallida',ready:'Preparado para consultar',native:'Comprobando vinculación',native_missing:'No hay credencial permanente',renew:'Renovando conexión',poll:'Consultando cola',queue_empty:'Sin solicitudes compatibles',native_error:'Error de servicio nativo',renew_error:'Error al renovar conexión',poll_error:'Error al consultar cola',claim_error:'Error al reservar solicitud',execute_error:'Error de ejecución',finish_error:'Error al registrar resultado',idle_error:'Error de servicio',tab_unavailable:'Pestaña o permiso temporal no disponible'}[r.activity]||'')+(r.at?' · '+new Date(r.at).toLocaleTimeString():''):'';$('autoShow').disabled=!r?.enabled;$('autoPoll').disabled=!r?.enabled}catch{$('autoStatus').textContent='Modo autónomo no disponible'}}
$('autoStart').onclick=async()=>{if(activationPending)return;activationPending=true;activationMessage='';try{const t=await active();const origin=new URL(t.url).origin;const multiOrigin=$('multiOrigin').checked&&$('backgroundOpen').checked;if(!confirm((multiOrigin?'¿Autorizar apertura en segundo plano de los siete dominios públicos revisados durante 8 horas o hasta detener el servicio? ':'¿Autorizar desplazamientos y apertura de nuevas pestañas públicas del dominio '+origin)+' hasta detenerlos o cerrar Chrome? La opción de inspección comparte tipos de controles y enlaces HTTPS sin parámetros del mismo origen, así como el origen de algunos servicios de documentos externos. No comparte textos de página ni valores de campos, ni permite clics o envíos automáticos. Actívala solo en una página pública que hayas revisado. Las nuevas pestañas no reemplazan tus formularios. Si marcas segundo plano, se abrirán sin cambiar tu pestaña activa.'))return;const backgroundOpen=$('backgroundOpen').checked;const inspectPublic=$('inspectPublic').checked;const r=await chrome.runtime.sendMessage({type:'auto-scroll-start',tabId:t.id,origin,backgroundOpen,multiOrigin,inspectPublic});if(!r?.ok){activationMessage=r?.code||'No se pudo activar';throw Error(activationLabels[activationMessage]||activationMessage)}await chrome.runtime.sendMessage({type:'auto-scroll-poll'})}catch(e){activationMessage=activationMessage||e.message;$('autoStatus').textContent=e.message}finally{activationPending=false;await autoState()}};
$('autoPoll').onclick=async()=>{if(activationPending)return;try{const r=await chrome.runtime.sendMessage({type:'auto-scroll-poll'});if(!r?.ok&&r?.code!=='busy')throw Error('Activa primero una pestaña de trabajo');await autoState()}catch(e){$('autoStatus').textContent=e.message}};
$('autoShow').onclick=async()=>{try{const r=await chrome.runtime.sendMessage({type:'auto-scroll-show'});if(!r?.ok)throw Error();await autoState()}catch{$('autoStatus').textContent='Pestaña de trabajo no disponible'}};
$('autoStop').onclick=async()=>{activationMessage='';await chrome.runtime.sendMessage({type:'auto-scroll-stop'});await autoState()};autoState();setInterval(autoState,2000);
