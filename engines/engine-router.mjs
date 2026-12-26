import {createObscuraClient} from './obscura-mcp.mjs';

// Discovery is not evidence of navigation capability.
export async function inspectEngines({obscura = createObscuraClient(), existingEngine = 'chrome'} = {}) {
  if (!['chrome','chromium','edge','firefox'].includes(existingEngine)) throw new Error('Unknown existing engine');
  try {
    const result = await obscura.discover();
    return {
      selectedEngine: existingEngine,
      obscura: {available:true, navigationReady:false, server:result.server, toolCount:result.tools.length},
      reason:'Obscura discovery only; existing navigation remains unchanged'
    };
  } catch {
    return {
      selectedEngine:existingEngine,
      obscura:{available:false,navigationReady:false},
      reason:'Obscura discovery failed; existing navigation remains unchanged'
    };
  }
}
