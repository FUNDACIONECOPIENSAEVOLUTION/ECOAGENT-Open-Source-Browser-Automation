// Local MCP handshake only. Never opens a site, sends a document or grants permission.
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
const root=fileURLToPath(new URL('../',import.meta.url));
if(process.platform!=='linux')throw Error('Linux profile only');
const transport=new StdioClientTransport({
 command:'/bin/bash',args:[resolve(root,'scripts/start-mcp-linux.sh')],
 cwd:root,env:Object.fromEntries(['HOME','PATH','XDG_CACHE_HOME','DISPLAY','WAYLAND_DISPLAY','XDG_RUNTIME_DIR'].filter(k=>process.env[k]).map(k=>[k,process.env[k]])),
 stderr:'inherit'
});
const client=new Client({name:'ecoagent-linux-handshake',version:'1.0.0'});
try{
 await client.connect(transport,{timeout:15000});
 const tools=await client.listTools({}, {timeout:10000});
 const result=await client.callTool({name:'ecoagent_local_health',arguments:{}},undefined,{timeout:10000});
 const item=result.content?.find(x=>x.type==='text');
 const h=JSON.parse(item?.text||'{}');
 if(!/^linux-[0-9a-f]{32}$/.test(h.installation)||result.isError||!h.ok||h.platform!=='linux'||h.profile!=='ecoagent-linux'||h.browserEngine!=='chromium')throw Error('Linux MCP identity not verified');
 console.log(JSON.stringify({ok:true,installation:h.installation,profile:h.profile,platform:h.platform,architecture:h.architecture,version:h.version,browserEngine:h.browserEngine,tools:tools.tools.length,remoteVerified:false},null,2));
}finally{await client.close()}
