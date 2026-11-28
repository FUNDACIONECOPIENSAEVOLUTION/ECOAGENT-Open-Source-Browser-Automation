// Installed Chrome uses a fresh isolated Playwright profile, never the personal profile.
export function browserEngine(value=process.env.ECOAGENT_BROWSER_ENGINE||'chromium'){
 if(value==='chromium')return {};
 if(value==='chrome')return {channel:'chrome'};
 throw Error('Unsupported browser engine');
}
export function browserEngineName(value=process.env.ECOAGENT_BROWSER_ENGINE||'chromium'){browserEngine(value);return value}
