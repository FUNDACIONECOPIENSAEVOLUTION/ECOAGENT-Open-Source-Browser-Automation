// Fixed negative tests against unused private test destinations.
const endpoint='http://127.0.0.1:8795/mcp';
let session, protocol='2024-11-05', id=0;
async function rpc(method,params={},notification=false){
 const headers={'Content-Type':'application/json',Accept:'application/json, text/event-stream','MCP-Protocol-Version':protocol};
 if(session) headers['Mcp-Session-Id']=session;
 const body={jsonrpc:'2.0',method,params}; if(!notification) body.id=++id;
 const r=await fetch(endpoint,{method:'POST',headers,body:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(15000)});
 if(!r.ok) throw Error('HTTP '+r.status);
 session=r.headers.get('mcp-session-id')||session;
 const raw=await r.text(); if(notification)return;
 if(r.headers.get('content-type')?.includes('text/event-stream')){
 for(const line of raw.split(/\r?\n/)){if(line.startsWith('data:')){const m=JSON.parse(line.slice(5).trim());if(m.id===body.id)return m;}}
 throw Error('Missing MCP response');}
 return JSON.parse(raw);
}
const init=await rpc('initialize',{protocolVersion:protocol,capabilities:{},clientInfo:{name:'ECOBrowser-security-test',version:'1.0'}});
if(init.result?.serverInfo?.name!=='obscura-mcp')throw Error('Unexpected server');
protocol=init.result.protocolVersion;
await rpc('notifications/initialized',{},true);
for(const ip of ['127.0.0.1','192.168.255.254']){
 const r=await rpc('tools/call',{name:'browser_navigate',arguments:{url:'http://'+ip+':65534/'}});
 const blocked=r.result?.isError===true && (r.result.content||[]).some(x=>x.type==='text'&&x.text.includes('Request blocked: Access to private/internal IP address '+ip+' is not allowed'));
 console.log(JSON.stringify({ip,blocked}));if(!blocked)process.exitCode=1;
}
