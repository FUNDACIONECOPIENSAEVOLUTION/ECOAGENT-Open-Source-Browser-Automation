// Chrome is the primary engine for real pages; fixture tests remain portable.
export function browserEngineName(value=process.env.ECOAGENT_BROWSER_ENGINE||'chrome'){if(!['chrome','chromium'].includes(value))throw Error('Unsupported browser engine');return value}
export function browserEngine(value){return browserEngineName(value)==='chrome'?{channel:'chrome'}:{}}
// No silent fallback on security, navigation, or launch errors. Explicit alternate is available.
export async function launchBrowser(chromium,options,{fixture=false,engine}={}){
 const selected=fixture?'chromium':browserEngineName(engine);
 return chromium.launch({...options,...browserEngine(selected)});
}
