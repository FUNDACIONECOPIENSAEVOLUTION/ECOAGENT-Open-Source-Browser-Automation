// Experimental discovery adapter; no browser actions or credentials exposed.
const endpoint = 'http://127.0.0.1:8795/mcp';
export function createObscuraClient({fetchImpl = globalThis.fetch, timeoutMs = 10000} = {}) {
  let id = 0;
  let session;
  let protocol = '2024-11-05';
  async function rpc(method, params = {}, notification = false) {
    const request = {jsonrpc:'2.0', method, params};
    if (!notification) request.id = ++id;
    const headers = {'Content-Type':'application/json', Accept:'application/json, text/event-stream'};
    if (session) headers['Mcp-Session-Id'] = session;
    headers['MCP-Protocol-Version'] = protocol;
    const response = await fetchImpl(endpoint, {method:'POST', headers, body:JSON.stringify(request), redirect:'error', signal:AbortSignal.timeout(timeoutMs)});
    if (!response.ok) throw new Error('Obscura HTTP ' + response.status);
    session = response.headers.get('Mcp-Session-Id') || session;
    if (notification) { await response.body?.cancel(); return; }
    const raw = await response.text();
    const messages = response.headers.get('content-type')?.includes('text/event-stream')
      ? raw.split(/\r?\n\r?\n/).map(event => event.split(/\r?\n/).filter(line=>line.startsWith('data:')).map(line=>line.slice(5).trimStart()).join('\n')).filter(Boolean).map(JSON.parse)
      : [JSON.parse(raw)];
    const message = messages.find(m=>m.id === request.id && m.jsonrpc === '2.0');
    if (!message || message.error || !message.result) throw new Error('Obscura MCP request failed: ' + method);
    return message.result;
  }
  async function discover() {
    const init = await rpc('initialize',{protocolVersion:protocol, capabilities:{}, clientInfo:{name:'ECOAGENT-Web',version:'0.1.0'}});
    if (init.serverInfo?.name !== 'obscura-mcp' || init.protocolVersion !== protocol) throw new Error('Unexpected MCP server or protocol');
    await rpc('notifications/initialized',{},true);
    const tools = await rpc('tools/list');
    if (!Array.isArray(tools.tools)) throw new Error('Invalid tool catalog');
    return {server:init.serverInfo, protocol, tools:tools.tools.map(t=>({name:t.name,description:t.description})), nextCursor:tools.nextCursor};
  }
  return Object.freeze({discover});
}
