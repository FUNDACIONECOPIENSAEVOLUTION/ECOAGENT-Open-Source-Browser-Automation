// Chrome is the primary engine for real pages; fixture tests remain portable.
export function browserEngineName(value=process.env.ECOAGENT_BROWSER_ENGINE||'chrome'){if(!['chrome','chromium'].includes(value))throw Error('Unsupported browser engine');return value}
export function browserEngine(value){return browserEngineName(value)==='chrome'?{channel:'chrome'}:{}}
// No silent fallback on security, navigation, or launch errors. Explicit alternate is available.
export async function launchBrowser(chromium,options,{fixture=false,engine}={}){
 const selected=fixture?'chromium':browserEngineName(engine);
 return chromium.launch({...options,...browserEngine(selected)});
}

// A dedicated profile belongs to ECOAGENT, never to the user's default browser.
// Native browser storage stays on disk; no cookie/password export API is used.
export async function launchProfile(chromium,directory,{engine='chromium',...options}={}){
 return chromium.launchPersistentContext(directory,{...options,...browserEngine(engine),headless:false,chromiumSandbox:true,acceptDownloads:false,serviceWorkers:'block',ignoreDefaultArgs:['--password-store=basic','--use-mock-keychain']});
}

// Preserve only the display authority path needed by a visible Linux browser (e.g. Xvfb).
// Continue stripping application secrets; headless launches never need this exception.
export function browserLaunchEnv(env=process.env,{visible=false,platform=process.platform}={}){
 return Object.fromEntries(Object.entries(env).filter(([k])=>!/(KEY|TOKEN|SECRET|PASSWORD|CREDENTIAL|AUTH)/i.test(k)||(platform==='linux'&&visible&&k==='XAUTHORITY')));
}
