// Local smoke test only. Run with a dedicated, unauthenticated Obscura instance.
const endpoint = 'http://127.0.0.1:8795/mcp';
let id = 0, session;
async function rpc(method, params = {}, notification = false) {
  const request = {jsonrpc:'2.0',method,params};
  if (!notification) request.id = ++id;
  const headers = {'Content-Type':'application/json',Accept:'application/json, text/event-stream','MCP-Protocol-Version':'2024-11-05'};
  if (session) headers['Mcp-Session-Id'] = session;
  const res = await fetch(endpoint,{method:'POST',headers,body:JSON.stringify(request),redirect:'error',signal:AbortSignal.timeout(30000)});
  if (!res.ok) throw new Error('HTTP '+res.status);
  session = res.headers.get('Mcp-Session-Id') || session;
  if (notification) {await res.body?.cancel();return;}
  const raw = await res.text();
  const messages = res.headers.get('content-type')?.includes('text/event-stream')
    ? raw.split(/\r?\n\r?\n/).map(e=>e.split(/\r?\n/).filter(l=>l.startsWith('data:')).map(l=>l.slice(5).trimStart()).join('\n')).filter(Boolean).map(JSON.parse)
    : [JSON.parse(raw)];
  const msg = messages.find(m=>m.id===request.id);
  if (!msg || msg.error || !msg.result || msg.result.isError) throw new Error('MCP failure: '+method);
  return msg.result;
}
const init = await rpc('initialize',{protocolVersion:'2024-11-05',capabilities:{},clientInfo:{name:'ECOAGENT-smoke',version:'0.1.0'}});
if(init.serverInfo?.name !== 'obscura-mcp' || init.protocolVersion !== '2024-11-05') throw new Error('Unexpected server');
await rpc('notifications/initialized',{},true);
const catalog = await rpc('tools/list');
for(const name of ['browser_navigate','browser_snapshot']) {
  if(!catalog.tools?.some(t=>t.name===name)) throw new Error('Missing '+name);
}
await rpc('tools/call',{name:'browser_navigate',arguments:{url:'https://example.org/'}});
const snapshot = await rpc('tools/call',{name:'browser_snapshot',arguments:{}});
const output = JSON.stringify(snapshot);
if(!output.includes('Example Domain') || !output.includes('https://example.org')) throw new Error('Expected public page not verified');
console.log(JSON.stringify({ok:true,engine:'obscura',server:init.serverInfo,publicPage:'https://example.org/',navigationVerified:true},null,2));
