// Explicit local, synthetic interoperability test. Never registered as an MCP tool.
import assert from 'node:assert/strict';
import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const pkgDir=resolve(root,'tools','playwright-mcp','node_modules','@playwright','mcp');
const manifest=JSON.parse(await readFile(resolve(pkgDir,'package.json'),'utf8'));
assert.equal(manifest.name,'@playwright/mcp');assert.equal(manifest.version,'0.0.86');
const bin=typeof manifest.bin==='string'?manifest.bin:manifest.bin?.['playwright-mcp'];
assert.equal(typeof bin,'string');
const cli=resolve(pkgDir,bin);assert.ok(cli.startsWith(pkgDir+ (process.platform==='win32'?'\\':'/')));
const fixture='<!doctype html><html><head><title>ECOAGENT interoperability fixture</title></head><body><h1>Local test only</h1><label for="project">Project title</label><input id="project"><label for="category">Category</label><select id="category"><option value="research">Research</option><option value="environment">Environment</option></select></body></html>';
const server=http.createServer((req,res)=>{res.writeHead(req.url==='/'?200:404,{'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; form-action 'none'; base-uri 'none'"});res.end(req.url==='/'?fixture:'Not found')});
await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)});
const origin='http://127.0.0.1:'+server.address().port;
const client=new Client({name:'ecoagent-upstream-smoke',version:'1.0.0'});
const transport=new StdioClientTransport({command:process.execPath,args:[cli,'--browser','chrome','--headless','--isolated','--allowed-origins',origin],cwd:pkgDir,stderr:'inherit'});
try{
 await client.connect(transport);
 const listed=(await client.listTools()).tools;
 for(const name of ['browser_navigate','browser_snapshot','browser_type','browser_select_option','browser_click','browser_file_upload','browser_take_screenshot','browser_tabs'])assert.ok(listed.some(t=>t.name===name),'Missing '+name);
 const invoke=async(name,args)=>{const r=await client.callTool({name,arguments:args},undefined,{timeout:45000});assert.equal(r.isError??false,false,name);return r.content.filter(c=>c.type==='text').map(c=>c.text).join('\n')};
 const target=(name,selector,snapshot,label)=>{
  const properties=listed.find(t=>t.name===name).inputSchema.properties;
  if(properties.target)return {target:selector,element:label};
  if(properties.ref){const line=snapshot.split('\n').find(l=>l.includes(label)&&/\[ref=[^\]]+\]/.test(l));assert.ok(line,'Missing element ref');return {ref:line.match(/\[ref=([^\]]+)\]/)[1],element:label}}
  throw Error('Unsupported upstream target schema');
 };
 await invoke('browser_navigate',{url:origin+'/'});
 const initial=await invoke('browser_snapshot',{});assert.match(initial,/Project title/);assert.match(initial,/Category/);
 await invoke('browser_type',{...target('browser_type','#project',initial,'Project title'),text:'Synthetic project'});
 const next=await invoke('browser_snapshot',{});
 await invoke('browser_select_option',{...target('browser_select_option','#category',next,'Category'),values:['environment']});
 const final=await invoke('browser_snapshot',{});assert.match(final,/Synthetic project/);assert.match(final,/Environment.*selected|selected.*Environment/i);
 console.log(JSON.stringify({ok:true,engine:'official @playwright/mcp',version:manifest.version,syntheticOnly:true,tools:listed.length,checked:['navigate','snapshot','type','select'],externalSubmission:false},null,2));
}finally{await client.close().catch(()=>{});await transport.close().catch(()=>{});await new Promise(r=>server.close(r))}
