import test from 'node:test';
import assert from 'node:assert/strict';
import {createObscuraClient} from '../engines/obscura-mcp.mjs';

test('discovers tools using loopback only', async () => {
  const calls = [];
  const client = createObscuraClient({fetchImpl: async (url, options) => {
    assert.equal(url,'http://127.0.0.1:8795/mcp');
    assert.equal(options.redirect,'error');
    const req = JSON.parse(options.body);
    calls.push(req.method);
    if (req.method === 'notifications/initialized') return new Response(null,{status:202});
    const result = req.method === 'initialize'
      ? {protocolVersion:'2024-11-05',serverInfo:{name:'obscura-mcp',version:'0.2.9'}}
      : {tools:[{name:'browser_snapshot',description:'Read page'}]};
    return Response.json({jsonrpc:'2.0',id:req.id,result});
  }});
  const result = await client.discover();
  assert.equal(result.tools[0].name,'browser_snapshot');
  assert.deepEqual(calls,['initialize','notifications/initialized','tools/list']);
  assert.equal(client.call,undefined);
});

test('rejects unexpected server identity', async () => {
  const client = createObscuraClient({fetchImpl: async (_url, options) => Response.json({
    jsonrpc:'2.0',id:JSON.parse(options.body).id,
    result:{protocolVersion:'2024-11-05',serverInfo:{name:'other'}}
  })});
  await assert.rejects(client.discover(), /Unexpected MCP server/);
});

test('rejects HTTP errors', async () => {
  const client = createObscuraClient({fetchImpl: async () => new Response(null,{status:503})});
  await assert.rejects(client.discover(), /HTTP 503/);
});
