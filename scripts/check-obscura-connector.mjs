import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
const require=createRequire(new URL('../connector/package.json',import.meta.url));
const {Client}=await import(require.resolve('@modelcontextprotocol/sdk/client/index.js'));
const {StdioClientTransport}=await import(require.resolve('@modelcontextprotocol/sdk/client/stdio.js'));
const client=new Client({name:'ecobrowser-check',version:'1.0'});
const transport=new StdioClientTransport({command:process.execPath,args:[fileURLToPath(new URL('../connector/desktop.mjs',import.meta.url))],env:Object.fromEntries(Object.entries(process.env).filter(([k,v])=>typeof v==='string'))});
try{
 await client.connect(transport);
 const {tools}=await client.listTools();
 for(const name of ['ecoagent_obscura_health','ecoagent_obscura_probe']) {
 if(!tools.some(t=>t.name===name))throw Error('Missing tool: '+name);
 const r=await client.callTool({name,arguments:{}});
 if(r.isError)throw Error(name+' failed');
 const data=JSON.parse(r.content.find(x=>x.type==='text').text);
 if(name.endsWith('probe') && !(data.ok&&data.navigationVerified&&data.engine==='obscura'))throw Error('Probe not verified');
 if(name.endsWith('health')&&!data.obscura?.available)throw Error('Obscura unavailable');
 console.log(name,JSON.stringify(data));
 }
}finally{await client.close();}
