// Fixed public smoke probe, not a general browsing API.
// Only use with a dedicated unauthenticated Obscura instance.
export async function probeObscura({fetchImpl=globalThis.fetch}={}) {
  const signal=AbortSignal.timeout(30000);
  let id=0, session;
  async function rpc(method,params={},notification=false) {
    const req={jsonrpc:'2.0',method,params};
    if(!notification) req.id=++id;
    const headers={'Content-Type':'application/json',Accept:'application/json, text/event-stream','MCP-Protocol-Version':'2024-11-05'};
    if(session) headers['Mcp-Session-Id']=session;
    const res=await fetchImpl('http://127.0.0.1:8795/mcp',{method:'POST',headers,body:JSON.stringify(req),redirect:'error',signal});
    if(!res.ok) {await res.body?.cancel();throw new Error('Obscura HTTP failure');}
    session=res.headers.get('Mcp-Session-Id')||session;
    if(notification){await res.body?.cancel();return;}
    const reader=res.body.getReader();
    let size=0, raw='';
    const decoder=new TextDecoder();
    try {
      while(true){
        const {done,value}=await reader.read();
        if(done)break;
        size+=value.byteLength;
        if(size>262144)throw new Error('Obscura response exceeds limit');
        raw+=decoder.decode(value,{stream:true});
      }
      raw+=decoder.decode();
    } finally {await reader.cancel();}
    const messages=res.headers.get('content-type')?.includes('text/event-stream')
      ? raw.split(/\r?\n\r?\n/).map(e=>e.split(/\r?\n/).filter(l=>l.startsWith('data:')).map(l=>l.slice(5).trimStart()).join('\n')).filter(Boolean).map(JSON.parse)
      : [JSON.parse(raw)];
    const msg=messages.find(m=>m.id===req.id&&m.jsonrpc==='2.0');
    if(!msg||msg.error||!msg.result||msg.result.isError)throw new Error('Obscura RPC failed');
    return msg.result;
  }
  const init=await rpc('initialize',{protocolVersion:'2024-11-05',capabilities:{},clientInfo:{name:'ECOAGENT-probe',version:'0.1.0'}});
  if(init.serverInfo?.name!=='obscura-mcp'||init.protocolVersion!=='2024-11-05')throw new Error('Unexpected server');
  await rpc('notifications/initialized',{},true);
  const catalog=await rpc('tools/list');
  for(const name of ['browser_navigate','browser_snapshot'])if(!catalog.tools?.some(t=>t.name===name))throw new Error('Missing required tool');
  await rpc('tools/call',{name:'browser_navigate',arguments:{url:'https://example.org/'}});
  const snapshot=JSON.stringify(await rpc('tools/call',{name:'browser_snapshot',arguments:{}}));
  if(!snapshot.includes('Example Domain')||!snapshot.includes('https://example.org'))throw new Error('Public page not verified');
  return {ok:true,engine:'obscura',publicPage:'https://example.org/',navigationVerified:true};
}
