// SPDX-License-Identifier: MIT
// Operator-only, synthetic offline smoke test for an explicitly installed Agent Browser binary.
// Not exposed to the MCP; no credentials, private profiles, real sites or model API.
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {createServer} from 'node:http';
import {randomUUID} from 'node:crypto';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {isAbsolute,join} from 'node:path';
const run=promisify(execFile);
const [binary,engine='chrome']=process.argv.slice(2);
if(!binary||!isAbsolute(binary)||!['chrome','obscura','lightpanda'].includes(engine))throw Error('Usage: node connector/engine-evaluation.mjs /absolute/path/to/agent-browser [chrome|obscura|lightpanda]');
const dir=await mkdtemp(join(tmpdir(),'ecoagent-engine-'));
const config=join(dir,'config.json');await writeFile(config,'{}');
const session='eco-smoke-'+randomUUID();
const fixture=createServer((req,res)=>{if(req.url!=='/'||req.method!=='GET'){res.writeHead(404).end();return}res.writeHead(200,{'Content-Type':'text/html','Content-Security-Policy':"default-src 'none'; style-src 'none'; frame-ancestors 'none'"});res.end('<!doctype html><title>ECOAgent synthetic fixture</title><h1>ECOAgent synthetic fixture</h1><p>Read-only evaluation.</p><button type="button">Example button</button>')});
const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>!/(?:KEY|TOKEN|SECRET|PASSWORD|CREDENTIAL|AUTH|^AGENT_BROWSER_|^HTTP_PROXY$|^HTTPS_PROXY$|^ALL_PROXY$)/i.test(k)));
async function command(...args){return (await run(binary,['--config',config,'--session',session,'--engine',engine,'--allowed-domains','127.0.0.1','--content-boundaries','--max-output','3000','--idle-timeout','30s',...args],{cwd:dir,env,timeout:30000,maxBuffer:65536,windowsHide:true})).stdout}
try{
 await new Promise((resolve,reject)=>{fixture.once('error',reject);fixture.listen(0,'127.0.0.1',resolve)});
 const started=performance.now();await command('open','http://127.0.0.1:'+fixture.address().port+'/');
 const snapshot=await command('snapshot');
 if(!snapshot.includes('ECOAgent synthetic fixture'))throw Error('Fixture heading not observed');
 console.log(JSON.stringify({ok:true,engine,elapsedMs:Math.round(performance.now()-started),syntheticOnly:true}));
}catch{console.error(JSON.stringify({ok:false,engine,reason:'Engine smoke failed; never switch production engine automatically'}));process.exitCode=1}
finally{await command('close').catch(()=>{});await new Promise(resolve=>fixture.close(resolve));await rm(dir,{recursive:true,force:true})}
