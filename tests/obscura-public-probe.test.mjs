import test from 'node:test';
import assert from 'node:assert/strict';
import {probeObscura} from '../engines/obscura-public-probe.mjs';

function mock({wrongServer=false,oversize=false,wrongPage=false}={}){
 const calls=[];
 const fetchImpl=async(url,opts)=>{
  assert.equal(url,'http://127.0.0.1:8795/mcp');
  assert.equal(opts.redirect,'error');
  const req=JSON.parse(opts.body);calls.push(req);
  if(req.method==='notifications/initialized')return new Response(null,{status:202});
  let result;
  if(req.method==='initialize')result={serverInfo:{name:wrongServer?'other':'obscura-mcp'},protocolVersion:'2024-11-05'};
  else if(req.method==='tools/list')result={tools:[{name:'browser_navigate'},{name:'browser_snapshot'},{name:'browser_get_cookies'}]};
  else if(req.params.name==='browser_navigate')result={content:[]};
  else if(req.params.name==='browser_snapshot')result={content:[{type:'text',text:oversize?'x'.repeat(262145):wrongPage?'wrong page':'Example Domain https://example.org/'}]};
  else throw new Error('Unexpected operation');
  return new Response(JSON.stringify({jsonrpc:'2.0',id:req.id,result}),{headers:{'Content-Type':'application/json'}});
 };
 return {calls,fetchImpl};
}
test('fixed public destination and only two browser operations',async()=>{
 const m=mock();assert.equal((await probeObscura(m)).navigationVerified,true);
 const calls=m.calls.filter(c=>c.method==='tools/call');
 assert.deepEqual(calls.map(c=>c.params),[{name:'browser_navigate',arguments:{url:'https://example.org/'}},{name:'browser_snapshot',arguments:{}}]);
});
test('reject unexpected server before browser operations',async()=>{
 const m=mock({wrongServer:true});await assert.rejects(probeObscura(m),/Unexpected server/);assert.equal(m.calls.length,1);
});
test('reject oversized response',async()=>{await assert.rejects(probeObscura(mock({oversize:true})),/exceeds limit/);});
test('reject unverified page',async()=>{await assert.rejects(probeObscura(mock({wrongPage:true})),/not verified/);});
