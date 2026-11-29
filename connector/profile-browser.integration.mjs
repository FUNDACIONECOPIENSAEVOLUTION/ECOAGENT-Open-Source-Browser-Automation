import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';import {fileURLToPath} from 'node:url';
import {createLive} from './desktop-live.mjs';import {createProfileStore} from './profile-store.mjs';
const directory=mkdtempSync(join(tmpdir(),'ecoagent-persistent-test-'));
const profiles=createProfileStore({directory});const cookies=[];
const fetchRoute=async route=>{
 const request=route.request(),url=new URL(request.url()),headers=await request.allHeaders();
 cookies.push({path:url.pathname,cookie:headers.cookie||''});
 const signin=url.pathname==='/signin';
 const bytes=Buffer.from(signin?'<title>Private sign-in fixture</title><script>localStorage.setItem("saved","synthetic persisted state")</script><p>Never return during handoff</p>':'<title>Profile fixture</title><h1>Owned profile</h1><p id="stored"></p><input aria-label="Project"><script>document.getElementById("stored").textContent=localStorage.getItem("saved")||"empty profile"</script>');
 return {status:()=>200,headers:()=>({'content-type':'text/html',...(signin?{'set-cookie':'synthetic-session=retained; Max-Age=86400; Secure; SameSite=Lax; Path=/'}:{})}),body:async()=>bytes,dispose:async()=>{}};
};
const root=fileURLToPath(new URL('../',import.meta.url));
let live,state;
try{
 live=createLive(root,{fetchRoute});
 state=await live.open('https://owned-public.org/signin',false,true,false,true,profiles.acquire('professional','chromium'));
 assert.equal(state.manualRequired,true);assert.equal(state.visible,true);assert.equal(state.title,undefined);assert.equal(state.text,undefined);
 const hidden=await live.inspect(state.session);assert.equal(hidden.blocked,true);assert.equal(hidden.text,undefined);assert.equal(hidden.url,undefined);await assert.rejects(live.preview(state.session));
 await live.close(state.session);assert.equal(profiles.list().find(p=>p.name==='professional'&&p.engine==='chromium').active,false);
 live=createLive(root,{fetchRoute});
 state=await live.open('https://owned-public.org/profile',false,true,false,true,profiles.acquire('professional','chromium'));
 assert.match(cookies.filter(x=>x.path==='/profile').at(-1).cookie,/synthetic-session=retained/);
 state=await live.humanRelease(state.session);assert.match(state.text,/synthetic persisted state/);assert.equal(state.status,200);
 const field=state.elements.find(e=>e.label==='Project');assert.ok(field?.draft);
 state=await live.fill(state.session,state.snapshot,field.id,'Authorized draft');
 const fresh=state.elements.find(e=>e.label==='Project');assert.equal((await live.verify(state.session,state.snapshot,fresh.id,'Authorized draft')).matches,true);
 await live.close(state.session);
 live=createLive(root,{fetchRoute});
 state=await live.open('https://owned-public.org/profile',false,true,false,true,profiles.acquire('personal','chromium'));
 assert.equal(cookies.filter(x=>x.path==='/profile').at(-1).cookie,'');state=await live.humanRelease(state.session);assert.match(state.text,/empty profile/);
 console.log('PERSISTENT CHROMIUM PROFILE OK (offline synthetic cookie/storage, account isolation, private handoff, resumed draft editing)');
}finally{if(live?.current())await live.close(live.current().session);rmSync(directory,{recursive:true,force:true})}
